import { K8sTransportError } from './transport.ts';

export type QueryPriority = 'manual' | 'background';

export interface QueryCoordinatorOptions {
  maxEntries?: number;
  defaultTtlMs?: number;
  maxInFlight?: number;
  maxQueued?: number;
  failureCooldownMs?: number;
  now?: () => number;
}

export interface ExecuteQueryOptions {
  cacheKey: string;
  scopeKey: string;
  priority?: QueryPriority;
  ttlMs?: number;
  forceRefresh?: boolean;
  signal?: AbortSignal;
}

interface CacheEntry<T> {
  value: T;
  scopeKey: string;
  storedAt: number;
  expiresAt: number;
}

interface QueuedTask {
  priority: QueryPriority;
  run: () => void;
  reject: (err: unknown) => void;
  signal?: AbortSignal;
  onAbort?: () => void;
}

export class QueryCoordinator {
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly maxInFlight: number;
  private readonly maxQueued: number;
  private readonly failureCooldownMs: number;
  private readonly now: () => number;

  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly cooldowns = new Map<string, number>();
  private readonly queue: QueuedTask[] = [];
  private activeCount = 0;

  constructor(options: QueryCoordinatorOptions = {}) {
    this.maxEntries = options.maxEntries ?? 128;
    this.defaultTtlMs = options.defaultTtlMs ?? 15_000;
    this.maxInFlight = options.maxInFlight ?? 6;
    this.maxQueued = options.maxQueued ?? 48;
    this.failureCooldownMs = options.failureCooldownMs ?? 5_000;
    this.now = options.now ?? (() => Date.now());
  }

  public size(): number {
    return this.cache.size;
  }

  public getStats(): { cacheEntries: number; inFlight: number; queued: number } {
    return {
      cacheEntries: this.cache.size,
      inFlight: this.activeCount,
      queued: this.queue.length,
    };
  }

  public invalidateScope(scopePrefix: string): number {
    let removed = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (entry.scopeKey === scopePrefix || entry.scopeKey.startsWith(`${scopePrefix}:`)) {
        this.cache.delete(key);
        removed += 1;
      }
    }
    for (const key of [...this.cooldowns.keys()]) {
      if (key === scopePrefix || key.startsWith(`${scopePrefix}:`)) {
        this.cooldowns.delete(key);
      }
    }
    return removed;
  }

  public clearAll(): number {
    const count = this.cache.size;
    this.cache.clear();
    this.cooldowns.clear();
    return count;
  }

  public async execute<T>(
    options: ExecuteQueryOptions,
    fetcher: () => Promise<T>
  ): Promise<{ value: T; fromCache: boolean }> {
    const priority: QueryPriority = options.priority ?? 'manual';
    const ttlMs = options.ttlMs ?? this.defaultTtlMs;
    const nowMs = this.now();

    if (!options.forceRefresh) {
      const cached = this.getFreshCacheEntry<T>(options.cacheKey, nowMs);
      if (cached !== undefined) {
        return { value: cached, fromCache: true };
      }

      if (priority === 'background') {
        const cooldownUntil = this.cooldowns.get(options.scopeKey);
        if (cooldownUntil && cooldownUntil > nowMs) {
          throw new K8sTransportError(
            'UNAVAILABLE',
            `Background read for "${options.scopeKey}" is cooling down after a recent failure.`
          );
        }
      }

      const existingFlight = this.inFlight.get(options.cacheKey) as Promise<T> | undefined;
      if (existingFlight) {
        const value = await existingFlight;
        return { value, fromCache: false };
      }
    } else {
      this.cache.delete(options.cacheKey);
      this.cooldowns.delete(options.scopeKey);
    }

    const flightPromise = this.schedule(priority, options.signal, async () => {
      try {
        const value = await fetcher();
        this.cooldowns.delete(options.scopeKey);
        if (ttlMs > 0) {
          this.setCacheEntry(options.cacheKey, options.scopeKey, value, ttlMs);
        }
        return value;
      } catch (err) {
        this.cooldowns.set(options.scopeKey, this.now() + this.failureCooldownMs);
        throw err;
      }
    });

    if (!options.forceRefresh) {
      this.inFlight.set(options.cacheKey, flightPromise);
    }

    try {
      const value = await flightPromise;
      return { value, fromCache: false };
    } finally {
      if (this.inFlight.get(options.cacheKey) === flightPromise) {
        this.inFlight.delete(options.cacheKey);
      }
    }
  }

  private getFreshCacheEntry<T>(key: string, nowMs: number): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= nowMs) {
      this.cache.delete(key);
      return undefined;
    }
    // LRU touch: re-insert at end of Map
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value as T;
  }

  private setCacheEntry(key: string, scopeKey: string, value: unknown, ttlMs: number): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    while (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      this.cache.delete(oldestKey);
    }
    const nowMs = this.now();
    this.cache.set(key, {
      value,
      scopeKey,
      storedAt: nowMs,
      expiresAt: nowMs + ttlMs,
    });
  }

  private schedule<T>(
    priority: QueryPriority,
    signal: AbortSignal | undefined,
    task: () => Promise<T>
  ): Promise<T> {
    if (signal?.aborted) {
      return Promise.reject(new K8sTransportError('CANCELLED', 'Query was cancelled.'));
    }

    return new Promise<T>((resolve, reject) => {
      const startTask = (): void => {
        if (signal?.aborted) {
          reject(new K8sTransportError('CANCELLED', 'Query was cancelled.'));
          this.drainQueue();
          return;
        }
        this.activeCount += 1;
        task()
          .then(resolve, reject)
          .finally(() => {
            this.activeCount = Math.max(0, this.activeCount - 1);
            this.drainQueue();
          });
      };

      if (this.activeCount < this.maxInFlight) {
        startTask();
        return;
      }

      if (this.queue.length >= this.maxQueued) {
        if (priority === 'manual') {
          const bgIdx = this.queue.findLastIndex((item) => item.priority === 'background');
          if (bgIdx >= 0) {
            const evicted = this.queue.splice(bgIdx, 1)[0];
            if (evicted) {
              if (evicted.onAbort && evicted.signal) {
                evicted.signal.removeEventListener('abort', evicted.onAbort);
              }
              evicted.reject(
                new K8sTransportError('UNAVAILABLE', 'Background query evicted for manual read.')
              );
            }
          } else {
            reject(new K8sTransportError('UNAVAILABLE', 'Query queue is full. Please retry shortly.'));
            return;
          }
        } else {
          reject(new K8sTransportError('UNAVAILABLE', 'Background query queue is full.'));
          return;
        }
      }

      const queued: QueuedTask = {
        priority,
        run: startTask,
        reject,
        signal,
      };

      if (signal) {
        const onAbort = (): void => {
          const idx = this.queue.indexOf(queued);
          if (idx >= 0) {
            this.queue.splice(idx, 1);
            reject(new K8sTransportError('CANCELLED', 'Queued query was cancelled.'));
          }
        };
        queued.onAbort = onAbort;
        signal.addEventListener('abort', onAbort, { once: true });
      }

      if (priority === 'manual') {
        const firstBgIdx = this.queue.findIndex((item) => item.priority === 'background');
        if (firstBgIdx >= 0) {
          this.queue.splice(firstBgIdx, 0, queued);
        } else {
          this.queue.push(queued);
        }
      } else {
        this.queue.push(queued);
      }
    });
  }

  private drainQueue(): void {
    while (this.activeCount < this.maxInFlight && this.queue.length > 0) {
      const next = this.queue.shift();
      if (!next) break;
      if (next.onAbort && next.signal) {
        next.signal.removeEventListener('abort', next.onAbort);
      }
      next.run();
    }
  }
}
