import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/api/uthOracle.ts', import.meta.url), 'utf8')
  .replace("import { ApiUrls } from './constants';", 'const ApiUrls = {};');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
});
const { flattenOracleStructure, flattenPriceExpressionTree, stripLeadingMultiply } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

test('oracle dependencies are ordered from root to leaves and cycles are bounded', () => {
  const rows = flattenOracleStructure({
    root_node_id: 'root',
    nodes: [
      { id: 'leaf', address: '0x3' },
      { id: 'root', address: '0x1' },
      { id: 'child', address: '0x2' }
    ],
    edges: [
      { from: 'root', to: 'child' },
      { from: 'child', to: 'leaf' },
      { from: 'leaf', to: 'root' }
    ]
  });
  assert.deepEqual(rows.map(({ node, depth }) => [node.id, depth]), [['root', 0], ['child', 1], ['leaf', 2]]);
});

test('disconnected nodes remain visible as separate roots and missing edge targets are ignored', () => {
  const rows = flattenOracleStructure({
    root_node_id: 'root',
    nodes: [{ id: 'root' }, { id: 'orphan' }],
    edges: [{ from: 'root', to: 'missing' }]
  });
  assert.deepEqual(rows.map(({ node, depth }) => [node.id, depth]), [['root', 0], ['orphan', 0]]);
});

test('API node maps are normalized with their map key as fallback id', () => {
  const rows = flattenOracleStructure({
    root_node_id: 'root',
    nodes: {
      root: { id: 'root', contract_name: 'Root Oracle' },
      child: { address: '0x2', contract_name: 'Child Oracle' }
    },
    edges: [{ from: 'root', to: 'child' }]
  });
  assert.deepEqual(rows.map(({ node, depth }) => [node.id, depth]), [['root', 0], ['child', 1]]);
});

test('price explanation selects the displayed dependency nodes and their expression values', () => {
  const rows = flattenPriceExpressionTree({
    operation: 'MULTIPLY_DIVIDE',
    node_id: '1:0x1111111111111111111111111111111111111111',
    label: 'Root Oracle',
    value: '0.98',
    value_unit: 'USDC/PT',
    parameters: { ignored: 'not displayed' },
    numerator: [{
      operation: 'PRICE_FEED',
      node_id: '1:0x2222222222222222222222222222222222222222',
      label: 'Chainlink Feed',
      value: '0.99',
      value_unit: 'USD/PT',
      edge_label: 'collateral feed'
    }],
    denominator: [{
      operation: 'FIXED_VALUE',
      node_id: '1:0x3333333333333333333333333333333333333333',
      label: 'Scale',
      value: '1'
    }]
  }, {
    root_node_id: 'root',
    nodes: {
      '1:0x1111111111111111111111111111111111111111': { id: '1:0x1111111111111111111111111111111111111111', contract_name: 'Root Contract', current_value: 'wrong graph value' },
      '1:0x2222222222222222222222222222222222222222': { id: '1:0x2222222222222222222222222222222222222222', contract_name: 'Feed Contract' },
      '1:0x3333333333333333333333333333333333333333': { id: '1:0x3333333333333333333333333333333333333333', contract_name: 'Scale Contract' },
      unrelated: { id: 'unrelated', contract_name: 'Unrelated Graph Node', current_value: '0.000001' }
    },
    edges: []
  });

  assert.deepEqual(rows.map(({ contractName, value, depth, relation }) => [contractName, value, depth, relation]), [
    ['Root Contract', '0.98', 0, undefined],
    ['Feed Contract', '0.99', 1, 'collateral feed'],
    ['Scale Contract', '1', 1, '÷ denominator']
  ]);
  assert.equal(rows.some(({ contractName }) => contractName === 'Unrelated Graph Node'), false);
  assert.equal(rows.some((row) => 'parameters' in row), false);
});

test('formula step formatting removes only the leading multiply marker', () => {
  assert.equal(stripLeadingMultiply('× 2.5 × 1.2'), '2.5 × 1.2');
  assert.equal(stripLeadingMultiply('2.5 × 1.2'), '2.5 × 1.2');
});
