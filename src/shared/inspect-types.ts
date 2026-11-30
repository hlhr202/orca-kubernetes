import type { NodeStatusTone, ResourceRef } from './tree-types.ts';

export type ResourceDocumentFormat = 'yaml' | 'json';

export interface ResourceDocumentDto {
  context: string;
  apiVersion: string;
  kind: string;
  name: string;
  namespace?: string;
  uid?: string;
  resourceVersion?: string;
  format: ResourceDocumentFormat;
  content: string;
  yaml: string;
  json: string;
  maskedSecret: boolean;
  truncated?: boolean;
  warning?: string;
  fetchedAt: number;
}

export interface ResourceGetColumn {
  key: string;
  label: string;
  mono?: boolean;
  align?: 'start' | 'end';
}

export interface ResourceGetRow {
  id: string;
  cells: Record<string, string>;
  tone?: NodeStatusTone;
  resource?: ResourceRef;
}

export interface ResourceGetSummaryDto {
  title: string;
  subtitle?: string;
  context: string;
  namespace?: string;
  columns: ResourceGetColumn[];
  rows: ResourceGetRow[];
  listResourceVersion?: string;
  truncated?: boolean;
  warning?: string;
  fetchedAt: number;
}

export interface DescribeField {
  label: string;
  value: string;
  mono?: boolean;
}

export interface DescribeSection {
  id: string;
  title: string;
  fields?: DescribeField[];
  table?: {
    columns: ResourceGetColumn[];
    rows: ResourceGetRow[];
  };
  text?: string;
}

export interface K8sEventDto {
  uid: string;
  name: string;
  namespace: string;
  type: 'Normal' | 'Warning' | string;
  reason: string;
  message: string;
  count: number;
  firstTimestamp?: string;
  lastTimestamp?: string;
  eventTime?: string;
  sortTimestamp: number;
  involvedKind?: string;
  involvedName?: string;
  involvedUid?: string;
  source?: string;
  resourceVersion?: string;
}

export interface ResourceDescribeDto {
  context: string;
  kind: string;
  name: string;
  namespace?: string;
  uid?: string;
  resourceVersion?: string;
  source: 'api' | 'kubectl';
  sections: DescribeSection[];
  relatedEvents: K8sEventDto[];
  rawText?: string;
  warning?: string;
  fetchedAt: number;
}

export interface ClusterInfoDto {
  context: string;
  clusterName?: string;
  serverUrl: string;
  gitVersion?: string;
  major?: string;
  minor?: string;
  platform?: string;
  goVersion?: string;
  apiGroupsCount: number;
  coreApiVersions: string[];
  preferredApiGroups: string[];
  fetchedAt: number;
}

export interface ExplainFieldDto {
  name: string;
  type: string;
  required?: boolean;
  description: string;
}

export interface ExplainResultDto {
  context: string;
  fieldPath: string;
  source: 'openapi' | 'kubectl';
  kind?: string;
  version?: string;
  type?: string;
  description: string;
  fields: ExplainFieldDto[];
  rawText?: string;
  fetchedAt: number;
}

export type ConfigKeyState = 'value' | 'empty' | 'absent' | 'binary' | 'decode_error';

export interface ConfigKeyDataDto {
  context: string;
  kind: 'ConfigMap' | 'Secret';
  name: string;
  namespace: string;
  uid?: string;
  resourceVersion?: string;
  key: string;
  state: ConfigKeyState;
  value?: string;
  byteLength: number;
  isSecret: boolean;
  encoding?: 'utf8' | 'base64' | 'binary';
  message?: string;
  fetchedAt: number;
}

export type PodContainerCategory = 'app' | 'init' | 'ephemeral';

export interface PodContainerOption {
  name: string;
  category: PodContainerCategory;
  state?: string;
  ready?: boolean;
  restartCount?: number;
}

export interface PodLogPodOption {
  name: string;
  namespace: string;
  uid?: string;
  status?: string;
  containers: PodContainerOption[];
}

export interface PodLogsTargetsResponse {
  pods: PodLogPodOption[];
  warning?: string;
}

export interface PodLogsStartRequest {
  context: string;
  namespace: string;
  podName: string;
  podUid?: string;
  container: string;
  tailLines?: number;
  sinceSeconds?: number;
  timestamps?: boolean;
  previous?: boolean;
  follow?: boolean;
}

export interface PodLogsStartResponse {
  sessionId: string;
  podName: string;
  namespace: string;
  container: string;
  follow: boolean;
  seq: number;
  lines: string[];
  done: boolean;
  truncated: boolean;
  error?: string;
}

export interface PodLogsCatchupResponse {
  sessionId: string;
  seq: number;
  lines: string[];
  done: boolean;
  truncated: boolean;
  error?: string;
}

export interface EventsQueryResponse {
  context: string;
  namespace?: string;
  events: K8sEventDto[];
  listResourceVersion?: string;
  expired?: boolean;
  truncated?: boolean;
  warning?: string;
  fetchedAt: number;
}

export interface EventsFollowResponse {
  watchId: string;
  resourceVersion?: string;
}

export type WatchTargetKind = 'branch' | 'object' | 'events';

export type WatchStatus =
  | 'active'
  | 'reconnecting'
  | 'resyncing'
  | 'expired'
  | 'error'
  | 'stopped';

export interface WatchItemDto {
  watchId: string;
  context: string;
  targetKind: WatchTargetKind;
  label: string;
  namespace?: string;
  path: string;
  resource?: ResourceRef;
  resourceVersion?: string;
  status: WatchStatus;
  eventCount: number;
  lastEventAt?: number;
  lastError?: string;
  startedAt: number;
}

export interface WatchDeltaItem {
  type: 'ADDED' | 'MODIFIED' | 'DELETED' | 'BOOKMARK' | 'ERROR' | 'RESYNC';
  name?: string;
  namespace?: string;
  kind?: string;
  uid?: string;
  resourceVersion?: string;
  status?: string;
  summary?: string;
  timestamp: number;
  event?: K8sEventDto;
}

export interface WatchListResponse {
  watches: WatchItemDto[];
}
