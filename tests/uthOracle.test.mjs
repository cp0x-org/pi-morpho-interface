import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/api/uthOracle.ts', import.meta.url), 'utf8')
  .replace("import { ApiUrls } from './constants';", 'const ApiUrls = {};');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
});
const { formatOracleValue } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

test('formats decimal values to ten significant digits without losing exact source values', () => {
  assert.equal(formatOracleValue('1.263049248647108289708174'), '1.263049249');
  assert.equal(formatOracleValue('1846.542135081986118943001704'), '1846.542135');
  assert.equal(formatOracleValue('0.000000123456789012'), '1.23456789e-7');
  assert.equal(formatOracleValue('1234567890123'), '1234567890000');
});

test('rounds across a significant-digit carry and preserves zero and non-decimal strings', () => {
  assert.equal(formatOracleValue('9.9999999995'), '10');
  assert.equal(formatOracleValue('0'), '0');
  assert.equal(formatOracleValue('0.000'), '0');
  assert.equal(formatOracleValue('1e'), '1e');
  assert.equal(formatOracleValue(null), null);
});
