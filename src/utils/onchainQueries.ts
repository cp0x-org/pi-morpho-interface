import type { Query, QueryClient } from '@tanstack/react-query';

type Flight = { repeat: boolean; deferred: boolean; phase: 'pending' | 'retry' | 'held' };
const active = new Map<string, Flight>();
const listeners = new Set<() => void>();
function notify() {
  for (const listener of listeners) listener();
}
export function subscribeAllowanceRefresh(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function allowanceRefresh(key: string) {
  return active.get(key)?.phase ?? 'idle';
}

function allowanceKey(query: Query) {
  const [scope, params] = query.queryKey;
  if (scope !== 'readContract' || !params || typeof params !== 'object') return;
  // The allowance scope covers direct ERC-20 reads and block-stamped Multicall3 reads.
  const { scopeKey } = params as { scopeKey?: string };
  if (typeof scopeKey === 'string' && scopeKey.startsWith('allowance:')) return scopeKey;
}

// A new block never attaches a new waiter to an existing request. It marks
// the observed answer obsolete, including when the form is temporarily
// disabled. Give the current request two catch-up attempts. The second can
// run alongside the retry control. After another missed block stop automatic
// work and require a fresh key before this amount is eligible.
const maxCatchUps = 2;

async function refreshOnBlock(client: QueryClient, query: Query, key: string) {
  const current = active.get(key);
  if (current) {
    if (current.phase !== 'held' && !current.deferred) current.repeat = true;
    return;
  }
  const ongoing = query.state.fetchStatus !== 'idle' ? query.promise : undefined;
  if (!query.isActive() && !ongoing) {
    query.invalidate();
    return;
  }
  const flight: Flight = { repeat: !!ongoing, phase: 'pending', deferred: false };
  active.set(key, flight);
  const release = () => {
    unsubscribe();
    if (active.get(key) === flight) {
      active.delete(key);
      notify();
    }
  };
  let remaining = maxCatchUps;
  const refetch = () => client.invalidateQueries({ predicate: (q) => q === query }, { cancelRefetch: false });

  // A disabled form defers the next read. Reuse the fetch started by
  // TanStack on reactivation, with the remaining budget for this key.
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.query !== query) return;
    if (event.type === 'removed') release();
    else if (flight.deferred && event.type === 'updated' && event.action.type === 'fetch') {
      flight.deferred = false;
      // The cache emits fetch before it assigns the new query promise.
      void observe(Promise.resolve().then(() => query.promise));
    }
  });

  async function observe(request: Promise<unknown>) {
    for (;;) {
      const completed = await request.then(
        () => true,
        () => false
      );
      if (active.get(key) !== flight) return;
      if (
        completed &&
        !flight.repeat &&
        query.state.fetchStatus === 'idle' &&
        query.state.status === 'success' &&
        !query.state.isInvalidated
      ) {
        release();
        return;
      }
      const enabled = query.isActive();
      if (remaining === 0 || (enabled && (!completed || query.state.status === 'error' || query.state.fetchStatus === 'paused'))) {
        flight.phase = 'held';
        notify();
        return;
      }
      remaining--;
      flight.repeat = false;
      if (remaining === 0) {
        flight.phase = 'retry';
        notify();
      }
      if (!enabled) {
        flight.deferred = true;
        query.invalidate();
        return;
      }
      request = refetch();
    }
  }
  notify();
  await observe(ongoing ?? refetch());
}

export async function invalidateChainReads(client: QueryClient, chainId: number, source: 'receipt' | 'block' | 'followUp' = 'receipt') {
  const chain = (q: Query) => {
    const [scope, params] = q.queryKey;
    return (
      (scope === 'readContract' || scope === 'readContracts') &&
      typeof params === 'object' &&
      params !== null &&
      (params as { chainId?: number }).chainId === chainId
    );
  };
  // The receipt callback already generated a new identity for each scoped
  // allowance. Balances and other unversioned reads still need invalidation.
  const ordinary = (query: Query) => chain(query) && !allowanceKey(query);
  if (source !== 'block') {
    // cancelRefetch only replaces a fetch with cached data. An initial
    // balance request may also predate the receipt. Cancel it first.
    for (const query of client.getQueryCache().findAll({ type: 'active', predicate: ordinary })) {
      if (query.state.data === undefined && query.state.fetchStatus === 'fetching') void query.cancel({ revert: true });
    }
  }
  const tasks = [client.invalidateQueries({ predicate: ordinary }, { cancelRefetch: source !== 'block' })];
  if (source !== 'receipt') {
    for (const query of client.getQueryCache().findAll({ predicate: chain })) {
      const key = allowanceKey(query);
      if (key) tasks.push(refreshOnBlock(client, query, key));
    }
  }
  await Promise.all(tasks);
}
