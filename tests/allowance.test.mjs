import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createClient, custom, decodeFunctionData, erc20Abi, numberToHex, padHex } from 'viem';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/hooks/useAllowanceCheck.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
const owner = '0x' + '1'.repeat(40);
const token = '0x' + '2'.repeat(40);
const spender = '0x' + '3'.repeat(40);
const other = '0x' + '4'.repeat(40);
const balance = { data: 5_000_000n, isSuccess: true, isPlaceholderData: false, fetchStatus: 'idle' };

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
  const state = exports.useAllowanceCheck({ owner, token, spender, chainId: 1, input: '10', settled: '10', amount: 10n, balance, ...changes });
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

const usdt = '0xdAC17F958D2ee523a2206206994597C13D831ec7';

test('USDT cannot be reset, granted or spent for an unfunded amount or an untrusted balance', () => {
  const input = { token: usdt, amount: 10n };
  for (const fields of [
    { data: 9n }, { data: undefined }, { isSuccess: false }, { isPlaceholderData: true },
    { fetchStatus: 'fetching' }, { fetchStatus: 'paused' }
  ]) {
    for (const data of [0n, 3n, 10n]) {
      const state = run({ ...input, balance: { ...balance, ...fields } }, { data });
      assert.equal(state.ready, false);
      assert.equal(state.isApproved, false);
      assert.equal(state.approvalRequest, undefined);
    }
  }
  const exact = { ...input, amount: 12n, spendAmount: 10n, balance: { ...balance, data: 10n } };
  assert.deepEqual(run(exact, { data: 3n }).approvalRequest.args, [spender, 0n]);
  assert.deepEqual(run(exact, { data: 0n }).approvalRequest.args, [spender, 12n]);
});

test('Ethereum USDT resets a partial allowance before granting the exact amount to the same spender', () => {
  const input = { token: usdt, amount: 2_000_001n };
  const partial = run(input, { data: 1_500_000n });
  assert.equal(partial.isApproved, false);
  assert.deepEqual(partial.approvalRequest?.args, [spender, 0n]);
  assert.equal(partial.approvalRequest.functionName, 'approve');
  assert.equal(partial.approvalRequest.address, usdt);
  assert.equal(partial.approvalRequest.account, owner);
  assert.equal(partial.approvalRequest.chainId, 1);

  const zero = run(input, { data: 0n });
  assert.equal(zero.isApproved, false);
  assert.deepEqual(zero.approvalRequest?.args, [spender, 2_000_001n]);
  for (const data of [2_000_001n, 2_000_002n]) {
    const sufficient = run(input, { data });
    assert.equal(sufficient.isApproved, true);
    assert.equal(sufficient.approvalRequest, undefined);
  }
});

test('the reset depends on the chain and token address, independent of casing and spender', () => {
  const input = { token: usdt.toLowerCase(), spender: other };
  assert.deepEqual(run(input, { data: 1n }).approvalRequest?.args, [other, 0n]);
  const otherChain = run({ ...input, chainId: 8453 }, { data: 1n }, { address: owner, chainId: 8453 });
  assert.deepEqual(otherChain.approvalRequest?.args, [other, 10n]);
  assert.deepEqual(run({}, { data: 9n }).approvalRequest?.args, [spender, 10n]);
});

test('the required allowance decides whether to approve, the repay plan determines how much', () => {
  const input = { token: usdt, amount: 10n, approvalAmount: 12n };
  assert.equal(run(input, { data: 10n }).approvalRequest, undefined);
  assert.deepEqual(run(input, { data: 9n }).approvalRequest?.args, [spender, 0n]);
  assert.deepEqual(run(input, { data: 0n }).approvalRequest?.args, [spender, 12n]);
});

test('an edit or an untrusted allowance never creates a reset or grant', () => {
  for (const data of [0n, 1n]) {
    for (const changes of [{ input: '11' }, { owner: other }, { chainId: 10 }, { amount: 0n }, { required: false }]) {
      assert.equal(run({ token: usdt, ...changes }, { data }).approvalRequest, undefined);
    }
    for (const status of [{ isFetching: true }, { isError: true }, { isPlaceholderData: true }, { fetchStatus: 'paused' }]) {
      assert.equal(run({ token: usdt }, { data, ...status }).approvalRequest, undefined);
    }
  }
});

const observed = (block, value) => ({ isSuccess: true, data: [block, [numberToHex(value, { size: 32 })]] });

test('a lagging RPC cannot repeat a USDT reset after Max, edits, retry or an older receipt', () => {
  const read = runtime(usdt);
  const partial = read(10n, { isSuccess: true, data: 1n });
  assert.deepEqual(partial.approvalRequest.args, [spender, 0n]);
  read.receipt({ chainId: 1, blockNumber: 42n });
  for (const amount of [10n, 20n, 10n]) {
    const stale = read(amount, observed(41n, 1n));
    assert.equal(stale.allowanceError, true);
    assert.equal(stale.ready, false);
    assert.equal(stale.approvalRequest, undefined);
    stale.refetchAllowance();
    read.receipt({ chainId: 1, blockNumber: 40n });
  }
  assert.equal(read(10n, observed(41n, 12n)).isApproved, false);
  assert.equal(read(10n, { isSuccess: true, data: [42n, ['0x']] }).ready, false);
  const current = read(10n, observed(42n, 0n));
  assert.deepEqual(current.approvalRequest?.args, [spender, 10n]);
  const { target, callData } = current.key[1].args[0][0];
  assert.equal(target.toLowerCase(), usdt.toLowerCase());
  assert.deepEqual(decodeFunctionData({ abi: erc20Abi, data: callData }), { functionName: 'allowance', args: [owner, spender] });
});

test('the current USDT cap can differ from the grant requested in the wallet', () => {
  const read = runtime(usdt);
  read.receipt({ chainId: 1, blockNumber: 42n });
  read.receipt({ chainId: 8453, blockNumber: 100n });
  assert.equal(read(10n, observed(42n, 12n)).isApproved, true);
  assert.deepEqual(read(10n, observed(43n, 4n)).approvalRequest?.args, [spender, 0n]);
});

test('a pending reset blocks both a smaller spend and another reset across form mounts', async () => {
  const client = new QueryClient();
  const form = { token: usdt, chainId: 1, owner, spender };
  const approval = run(form, { data: 5n }).approvalRequest;
  const read = runtime(usdt);
  let finish;
  const receipt = new Promise((resolve) => { finish = resolve; });
  const mutation = client.getMutationCache().build(client, {
    mutationKey: read.keyFor(form),
    mutationFn: () => receipt
  });
  const result = mutation.execute(approval);
  try {
    for (const amount of [3n, 10n]) {
      const remount = runtime(usdt);
      const pending = remount.findPending(client, { ...form, token: usdt.toLowerCase(), amount });
      assert.equal(pending, approval);
      const check = run({ ...form, amount, pendingApproval: pending }, { data: 5n });
      assert.equal(check.ready, false);
      assert.equal(check.isApproved, false);
      assert.equal(check.approvalRequest, undefined);
    }
    for (const change of [{ owner: other }, { spender: other }, { token }, { chainId: 8453 }]) {
      assert.equal(read.findPending(client, { ...form, ...change }), undefined);
    }
  } finally {
    finish();
    await result;
    assert.equal(read.findPending(client, form), undefined);
    client.clear();
  }
});

function receiptCode(actions = require('viem/actions')) {
  const mod = {};
  const code = readFileSync(new URL('../src/utils/approvalReceipt.ts', import.meta.url), 'utf8');
  new Function('exports', 'require', ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText)(mod, (name) => name === 'viem/actions' ? actions : require(name));
  return mod;
}

test('an RPC response after the receipt timeout cannot start a background watcher', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const hash = '0x' + 'a'.repeat(64);
  let finish;
  const methods = [];
  const client = createClient({
    pollingInterval: 10,
    transport: custom({
      request: async ({ method }) => {
        methods.push(method);
        if (method === 'eth_getTransactionReceipt') return new Promise((resolve) => { finish = resolve; });
        return '0x64';
      }
    })
  });
  const { approvalReader } = receiptCode();
  const result = approvalReader(client)({ hash, timeout: 50 });
  await new Promise((done) => setImmediate(done));
  t.mock.timers.tick(51);
  await assert.rejects(result, /timed out|timeout/i);
  finish(null);
  await new Promise((done) => setImmediate(done));
  t.mock.timers.tick(100);
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(methods, ['eth_getTransactionReceipt']);
});

test('only a mined, terminal receipt for the queried hash can release the lock', async () => {
  const hash = '0x' + 'a'.repeat(64);
  const valid = { transactionHash: hash, blockHash: '0x' + 'b'.repeat(64), blockNumber: 50n, status: 'success', logs: [] };
  const lookup = (receipt) => receiptCode({ getTransactionReceipt: async () => receipt }).approvalReader({})({ hash, timeout: 500 });
  for (const fields of [
    { transactionHash: valid.blockHash }, { blockNumber: null }, { blockNumber: -1n },
    { blockNumber: 0n }, { blockHash: '0x' + '0'.repeat(64) }, { blockHash: null }, { status: null }, { logs: null }
  ]) {
    await assert.rejects(lookup({ ...valid, ...fields }), /receipt/i);
  }
  assert.deepEqual(await lookup(valid), valid);
  assert.equal((await lookup({ ...valid, status: 'reverted' })).status, 'reverted');
});

test('a keyed Tempo nonce cannot match a transaction in the ordinary nonce sequence', async () => {
  const { TransactionReceiptNotFoundError } = require('viem');
  const { tempo } = require('viem/chains');
  const hash = '0x' + 'a'.repeat(64);
  const receipt = { transactionHash: hash, blockHash: '0x' + 'b'.repeat(64), blockNumber: 55n, status: 'success', logs: [] };
  let lookups = 0;
  const { approvalReader } = receiptCode({
    getTransactionReceipt: async () => {
      if (!lookups++) throw new TransactionReceiptNotFoundError({ hash });
      return receipt;
    },
    getTransaction: async () => ({ hash, from: owner, nonce: 0, nonceKey: 1n, type: 'tempo' }),
    getBlockNumber: async () => { throw new Error('unexpected ordinary nonce search'); }
  });
  const read = approvalReader({ chain: tempo, pollingInterval: 1 });
  assert.equal(await read({ hash, timeout: 500 }), receipt);
});

test('a slow replacement lookup cannot extend the receipt deadline or resume polling after expiry', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  // Use the same viem module as the CommonJS test loader for instanceof.
  const { TransactionReceiptNotFoundError } = require('viem');
  const hash = '0x' + 'a'.repeat(64);
  let finish;
  let counts = 0;
  const { approvalReader } = receiptCode({
    getTransactionReceipt: async () => { throw new TransactionReceiptNotFoundError({ hash }); },
    getTransaction: async () => ({ hash, from: owner, nonce: 4, type: 'eip1559' }),
    getBlockNumber: () => new Promise((resolve) => { finish = resolve; }),
    getTransactionCount: async () => { counts++; return 5; }
  });
  const result = approvalReader({ chain: { id: 1 }, pollingInterval: 10 })({ hash, timeout: 50 });
  await new Promise((done) => setImmediate(done));
  t.mock.timers.tick(51);
  finish(100n);
  await assert.rejects(result, /timed out/i);
  assert.equal(counts, 0);
});

test('replacement lookup finds the first block consuming the nonce, including a gap before a retry', async () => {
  const { nonceBlock } = receiptCode();
  for (const mined of [1n, 70n, 93n, 99n, 100n, 101n]) {
    const found = await nonceBlock(100n, async (block) => {
      assert.ok(block >= 0n && block <= 100n);
      return block >= mined;
    });
    assert.equal(found, mined <= 100n ? mined : undefined);
  }
});

test('receipt timeouts retain the submitted hash across remounts and retry only the read', async () => {
  const { waitForApproval, receiptRetry } = receiptCode();
  const client = new QueryClient();
  const form = { token: usdt, chainId: 1, owner, spender };
  const request = run(form, { data: 1n }).approvalRequest;
  const hash = '0x' + 'a'.repeat(64);
  const read = runtime(usdt);
  const calls = [];
  const receipt = { status: 'reverted', blockNumber: 43n };
  const mutation = client.getMutationCache().build(client, {
    mutationKey: read.keyFor(form),
    retry: false,
    mutationFn: (operation) => waitForApproval(operation, hash, async (options) => {
      calls.push(options);
      if (calls.length < 3) throw new Error('No receipt available');
      return receipt;
    })
  });
  const result = mutation.execute(request);
  await new Promise((resolve) => setImmediate(resolve));
  const first = receiptRetry(read.findPending(client, form));
  assert.equal(first.hash, hash);
  assert.equal(receiptRetry({ ...request }), undefined);
  first.retry();
  first.retry();
  await new Promise((resolve) => setImmediate(resolve));
  const second = receiptRetry(read.findPending(client, form));
  assert.equal(second.hash, hash);
  first.retry();
  assert.equal(receiptRetry(request), second);
  second.retry();
  assert.equal(await result, receipt);
  assert.deepEqual(calls, Array(3).fill({ hash, timeout: 180_000 }));
  assert.equal(read.findPending(client, form), undefined);
  assert.equal(receiptRetry(request), undefined);
  client.clear();
});

test('a mixed-case vault URL cannot throw when encoding a USDT allowance after a receipt', () => {
  const vault = '0xAbcDefabcdefabcdefabcdefabcdefabcdefABcd';
  const read = runtime(usdt, vault);
  read.receipt({ chainId: 1, blockNumber: 42n });
  assert.equal(read(0n).ready, false);
  const checked = read(10n, observed(43n, 1n));
  const { callData } = checked.key[1].args[0][0];
  const decoded = decodeFunctionData({ abi: erc20Abi, data: callData });
  assert.equal(decoded.args[1].toLowerCase(), vault.toLowerCase());
  assert.equal(checked.approvalRequest.args[0], decoded.args[1]);
});

test('a cancellation or another token, payer, spender or amount cannot confirm a USDT reset', () => {
  const read = runtime(usdt);
  const reset = read(10n, { isSuccess: true, data: 1n }).approvalRequest;
  const grant = read(10n, { isSuccess: true, data: 0n }).approvalRequest;
  const topic = '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925';
  const log = { address: usdt, topics: [topic, padHex(owner), padHex(spender)], data: numberToHex(0n, { size: 32 }) };
  const edited = { ...log, data: numberToHex(12n, { size: 32 }) };
  const success = (...logs) => ({ status: 'success', logs });
  assert.equal(read.confirmed(reset, success()), false);
  assert.equal(read.confirmed(reset, success({ ...log, address: token })), false);
  assert.equal(read.confirmed(reset, success({ ...log, topics: [topic, padHex(other), padHex(spender)] })), false);
  assert.equal(read.confirmed(reset, success({ ...log, topics: [topic, padHex(owner), padHex(other)] })), false);
  assert.equal(read.confirmed(reset, success(edited)), false);
  assert.equal(read.confirmed(reset, success(log)), true);
  assert.equal(read.confirmed(grant, success(edited)), true);
  assert.equal(read.confirmed(grant, success(log)), false);
  const ordinary = run({}, { data: 1n }).approvalRequest;
  assert.equal(read.confirmed(ordinary, success()), false);
  assert.equal(read.confirmed(ordinary, success(edited)), false);
  assert.equal(read.confirmed(ordinary, success({ ...edited, address: token })), true);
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

function runtime(asset = token, target = spender) {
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
  const read = (amount, result = {}) => {
    response = result;
    const state = exports.useAllowanceCheck({
      owner,
      token: asset,
      balance,
      spender: target,
      chainId: 1,
      input: String(amount),
      settled: String(amount),
      amount
    });
    return { ...state, key: readContractQueryKey(request), enabled: request.query.enabled };
  };
  return Object.assign(read, {
    receipt: exports.refreshAllowances,
    confirmed: exports.approvalConfirmed,
    keyFor: exports.approvalKey,
    findPending: exports.findPendingApproval
  });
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
  for (const asset of [token, usdt]) {
    const read = runtime(asset);
    read.receipt({ chainId: 1, blockNumber: 42n });
    const r = observe(read(10n).key);
    try {
      const task = queries.invalidateChainReads(r.client, 1);
      assert.equal(r.resolve.length, 0);
      await task;
    } finally {
      r.close();
    }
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

test('a block observed during an edit invalidates a trailing allowance even after restoring the input', async () => {
  const read = runtime(),
    { key } = read(321n);
  const r = observe(key);
  const next = () => new Promise((done) => setImmediate(done));
  try {
    const options = r.observer.options;
    const active = queries.invalidateChainReads(r.client, 1, 'block');
    void queries.invalidateChainReads(r.client, 1, 'block');
    r.resolve[0](321n);
    await next();
    assert.equal(r.resolve.length, 2);
    r.observer.setOptions({ ...options, enabled: false });
    void queries.invalidateChainReads(r.client, 1, 'block');
    r.observer.setOptions({ ...options, enabled: true });
    r.resolve[1](321n);
    await next();
    assert.equal(read(321n, r.observer.getCurrentResult()).isApproved, false);
    assert.equal(r.resolve.length, 3);
    r.resolve[2](0n);
    await active;
    await next();
    const result = read(321n, r.observer.getCurrentResult());
    assert.equal(result.ready, true);
    assert.equal(result.isApproved, false);
  } finally {
    r.close();
  }
});

test('a block supersedes a first inactive fetch without leaving an enabled old answer', async () => {
  const read = runtime(),
    { key } = read(789n);
  const r = observe(key);
  try {
    const opts = r.observer.options;
    const first = r.observer.refetch();
    r.observer.setOptions({ ...opts, enabled: false });
    const fresh = queries.invalidateChainReads(r.client, 1, 'block');
    r.observer.setOptions({ ...opts, enabled: true });
    r.resolve[0](900n);
    await new Promise((done) => setImmediate(done));
    assert.equal(read(789n, r.observer.getCurrentResult()).isApproved, false);
    assert.equal(r.resolve.length, 2);
    r.resolve[1](0n);
    await Promise.all([first, fresh]);
    assert.equal(read(789n, r.observer.getCurrentResult()).isApproved, false);
  } finally {
    r.close();
  }
});

test('an indefinitely overlapping block stream cannot keep chaining auto retries', async () => {
  const read = runtime(),
    { key } = read(654n);
  const r = observe(key);
  try {
    let settled = false;
    const work = queries.invalidateChainReads(r.client, 1, 'block').then(() => {
      settled = true;
    });
    for (let i = 0; i < 3; i++) {
      assert.ok(r.resolve[i]);
      for (let j = 0; j < 10; j++) void queries.invalidateChainReads(r.client, 1, 'block');
      r.resolve[i](900n);
      await new Promise((done) => setImmediate(done));
    }
    assert.equal(r.resolve.length, 3);
    assert.equal(settled, true);
    const held = read(654n, r.observer.getCurrentResult());
    assert.ok(!held.isApproved && held.allowanceError);
    await queries.invalidateChainReads(r.client, 1, 'block');
    assert.equal(r.resolve.length, 3);
    held.refetchAllowance();
    assert.notDeepEqual(read(654n).key, key);
    await work;
  } finally {
    r.close();
  }
});

test('delayed vault refreshes supersede the receipt-time balance request', async (t) => {
  const r = observe(['readContract', { chainId: 1, functionName: 'balanceOf' }]);
  const exports = {};
  const source = readFileSync(new URL('../src/hooks/useRefreshAfterTransaction.ts', import.meta.url), 'utf8');
  const mocks = {
    react: { useEffect: () => {}, useRef: (v) => ({ current: v }), useCallback: (f) => f },
    '@tanstack/react-query': { useQueryClient: () => r.client },
    'utils/onchainQueries': queries
  };
  new Function(
    'exports',
    'require',
    ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  )(exports, (name) => mocks[name] ?? require(name));
  t.mock.timers.enable({ apis: ['setTimeout'] });
  try {
    exports.useRefreshAfterTransaction(1)();
    assert.equal(r.resolve.length, 1);
    t.mock.timers.tick(13000);
    assert.equal(r.resolve.length, 3);
    r.resolve[2](5n);
    r.resolve[1](3n);
    r.resolve[0](2n);
    await new Promise((done) => setImmediate(done));
    assert.equal(r.observer.getCurrentResult().data, 5n);
  } finally {
    r.close();
  }
});

test('a delayed balance refresh also covers an unfinished first read without cached data', async () => {
  const client = new QueryClient();
  const finish = [];
  const observer = new QueryObserver(client, {
    queryKey: ['readContract', { functionName: 'balanceOf', chainId: 1 }],
    queryFn: () => new Promise((done) => finish.push(done))
  });
  const stop = observer.subscribe(() => {});
  try {
    assert.equal(finish.length, 1);
    const later = queries.invalidateChainReads(client, 1, 'followUp');
    await new Promise((done) => setImmediate(done));
    assert.equal(finish.length, 2);
    finish[1](5n);
    finish[0](1n);
    await later;
    assert.equal(observer.getCurrentResult().data, 5n);
  } finally {
    stop();
    client.clear();
  }
});

test('a superseded result completed while disabled defers the catch-up until the edit ends', async () => {
  const read = runtime();
  const { key } = read(505n);
  const r = observe(key);
  try {
    const opts = r.observer.options;
    const block = () => queries.invalidateChainReads(r.client, 1, 'block');
    const task = block();
    r.observer.setOptions({ ...opts, enabled: false, staleTime: 0 });
    await block();
    r.resolve[0](600n);
    await task;
    assert.equal(r.resolve.length, 1);
    r.observer.setOptions({ ...opts, enabled: true, staleTime: 0 });
    assert.equal(read(505n, r.observer.getCurrentResult()).isApproved, false);
    assert.equal(r.resolve.length, 2);
    r.resolve[1](0n);
    await new Promise((done) => setImmediate(done));
    const fresh = read(505n, r.observer.getCurrentResult());
    assert.ok(fresh.ready && !fresh.isApproved && !fresh.allowanceError);
    const final = block();
    assert.equal(r.resolve.length, 3);
    r.resolve[2](505n);
    await final;
    assert.ok(read(505n, r.observer.getCurrentResult()).isApproved);
  } finally {
    r.close();
  }
});

test('market receipt and each overlapping follow-up start only one read per contract', async (t) => {
  const r = observe(['readContract', { chainId: 1, functionName: 'position' }]);
  const mocks = {
    react: { useEffect: () => {}, useRef: (v) => ({ current: v }), useCallback: (f) => f, useMemo: (f) => f() },
    wagmi: {
      useAccount: () => ({ address: owner }),
      useReadContract: ({ functionName }) => ({ refetch: functionName === 'position' ? () => r.observer.refetch() : async () => {} })
    },
    '@tanstack/react-query': { useQueryClient: () => r.client },
    'utils/onchainQueries': queries,
    '@/appconfig': { getMorphoAddress: () => token },
    '@morpho-org/blue-sdk/lib/types': { isMarketId: () => true }
  };
  const load = (name) => {
    const src = readFileSync(new URL('../src/hooks/' + name + '.ts', import.meta.url), 'utf8');
    const out = {};
    new Function(
      'exports',
      'require',
      ts.transpileModule(src, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
    )(
      out,
      (key) =>
        mocks[key] ??
        (key.startsWith('@/appconfig/abi/')
          ? { morphoContractConfig: {}, morphoOracleConfig: {}, curveIrmConfig: {}, erc20ABIConfig: {} }
          : {})
    );
    return out;
  };
  mocks['hooks/useRefreshAfterTransaction'] = load('useRefreshAfterTransaction');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const market = load('useMarketData').useMarketData({ chainId: 1, marketId: '0x' + '0'.repeat(64), userAddress: owner });
    market.refreshAfterTransaction();
    const starts = [r.resolve.length];
    for (const ms of [3000, 10000]) {
      t.mock.timers.tick(ms);
      starts.push(r.resolve.length);
    }
    assert.deepEqual(starts, [1, 2, 3]);
    r.resolve[2](8n);
    await new Promise((done) => setImmediate(done));
    assert.equal(r.observer.getCurrentResult().data, 8n);
    const manual = market.refreshPositionData();
    assert.equal(r.resolve.length, 4);
    r.resolve[3](9n);
    await manual;
    assert.equal(r.observer.getCurrentResult().data, 9n);
  } finally {
    r.close();
  }
});

// Every subset of the three stale responses may finish while editing.
// No edit can restore a spent retry budget for the original generation.
for (let edits = 0; edits < 8; edits++) {
  test('the third stale allowance needs a manual retry across edit mask ' + edits, async () => {
    const read = runtime(),
      amount = BigInt(9500 + edits);
    const { key } = read(amount);
    const r = observe(key);
    try {
      const next = () => new Promise((done) => setImmediate(done));
      const options = { ...r.observer.options, staleTime: 0 };
      const state = () => read(amount, r.observer.getCurrentResult());
      const block = () => queries.invalidateChainReads(r.client, 1, 'block');
      const initial = block();
      for (let i = 0; i < 3; i++) {
        const editing = (edits & (1 << i)) !== 0;
        assert.equal(r.resolve.length, i + 1);
        if (editing) r.observer.setOptions({ ...options, enabled: false });
        void block();
        r.resolve[i](amount);
        await next();
        // The hook drives the real observer on return to the same draft.
        r.observer.setOptions({ ...options, enabled: state().enabled });
        await next();
        assert.equal(state().isApproved, false);
        if (i === 1) assert.equal(state().allowanceError, true);
      }
      if (r.resolve[3]) {
        r.resolve[3](amount);
        await next();
      }
      await initial;
      assert.equal(state().isApproved, false);
      assert.equal(state().enabled, false);
      assert.equal(state().allowanceError, true);
      await block();
      assert.equal(r.resolve.length, 3);
      assert.equal(read(amount, { data: amount, isSuccess: true }).isApproved, false);
      state().refetchAllowance();
      const confirmed = read(amount, { data: amount, isSuccess: true });
      assert.notDeepEqual(confirmed.key, key);
      assert.equal(confirmed.isApproved, true);
    } finally {
      r.close();
    }
  });
}
