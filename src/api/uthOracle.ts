import { ApiUrls } from './constants';

export interface UthOracleFormula {
  left: string;
  symbolic_steps: string[];
  numeric_steps: string[];
  result: string | null;
  result_unit: string | null;
  result_display_unit?: string | null;
  unit_derivation?: string;
}

export interface UthOracleNode {
  id: string;
  address?: string | null;
  contract_name?: string | null;
  current_value?: string | number | null;
  value_unit?: string | null;
}

export interface UthOracleStructure {
  root_node_id: string;
  nodes: UthOracleNode[] | Record<string, UthOracleNode>;
  edges: Array<{ from: string; to: string }>;
}

export interface UthOraclePriceExpression {
  operation?: string;
  node_id?: string;
  label?: string;
  value?: string | number | null;
  value_unit?: string | null;
  edge_label?: string;
  edge_relation?: string;
  selector_role?: string;
  active?: boolean;
  binding_node_id?: string;
  selected_node_id?: string;
  numerator?: UthOraclePriceExpression[];
  denominator?: UthOraclePriceExpression[];
  children?: UthOraclePriceExpression[];
  child?: UthOraclePriceExpression | null;
  [key: string]: unknown;
}

export interface UthOracleResponse {
  status: 'ready' | 'pending' | 'no_snapshot' | 'not_contract' | 'unsupported' | string;
  job?: { retry_after_seconds?: number } | null;
  latest_trace?: { analysis?: { price_explanation?: { formula?: UthOracleFormula }; price_expression?: UthOraclePriceExpression | null; oracle_structure?: UthOracleStructure } } | null;
}

export interface UthOracleApiStatus {
  apiKeyConfigured: boolean;
}

export async function fetchUthOracleApiStatus(signal?: AbortSignal): Promise<UthOracleApiStatus> {
  const response = await fetch(new URL(`${ApiUrls.uthOracleApi}/status`, window.location.origin), { signal });
  if (!response.ok) throw new Error(`UTH API status ${response.status}`);
  return response.json() as Promise<UthOracleApiStatus>;
}

const wait = (milliseconds: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
  const timeout = window.setTimeout(resolve, milliseconds);
  signal?.addEventListener('abort', () => {
    window.clearTimeout(timeout);
    reject(new DOMException('Aborted', 'AbortError'));
  }, { once: true });
});

/** Makes at most four authenticated proxy requests and observes a bounded server retry delay. */
export async function fetchUthOracle(chainId: number, oracleAddress: string, signal?: AbortSignal): Promise<UthOracleResponse> {
  const url = new URL(`${ApiUrls.uthOracleApi}/oracles/${chainId}/${encodeURIComponent(oracleAddress)}`, window.location.origin);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(url, { signal, headers: { accept: 'application/json' } });
    const payload = await response.json().catch(() => ({})) as UthOracleResponse & { detail?: string; error?: string };
    if (response.status === 202 || payload.status === 'pending') {
      if (attempt === 3) return payload;
      const retryAfter = Number(response.headers.get('Retry-After') ?? payload.job?.retry_after_seconds ?? 5);
      await wait(Math.max(1, Math.min(10, Number.isFinite(retryAfter) ? retryAfter : 5)) * 1000, signal);
      continue;
    }
    if (!response.ok) throw new Error(`UTH API ${response.status}: ${payload.detail ?? payload.error ?? response.statusText}`);
    return payload;
  }
  return { status: 'pending' };
}

export function flattenOracleStructure(structure: UthOracleStructure): Array<{ node: UthOracleNode; depth: number }> {
  const nodeList = Array.isArray(structure.nodes)
    ? structure.nodes
    : Object.entries(structure.nodes ?? {}).map(([id, node]) => ({ ...node, id: node.id || id }));
  const nodes = new Map(nodeList.map((node) => [node.id, node]));
  const children = new Map<string, string[]>();
  for (const edge of Array.isArray(structure.edges) ? structure.edges : []) {
    const list = children.get(edge.from) ?? [];
    list.push(edge.to);
    children.set(edge.from, list);
  }
  const output: Array<{ node: UthOracleNode; depth: number }> = [];
  const visited = new Set<string>();
  const visit = (id: string, depth: number) => {
    if (visited.has(id)) return;
    visited.add(id);
    const node = nodes.get(id);
    if (!node) return;
    output.push({ node, depth });
    for (const child of children.get(id) ?? []) visit(child, depth + 1);
  };
  visit(structure.root_node_id, 0);
  for (const node of nodeList) visit(node.id, 0);
  return output;
}

export interface UthOracleExpressionRow {
  key: string;
  nodeId?: string;
  address?: string;
  contractName: string;
  relation?: string;
  value?: string | number | null;
  valueUnit?: string | null;
  depth: number;
}

/** Walk the API's price_expression tree and enrich each expression with its structure node. */
export function flattenPriceExpressionTree(expression: UthOraclePriceExpression | null | undefined, structure?: UthOracleStructure): UthOracleExpressionRow[] {
  if (!expression || typeof expression !== 'object') return [];
  const structureNodes = structure
    ? (Array.isArray(structure.nodes) ? structure.nodes : Object.entries(structure.nodes ?? {}).map(([id, node]) => ({ ...node, id: node.id || id })))
    : [];
  const nodeById = new Map(structureNodes.map((node) => [node.id, node]));
  const rows: UthOracleExpressionRow[] = [];

  const visit = (item: UthOraclePriceExpression, depth: number, path: string, relation?: string) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return;
    const nodeId = typeof item.node_id === 'string' ? item.node_id : undefined;
    const structureNode = nodeId ? nodeById.get(nodeId) : undefined;
    const addressFromNodeId = nodeId?.split(':').at(-1);
    const address = structureNode?.address ?? (addressFromNodeId && /^0x[a-fA-F0-9]{40}$/.test(addressFromNodeId) ? addressFromNodeId : undefined);
    const operation = typeof item.operation === 'string' ? item.operation.replaceAll('_', ' ') : '';
    const label = typeof item.label === 'string' ? item.label : '';
    const contractName = structureNode?.contract_name || label || operation || address || 'Oracle dependency';
    const value = item.value ?? structureNode?.current_value;
    const valueUnit = item.value_unit ?? structureNode?.value_unit;

    rows.push({
      key: `${path}:${nodeId ?? operation}:${label}`,
      nodeId,
      address,
      contractName,
      relation,
      value: typeof value === 'string' || typeof value === 'number' ? value : null,
      valueUnit: typeof valueUnit === 'string' ? valueUnit : null,
      depth
    });

    const children: Array<{ item: UthOraclePriceExpression; fallbackRelation: string }> = [
      ...(Array.isArray(item.numerator) ? item.numerator.map((child) => ({ item: child, fallbackRelation: '× numerator' })) : []),
      ...(Array.isArray(item.denominator) ? item.denominator.map((child) => ({ item: child, fallbackRelation: '÷ denominator' })) : []),
      ...(Array.isArray(item.children) ? item.children.map((child) => ({ item: child, fallbackRelation: 'child' })) : []),
      ...(item.child && typeof item.child === 'object' && !Array.isArray(item.child) ? [{ item: item.child, fallbackRelation: 'underlying' }] : [])
    ];
    children.forEach(({ item: child, fallbackRelation: childRelation }, index) => {
      const childNodeId = typeof child.node_id === 'string' ? child.node_id : undefined;
      const bindingNodeId = typeof item.binding_node_id === 'string' ? item.binding_node_id : undefined;
      const selectedNodeId = typeof item.selected_node_id === 'string' ? item.selected_node_id : undefined;
      const childEdgeRelation = typeof child.edge_label === 'string'
        ? child.edge_label
        : typeof child.selector_role === 'string'
          ? child.selector_role
          : typeof child.edge_relation === 'string'
            ? child.edge_relation
            : childRelation;
      const status = child.active === true || (selectedNodeId && childNodeId === selectedNodeId)
        ? ' (active/current)'
        : child.active === false
          ? ' (inactive)'
          : bindingNodeId && childNodeId === bindingNodeId
            ? ' (binding)'
            : '';
      visit(child, depth + 1, `${path}.${index}`, `${childEdgeRelation}${status}`);
    });
  };

  visit(expression, 0, 'expression');
  return rows;
}

export function stripLeadingMultiply(step: string): string {
  return step.startsWith('× ') ? step.slice(2) : step;
}
