import { lstat, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { parseAllDocuments } from 'yaml';
import { MAX_UPLOAD_CHUNK_BYTES } from '../../protocol.ts';
import type {
  MultiDocItemPreview,
  MultiDocPreviewResponse,
  UploadChunkRequest,
  UploadChunkResult,
} from '../../shared/mutation-types.ts';
import { resolveGvrFromManifest, type BuiltinGvr } from '../k8s/resource-paths.ts';
import { K8sTransportError } from '../k8s/transport.ts';
import { getMetadata, isRecord } from '../k8s/tree-projection.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';

export const MAX_STAGED_TOTAL_BYTES = 16 * 1024 * 1024; // 16 MiB
export const STAGED_UPLOAD_TTL_MS = 2 * 60 * 1000; // 2 minutes
export const MAX_STAGED_CHUNKS = 512;
export const MAX_MULTI_DOCUMENTS = 16;
export const MAX_SINGLE_DOC_BYTES = 1 * 1024 * 1024; // 1 MiB
export const MAX_LOCAL_MANIFEST_FILE_BYTES = MAX_MULTI_DOCUMENTS * MAX_SINGLE_DOC_BYTES;

const UPLOAD_ID_RE = /^[A-Za-z0-9_-]{4,64}$/;

interface StagedUploadEntry {
  uploadId: string;
  totalChunks: number;
  chunks: Map<number, string>;
  totalBytes: number;
  expiresAt: number;
}

export interface PayloadStagingStoreOptions {
  maxChunkBytes?: number;
  maxTotalBytes?: number;
  ttlMs?: number;
  now?: () => number;
}

/**
 * Bounded in-memory staging store for chunked IPC payloads (> 60 KiB) crossing
 * Orca's 64 KiB `plugin.request` ceiling.
 */
export class PayloadStagingStore {
  private readonly maxChunkBytes: number;
  private readonly maxTotalBytes: number;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly entries = new Map<string, StagedUploadEntry>();
  private currentTotalBytes = 0;

  constructor(options: PayloadStagingStoreOptions = {}) {
    this.maxChunkBytes = options.maxChunkBytes ?? MAX_UPLOAD_CHUNK_BYTES;
    this.maxTotalBytes = options.maxTotalBytes ?? MAX_STAGED_TOTAL_BYTES;
    this.ttlMs = options.ttlMs ?? STAGED_UPLOAD_TTL_MS;
    this.now = options.now ?? (() => Date.now());
  }

  public uploadChunk(req: UploadChunkRequest): UploadChunkResult {
    this.pruneExpired();

    if (typeof req.uploadId !== 'string' || !UPLOAD_ID_RE.test(req.uploadId)) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        'uploadId must be 4-64 alphanumeric/underscore/hyphen characters.',
        400
      );
    }
    if (
      typeof req.totalChunks !== 'number' ||
      !Number.isInteger(req.totalChunks) ||
      req.totalChunks < 1 ||
      req.totalChunks > MAX_STAGED_CHUNKS
    ) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `totalChunks must be an integer between 1 and ${MAX_STAGED_CHUNKS}.`,
        400
      );
    }
    if (
      typeof req.chunkIndex !== 'number' ||
      !Number.isInteger(req.chunkIndex) ||
      req.chunkIndex < 0 ||
      req.chunkIndex >= req.totalChunks
    ) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `chunkIndex must be an integer in [0, ${req.totalChunks - 1}].`,
        400
      );
    }
    if (typeof req.chunk !== 'string') {
      throw new K8sTransportError('INVALID_PARAMS', 'chunk must be a UTF-8 string.', 400);
    }

    const chunkBytes = Buffer.byteLength(req.chunk, 'utf8');
    if (chunkBytes > this.maxChunkBytes) {
      throw new K8sTransportError(
        'TOO_LARGE',
        `Upload chunk (${chunkBytes} bytes) exceeds the ${this.maxChunkBytes}-byte per-chunk limit.`,
        413,
        { bytes: chunkBytes, limit: this.maxChunkBytes }
      );
    }

    let entry = this.entries.get(req.uploadId);
    if (!entry) {
      entry = {
        uploadId: req.uploadId,
        totalChunks: req.totalChunks,
        chunks: new Map(),
        totalBytes: 0,
        expiresAt: this.now() + this.ttlMs,
      };
      this.entries.set(req.uploadId, entry);
    } else if (entry.totalChunks !== req.totalChunks) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `totalChunks mismatch for upload "${req.uploadId}" (expected ${entry.totalChunks}, got ${req.totalChunks}).`,
        400
      );
    }

    const prevChunk = entry.chunks.get(req.chunkIndex);
    const prevBytes = prevChunk !== undefined ? Buffer.byteLength(prevChunk, 'utf8') : 0;
    const deltaBytes = chunkBytes - prevBytes;

    if (this.currentTotalBytes + deltaBytes > this.maxTotalBytes) {
      throw new K8sTransportError(
        'TOO_LARGE',
        `Staged upload buffer would exceed the ${Math.floor(this.maxTotalBytes / (1024 * 1024))} MiB total staging cap.`,
        413,
        { limit: this.maxTotalBytes }
      );
    }

    entry.chunks.set(req.chunkIndex, req.chunk);
    entry.totalBytes += deltaBytes;
    this.currentTotalBytes += deltaBytes;
    entry.expiresAt = this.now() + this.ttlMs;

    return {
      uploadId: entry.uploadId,
      receivedChunks: entry.chunks.size,
      totalChunks: entry.totalChunks,
      complete: entry.chunks.size === entry.totalChunks,
      totalBytes: entry.totalBytes,
    };
  }

  public peek(uploadId: string): string {
    return this.assemble(uploadId, false);
  }

  public consume(uploadId: string): string {
    return this.assemble(uploadId, true);
  }

  public delete(uploadId: string): boolean {
    const entry = this.entries.get(uploadId);
    if (!entry) return false;
    this.currentTotalBytes = Math.max(0, this.currentTotalBytes - entry.totalBytes);
    this.entries.delete(uploadId);
    return true;
  }

  public clear(): void {
    this.entries.clear();
    this.currentTotalBytes = 0;
  }

  public getStats(): { count: number; totalBytes: number } {
    this.pruneExpired();
    return { count: this.entries.size, totalBytes: this.currentTotalBytes };
  }

  private assemble(uploadId: string, removeAfter: boolean): string {
    this.pruneExpired();
    const entry = this.entries.get(uploadId);
    if (!entry) {
      throw new K8sTransportError(
        'EXPIRED',
        `Staged upload "${uploadId}" was not found or has expired. Re-upload and retry.`,
        410
      );
    }
    if (entry.chunks.size !== entry.totalChunks) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `Staged upload "${uploadId}" is incomplete (${entry.chunks.size}/${entry.totalChunks} chunks received).`,
        400
      );
    }

    const parts: string[] = [];
    for (let i = 0; i < entry.totalChunks; i += 1) {
      const part = entry.chunks.get(i);
      if (part === undefined) {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          `Staged upload "${uploadId}" is missing chunk index ${i}.`,
          400
        );
      }
      parts.push(part);
    }

    if (removeAfter) {
      this.currentTotalBytes = Math.max(0, this.currentTotalBytes - entry.totalBytes);
      this.entries.delete(uploadId);
    } else {
      // Refresh TTL so user reviewing preview has full window before confirming
      entry.expiresAt = this.now() + this.ttlMs;
    }

    return parts.join('');
  }

  private pruneExpired(): void {
    const nowMs = this.now();
    for (const [id, entry] of this.entries.entries()) {
      if (entry.expiresAt <= nowMs) {
        this.currentTotalBytes = Math.max(0, this.currentTotalBytes - entry.totalBytes);
        this.entries.delete(id);
      }
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Local Manifest File Validation & Multi-Document YAML Parsing               */
/* -------------------------------------------------------------------------- */

export interface ResolvedPayloadText {
  source: 'inline' | 'upload' | 'file';
  text: string;
  filePath?: string;
}

export async function validateAndReadLocalManifestFile(rawFilePath: string): Promise<{
  resolvedPath: string;
  text: string;
  byteLength: number;
}> {
  if (typeof rawFilePath !== 'string' || rawFilePath.trim().length === 0 || rawFilePath.includes('\0')) {
    throw new K8sTransportError('INVALID_PARAMS', 'Manifest file path must be a valid non-empty path.', 400);
  }

  const candidate = path.resolve(rawFilePath.trim());
  try {
    await lstat(candidate);
  } catch (err) {
    throw new K8sTransportError(
      'NOT_FOUND',
      `Manifest file not found: ${candidate} (${redactErrorMessage(err)})`,
      404
    );
  }

  let resolvedPath: string;
  try {
    resolvedPath = await realpath(candidate);
  } catch (err) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      `Unable to resolve real path for "${candidate}" (dangling symlink or inaccessible target): ${redactErrorMessage(err)}`,
      400
    );
  }

  const targetInfo = await stat(resolvedPath);
  if (!targetInfo.isFile()) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      `Manifest path "${resolvedPath}" must resolve to a regular file.`,
      400
    );
  }

  if (targetInfo.size > MAX_LOCAL_MANIFEST_FILE_BYTES) {
    throw new K8sTransportError(
      'TOO_LARGE',
      `Manifest file "${resolvedPath}" (${targetInfo.size} bytes) exceeds the ${Math.floor(
        MAX_LOCAL_MANIFEST_FILE_BYTES / (1024 * 1024)
      )} MiB safety limit.`,
      413,
      { bytes: targetInfo.size, limit: MAX_LOCAL_MANIFEST_FILE_BYTES }
    );
  }

  const text = await readFile(resolvedPath, 'utf8');
  return {
    resolvedPath,
    text,
    byteLength: Buffer.byteLength(text, 'utf8'),
  };
}

export async function resolvePayloadInput(
  staging: PayloadStagingStore,
  input: { yaml?: string; uploadId?: string; filePath?: string },
  options: { consumeUpload?: boolean; allowFilePath?: boolean } = {}
): Promise<ResolvedPayloadText> {
  const hasUpload = typeof input.uploadId === 'string' && input.uploadId.trim().length > 0;
  const hasFile = typeof input.filePath === 'string' && input.filePath.trim().length > 0;
  const hasYaml = typeof input.yaml === 'string' && input.yaml.trim().length > 0;

  if (hasUpload) {
    const id = input.uploadId!.trim();
    const text = options.consumeUpload === false ? staging.peek(id) : staging.consume(id);
    return { source: 'upload', text };
  }
  if (hasFile) {
    if (options.allowFilePath === false) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        'filePath is not accepted for this operation; supply inline yaml or uploadId.',
        400
      );
    }
    const file = await validateAndReadLocalManifestFile(input.filePath!);
    return { source: 'file', text: file.text, filePath: file.resolvedPath };
  }
  if (hasYaml) {
    return { source: 'inline', text: input.yaml! };
  }

  throw new K8sTransportError(
    'INVALID_PARAMS',
    'Provide manifest YAML content, a staged uploadId, or a local filePath.',
    400
  );
}

export interface ParsedManifestDocument {
  index: number;
  rawText: string;
  byteLength: number;
  object?: Record<string, unknown>;
  apiVersion: string;
  kind: string;
  name: string;
  namespace?: string;
  namespaced: boolean;
  gvr?: BuiltinGvr;
  valid: boolean;
  error?: string;
}

export interface ParsedMultiDocBundle {
  documents: ParsedManifestDocument[];
  warnings: string[];
}

function sanitizeYamlParseError(err: { message?: string; code?: string } | undefined): string {
  const raw = err?.message ?? 'invalid YAML';
  // Strip any multi-line source snippet so raw Secret/kubeconfig lines are never echoed
  const firstLine = raw.split(/\r?\n/)[0]?.trim() || 'invalid YAML';
  return redactText(firstLine);
}

export function parseMultiDocManifests(
  rawText: string,
  defaultNamespace?: string
): ParsedMultiDocBundle {
  const warnings: string[] = [];
  // prettyErrors: false prevents the YAML parser from embedding raw source lines (e.g. Secret values)
  const yamlDocs = parseAllDocuments(rawText, { prettyErrors: false });

  // Filter out completely empty / comment-only YAML documents
  const nonEmptyDocs = yamlDocs.filter((doc) => doc.contents !== null || doc.errors.length > 0);
  if (nonEmptyDocs.length === 0) {
    throw new K8sTransportError('INVALID_PARAMS', 'No Kubernetes manifest documents found in input.', 400);
  }
  if (nonEmptyDocs.length > MAX_MULTI_DOCUMENTS) {
    throw new K8sTransportError(
      'TOO_LARGE',
      `Input contains ${nonEmptyDocs.length} documents, exceeding the maximum of ${MAX_MULTI_DOCUMENTS} documents per batch.`,
      413,
      { count: nonEmptyDocs.length, limit: MAX_MULTI_DOCUMENTS }
    );
  }

  const parsedDocs: ParsedManifestDocument[] = [];

  for (let i = 0; i < nonEmptyDocs.length; i += 1) {
    const doc = nonEmptyDocs[i]!;

    if (doc.errors.length > 0) {
      const range = doc.range;
      const sliceLen =
        Array.isArray(range) && range.length >= 2 && typeof range[0] === 'number' && typeof range[1] === 'number'
          ? Buffer.byteLength(rawText.slice(range[0], range[1]), 'utf8')
          : Buffer.byteLength(rawText, 'utf8');
      parsedDocs.push({
        index: i,
        rawText: '',
        byteLength: sliceLen,
        apiVersion: '',
        kind: '',
        name: '',
        namespaced: true,
        valid: false,
        error: `YAML syntax error: ${sanitizeYamlParseError(doc.errors[0])}`,
      });
      continue;
    }

    const docText = String(doc);
    const byteLength = Buffer.byteLength(docText, 'utf8');

    if (byteLength > MAX_SINGLE_DOC_BYTES) {
      throw new K8sTransportError(
        'TOO_LARGE',
        `Document #${i + 1} (${byteLength} bytes) exceeds the 1 MiB per-document limit.`,
        413,
        { index: i, bytes: byteLength, limit: MAX_SINGLE_DOC_BYTES }
      );
    }

    let jsVal: unknown;
    try {
      jsVal = doc.toJS();
    } catch (err) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        apiVersion: '',
        kind: '',
        name: '',
        namespaced: true,
        valid: false,
        error: `YAML conversion failed: ${redactErrorMessage(err)}`,
      });
      continue;
    }

    if (!isRecord(jsVal)) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        apiVersion: '',
        kind: '',
        name: '',
        namespaced: true,
        valid: false,
        error: 'Document root must be a YAML/JSON mapping object.',
      });
      continue;
    }

    const apiVersion = typeof jsVal.apiVersion === 'string' ? jsVal.apiVersion.trim() : '';
    const kind = typeof jsVal.kind === 'string' ? jsVal.kind.trim() : '';
    const meta = getMetadata(jsVal);
    const name = typeof meta.name === 'string' ? meta.name.trim() : '';
    const generateName =
      isRecord(jsVal.metadata) && typeof jsVal.metadata.generateName === 'string'
        ? jsVal.metadata.generateName.trim()
        : '';

    if (!apiVersion || !kind) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        object: jsVal,
        apiVersion,
        kind,
        name,
        namespace: meta.namespace,
        namespaced: true,
        valid: false,
        error: 'Manifest requires both "apiVersion" and "kind".',
      });
      continue;
    }

    if (!name && !generateName) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        object: jsVal,
        apiVersion,
        kind,
        name: '',
        namespace: meta.namespace,
        namespaced: true,
        valid: false,
        error: 'Manifest requires "metadata.name" (or "metadata.generateName" for Create).',
      });
      continue;
    }

    let gvr: BuiltinGvr;
    try {
      gvr = resolveGvrFromManifest(apiVersion, kind);
    } catch (err) {
      parsedDocs.push({
        index: i,
        rawText: docText,
        byteLength,
        object: jsVal,
        apiVersion,
        kind,
        name: name || generateName,
        namespace: meta.namespace,
        namespaced: true,
        valid: false,
        error: redactErrorMessage(err),
      });
      continue;
    }

    const resolvedNamespace = gvr.namespaced
      ? (meta.namespace?.trim() || defaultNamespace || 'default')
      : undefined;

    if (!gvr.namespaced && meta.namespace) {
      warnings.push(
        `Document #${i + 1} (${kind}/${name}) is cluster-scoped; metadata.namespace "${meta.namespace}" will be ignored.`
      );
    }

    parsedDocs.push({
      index: i,
      rawText: docText,
      byteLength,
      object: jsVal,
      apiVersion,
      kind,
      name: name || generateName,
      namespace: resolvedNamespace,
      namespaced: gvr.namespaced,
      gvr,
      valid: true,
    });
  }

  return { documents: parsedDocs, warnings };
}

export function buildMultiDocPreview(
  resolved: ResolvedPayloadText,
  bundle: ParsedMultiDocBundle
): MultiDocPreviewResponse {
  const documents: MultiDocItemPreview[] = bundle.documents.map((doc) => ({
    index: doc.index,
    apiVersion: doc.apiVersion,
    kind: doc.kind,
    name: doc.name,
    namespace: doc.namespace,
    namespaced: doc.namespaced,
    valid: doc.valid,
    ...(doc.error ? { error: doc.error } : {}),
    byteLength: doc.byteLength,
  }));

  const validCount = documents.filter((d) => d.valid).length;
  return {
    source: resolved.source,
    ...(resolved.filePath ? { filePath: resolved.filePath } : {}),
    totalDocuments: documents.length,
    validCount,
    invalidCount: documents.length - validCount,
    documents,
    warnings: bundle.warnings,
  };
}
