import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/hooks/useAllowanceCheck.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
const owner = '0x' + '1'.repeat(40);
const token = '0x' + '2'.repeat(40);
const spender = '0x' + '3'.repeat(40);
const other = '0x' + '4'.repeat(40);

function run(changes = {}, response = {}, account = { address: owner, chainId: 1 }) {
  let query;
  const hooks = {
    useAccount: () => account,
    useReadContract: (args) => {
      query = args;
      return { data: 10n, isSuccess: true, fetchStatus: 'idle', refetch: async () => {}, ...response };
    }
  };
  const exports = {};
  new Function('exports', 'require', js)(exports, (name) => {
    if (name === 'utils/onchainQueries') return queries;
    if (name === 'react') return { useSyncExternalStore: (_subscribe, read) => read() };
    return name === 'wagmi' ? hooks : require(name);
  });
  const state = exports.useAllowanceCheck({ owner, token, spender, chainId: 1, input: '10', settled: '10', amount: 10n, ...changes });
  return { ...state, query };
}

test('returning to the settled value, clearing and zero allowance', () => {
  assert.equal(run().isApproved, true);
  assert.equal(run({ input: '12' }).allowanceChecking, true);
  assert.equal(run({ input: '12' }).ready, false);
  assert.equal(run({ input: '10' }).allowanceChecking, false);
  assert.equal(run({ input: '10' }).ready, true);
  assert.equal(run({ input: '' }).allowanceChecking, false);
  assert.equal(run({ input: '' }).ready, false);
  assert.equal(run({}, { data: 0n }).isApproved, false);
  assert.equal(run({}, { data: 0n }).ready, true);
});

test('an older sufficient value during a pending, paused or failed read cannot authorize spending', () => {
  for (const response of [
    { isFetching: true },
    { isPending: true },
    { isPlaceholderData: true },
    { isError: true },
    { data: undefined },
    { fetchStatus: 'paused' }
  ]) {
    const result = run({}, response);
    assert.equal(result.isApproved, false);
    assert.equal(result.ready, false);
  }
  assert.equal(run({}, { isError: true }).allowanceError, true);
});

test('every identity and amount change is part of the query', () => {
  const { query } = run();
  assert.equal(query.chainId, 1);
  assert.equal(query.address, token);
  assert.deepEqual(query.args, [owner, spender]);
  assert.equal(query.query.enabled, true);
  for (const change of [{ owner: other }, { spender: other }, { token: other }, { amount: 11n }, { chainId: 10 }]) {
    const account = { address: change.owner ?? owner, chainId: change.chainId ?? 1 };
    const candidate = run(change, {}, account);
    assert.notEqual(candidate.query.scopeKey, query.scopeKey);
  }
  assert.equal(run({ amount: 11n }).isApproved, false);
  assert.equal(run({ owner: other }).ready, false);
  assert.equal(run({ chainId: 10 }).ready, false);
  assert.equal(run({ spender: '' }).ready, false);
  assert.equal(run({ amount: 0n }).ready, false);
});

test('approval-free routes still respect edits', () => {
  assert.equal(run({ required: false }).isApproved, true);
  assert.equal(run({ required: false }).query.query.enabled, false);
  assert.equal(run({ required: false, input: '12' }).ready, false);
});

import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { readContractQueryKey } from 'wagmi/query';

function runtime() {
  let request;
  let response;
  const hooks = {
    useAccount: () => ({ address: owner, chainId: 1 }),
    useReadContract: (args) => {
      request = args;
      return { ...response, refetch: async () => {} };
    }
  };
  const exports = {};
  const resolve = (name) => {
    if (name === 'wagmi') return hooks;
    if (name === 'utils/onchainQueries') return queries;
    if (name === 'react') return { useSyncExternalStore: (_subscribe, read) => read() };
    return require(name);
  };
  new Function('exports', 'require', js)(exports, resolve);
  return (amount, result = {}) => {
    response = result;
    const state = exports.useAllowanceCheck({
      owner,
      token,
      spender,
      chainId: 1,
      input: String(amount),
      settled: String(amount),
      amount
    });
    return { ...state, key: readContractQueryKey(request) };
  };
}

test('receipt refresh isolates every previous amount, including unfinished first reads', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const read = runtime();
  const old = read(100n);
  const before = read(80n);
  let finish;
  const pending = new Promise((done) => {
    finish = done;
  });
  const previous = client.fetchQuery({ queryKey: old.key, queryFn: () => pending });
  await before.refetchAllowance();
  const after = read(80n);
  const current = read(100n);
  finish(100n);
  await previous;
  assert.notDeepEqual(current.key, old.key);
  assert.notDeepEqual(after.key, before.key);
  assert.equal(client.getQueryData(current.key), undefined);
  await client.fetchQuery({ queryKey: current.key, queryFn: async () => 20n });
  assert.equal(read(100n, { data: client.getQueryData(current.key), isSuccess: true }).isApproved, false);
  assert.equal(after.refetchAllowance, before.refetchAllowance);
  client.clear();
});

test('an approval-free route requires its own selected chain', () => {
  assert.equal(run({ required: false, chainId: 42161 }, {}, { address: owner, chainId: 137 }).ready, false);
  assert.equal(run({ required: false, chainId: undefined }).ready, false);
});

function queryCode() {
  const code = readFileSync(new URL('../src/utils/onchainQueries.ts', import.meta.url), 'utf8');
  const mod = {};
  new Function(
    'exports',
    'require',
    ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  )(mod, require);
  return mod;
}

const queries = queryCode();

function observe(key) {
  const client = new QueryClient();
  client.setQueryData(key, 1n);
  const resolve = [];
  const observer = new QueryObserver(client, {
    queryKey: key,
    staleTime: Infinity,
    queryFn: () => new Promise((finish) => resolve.push(finish))
  });
  const stop = observer.subscribe(() => {});
  return {
    resolve,
    client,
    observer,
    close: () => {
      stop();
      client.clear();
    }
  };
}

test('newer blocks keep an earlier allowance result non-actionable until one trailing read completes', async () => {
  const read = runtime();
  const { key } = read(10n);
  const r = observe(key);
  try {
    const tasks = Array.from({ length: 4 }, () => queries.invalidateChainReads(r.client, 1, 'block'));
    assert.equal(r.resolve.length, 1);
    r.resolve[0](100n);
    await new Promise((done) => setImmediate(done));
    assert.equal(r.resolve.length, 2);
    assert.equal(read(10n, { data: 100n, isSuccess: true }).isApproved, false);
    r.resolve[1](0n);
    await Promise.all(tasks);
    const state = read(10n, r.observer.getCurrentResult());
    assert.equal(state.ready, true);
    assert.equal(state.isApproved, false);
  } finally {
    r.close();
  }
});

test('a receipt supersedes a running block read without waiting for it', async () => {
  const key = ['readContract', { chainId: 1, functionName: 'allowance' }];
  const r = observe(key);
  try {
    const block = queries.invalidateChainReads(r.client, 1, 'block');
    const receipt = queries.invalidateChainReads(r.client, 1);
    assert.equal(r.resolve.length, 2);
    r.resolve[1](0n);
    await receipt;
    r.resolve[0](100n);
    await block;
    assert.equal(r.observer.getCurrentResult().data, 0n);
    assert.equal(r.resolve.length, 2);
  } finally {
    r.close();
  }
});

test('the receipt generation owns scoped allowances while bulk receipt refreshes update other data', async () => {
  const r = observe(runtime()(10n).key);
  try {
    const task = queries.invalidateChainReads(r.client, 1);
    assert.equal(r.resolve.length, 0);
    await task;
  } finally {
    r.close();
  }
});

test('a persistently slow RPC exposes a read-only retry and never authorizes a superseded amount', async () => {
  const read = runtime(),
    before = read(10n);
  const r = observe(before.key);
  const next = () => new Promise((done) => setImmediate(done));
  try {
    const block = () => queries.invalidateChainReads(r.client, 1, 'block');
    const tasks = [block(), block()];
    r.resolve[0](100n);
    await next();
    tasks.push(block());
    r.resolve[1](100n);
    await next();
    const blocked = read(10n, r.observer.getCurrentResult());
    assert.equal(blocked.isApproved, false);
    assert.equal(blocked.allowanceError, true);
    blocked.refetchAllowance();
    const after = read(10n, { data: 0n, isSuccess: true });
    assert.notDeepEqual(before.key, after.key);
    assert.ok(after.ready && !after.isApproved);
    r.resolve[2](0n);
    await Promise.all(tasks);
    assert.equal(r.resolve.length, 3);
  } finally {
    r.close();
  }
});
