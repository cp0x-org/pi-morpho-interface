import type { Query, QueryClient } from '@tanstack/react-query';

type Flight = { repeat: boolean; retry: boolean; done: Promise<void> };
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

// One in-flight request per allowance. A block arriving during that read
// requires a trailing observation. Keep the gate closed between the two,
// even if the first request publishes a successful result to the cache.
function refreshOnBlock(client: QueryClient, query: Query, key: string) {
  const current = active.get(key);
  if (current) {
    current.repeat = true;
    return current.done;
  }
  const flight: Flight = { repeat: query.state.fetchStatus === 'fetching', retry: false, done: Promise.resolve() };
  active.set(key, flight);
  flight.done = (async () => {
    try {
      let trailing = false;
      for (;;) {
        await client.invalidateQueries({ predicate: (q) => q === query }, { cancelRefetch: false });
        if (!flight.repeat || !query.isActive() || query.state.fetchStatus === 'paused' || query.state.status === 'error') break;
        // The RPC is slower than successive blocks. A manual refresh may
        // start an independent generation, but this value stays ineligible.
        if (trailing && !flight.retry) {
          flight.retry = true;
          notify();
        }
        trailing = true;
        flight.repeat = false;
      }
    } finally {
      active.delete(key);
      notify();
    }
  })();
  notify();
  return flight.done;
}

export async function invalidateChainReads(client: QueryClient, chainId: number, source: 'receipt' | 'block' = 'receipt') {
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
  const tasks = [client.invalidateQueries({ predicate: (q) => chain(q) && !allowanceKey(q) }, { cancelRefetch: source === 'receipt' })];
  if (source === 'block') {
    for (const query of client.getQueryCache().findAll({ predicate: chain, type: 'active' })) {
      const key = allowanceKey(query);
      if (key) tasks.push(refreshOnBlock(client, query, key));
    }
  }
  await Promise.all(tasks);
}
