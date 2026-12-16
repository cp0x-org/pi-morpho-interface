import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// A data: module cannot resolve bare specifiers: point the chain imports at real files, stub the local chain.
const source = readFileSync(new URL('../src/chains/supported.ts', import.meta.url), 'utf8')
  .replace("from 'wagmi/chains'", `from '${import.meta.resolve('viem/chains')}'`)
  .replace("import { robinhood } from './robinhood';", 'const robinhood = { id: 4663 };');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
});
const { supportedChains, isSupportedChainId } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

test('supports Arc and X Layer next to the existing chains', () => {
  const ids = supportedChains.map((chain) => chain.id);
  for (const id of [1, 8453, 4663, 5042, 196]) assert.ok(ids.includes(id), `chain ${id} missing`);
  assert.equal(new Set(ids).size, ids.length, 'a chain is listed twice');
});

test('Arc and X Layer come with a default RPC, so no config.js entry is required', () => {
  for (const id of [5042, 196]) {
    const chain = supportedChains.find((item) => item.id === id);
    assert.ok(chain.rpcUrls.default.http.length > 0, `chain ${id} has no default RPC`);
  }
});

test('chains wagmi is not configured for are rejected', () => {
  assert.equal(isSupportedChainId(5042), true);
  assert.equal(isSupportedChainId(196), true);
  assert.equal(isSupportedChainId(29032), false, 'Alpen is listed by the Morpho API but not configured');
  assert.equal(isSupportedChainId(56), false);
  assert.equal(isSupportedChainId(undefined), false);
  assert.equal(isSupportedChainId(null), false);
  assert.equal(isSupportedChainId(Number.NaN), false);
});
