import type { Query, QueryClient } from '@tanstack/react-query';

type Flight = { repeat: boolean; retry: boolean };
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
  const flight = active.get(key);
  return flight ? (flight.retry ? 'retry' : 'pending') : 'idle';
}

function allowanceKey(query: Query) {
  const [scope, params] = query.queryKey;
  if (scope !== 'readContract' || !params || typeof params !== 'object') return;
  const { functionName, scopeKey } = params as { functionName?: string; scopeKey?: string };
  if (functionName === 'allowance' && typeof scopeKey === 'string' && scopeKey.startsWith('allowance:')) return scopeKey;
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
    current.repeat = true;
    return;
  }
  const ongoing = query.state.fetchStatus !== 'idle' ? query.promise : undefined;
  if (!query.isActive() && !ongoing) {
    query.invalidate();
    return;
  }
  const flight: Flight = { repeat: !!ongoing, retry: false };
  active.set(key, flight);
  const release = () => {
    unsubscribe();
    if (active.get(key) === flight) {
      active.delete(key);
      notify();
    }
  };
  // A held key lives no longer than its TanStack query, including after
  // a retry or receipt moves the form to a new identity.
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (event.type === 'removed' && event.query === query) release();
  });
  notify();
  try {
    for (let pass = 0; pass <= maxCatchUps; pass++) {
      if (pass === 0 && ongoing) {
        await ongoing;
      } else {
        await client.invalidateQueries({ predicate: (q) => q === query }, { cancelRefetch: false });
      }
      if (active.get(key) !== flight) return;
      if (!flight.repeat && query.state.fetchStatus === 'idle' && query.state.status === 'success') {
        release();
        return;
      }
      if (!query.isActive() || query.state.status === 'error' || query.state.fetchStatus === 'paused' || pass === maxCatchUps) break;
      flight.repeat = false;
      if (pass + 1 === maxCatchUps) {
        flight.retry = true;
        notify();
      }
    }
  } catch {
    // A cancelled fetch can restore the older cached value. Keep it
    // unavailable to the form, just like a failed or superseded read.
  }
  if (active.get(key) === flight) {
    if (!query.isActive()) {
      // Superseded while editing. Invalidate after the old read settles
      // so a late success cannot clear this mark before reactivation.
      query.invalidate();
      release();
      return;
    }
    flight.retry = true;
    notify();
  }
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
