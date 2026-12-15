import { ApiUrls } from './constants';

export type UthOracleValue = string | number | null;

export interface UthOracleAsset {
  symbol?: string | null;
  address?: string | null;
}

export interface UthOracleParameter {
  label: string;
  value?: UthOracleValue;
  display?: string | null;
  value_display?: string | null;
}

export interface UthOraclePrice {
  observed?: UthOracleValue;
  derived?: UthOracleValue;
  observed_basis?: string | null;
  derived_basis?: string | null;
  observed_block?: UthOracleValue;
  derived_block?: UthOracleValue;
  [key: string]: unknown;
}

export interface UthOracleConstructionFormula {
  symbolic?: string | string[] | null;
  numeric?: string | string[] | null;
  result?: UthOracleValue;
  unit?: string | null;
  unit_derivation?: string | null;
  basis?: string | null;
  block?: UthOracleValue;
  [key: string]: unknown;
}

export interface UthOracleFreshness {
  status?: string | null;
  block?: UthOracleValue;
  analysis_block?: UthOracleValue;
  value_block?: UthOracleValue;
  refreshed_at?: string | null;
  [key: string]: unknown;
}

export interface UthOracleConstructionRow {
  id: string;
  parent_id?: string | null;
  depth?: number;
  relation?: string | null;
  asset_role?: string | null;
  label?: string | null;
  mechanism_label?: string | null;
  mechanism?: string | null;
  operation?: string | null;
  address?: string | null;
  node_id?: string | null;
  provider?: string | { name?: string | null; address?: string | null; url?: string | null } | null;
  parameters?: UthOracleParameter[] | Record<string, UthOracleValue> | null;
  value?: UthOracleValue;
  unit?: string | null;
  value_basis?: string | null;
  value_block?: UthOracleValue;
  active?: boolean | null;
  binding?: 'binding' | 'non_binding' | 'tied' | 'unknown' | null;
  partial?: boolean | string | null;
  reference_row_id?: string | null;
  notes?: string | string[] | null;
  [key: string]: unknown;
}

export interface UthOraclePriceConstruction {
  schema_version: number;
  assets?: { base?: UthOracleAsset | null; quote?: UthOracleAsset | null };
  price?: UthOraclePrice;
  formula?: UthOracleConstructionFormula;
  freshness?: UthOracleFreshness;
  rows?: UthOracleConstructionRow[];
  notes?: string | string[] | null;
  [key: string]: unknown;
}

export interface UthOracleResponse {
  status: 'ready' | 'pending' | 'no_snapshot' | 'not_contract' | 'unsupported' | string;
  job?: { retry_after_seconds?: number; retrace_pending?: boolean } | null;
  latest_trace?: { analysis?: { price_construction?: UthOraclePriceConstruction | null } } | null;
}

/** Display a decimal value to ten significant digits without converting it to Number. */
export function formatOracleValue(value: UthOracleValue | undefined, significantDigits = 10): string | null {
  if (value === null || value === undefined || value === '') return null;
  const exact = String(value).trim();
  if (!exact) return null;
  const match = exact.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/);
  if (!match || (!match[2] && !match[3])) return exact;

  const sign = match[1];
  let digits = `${match[2]}${match[3] ?? ''}`;
  let decimalPosition = BigInt(match[2].length) + BigInt(match[4] ?? 0);
  const leadingZeroCount = digits.match(/^0*/)?.[0].length ?? 0;
  digits = digits.slice(leadingZeroCount);
  decimalPosition -= BigInt(leadingZeroCount);
  if (!digits) return '0';

  if (digits.length > significantDigits) {
    const rounded = BigInt(digits.slice(0, significantDigits)) + (digits[significantDigits] >= '5' ? 1n : 0n);
    const roundedDigits = rounded.toString();
    if (roundedDigits.length > significantDigits) {
      digits = roundedDigits;
      decimalPosition += 1n;
    } else {
      digits = roundedDigits;
    }
  }
  digits = digits.replace(/0+$/, '') || '0';

  const exponent = decimalPosition - 1n;
  if (exponent > 12n || exponent < -6n) {
    const mantissa = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
    return `${sign}${mantissa}e${exponent}`;
  }
  const decimalPositionNumber = Number(decimalPosition);
  if (decimalPosition <= 0n) return `${sign}0.${'0'.repeat(-decimalPositionNumber)}${digits}`;
  if (decimalPositionNumber >= digits.length) return `${sign}${digits}${'0'.repeat(decimalPositionNumber - digits.length)}`;
  return `${sign}${digits.slice(0, decimalPositionNumber)}.${digits.slice(decimalPositionNumber)}`;
}

/** Limit percentage parameter display to three decimal places without floating-point conversion. */
export function formatOraclePercentage(value: UthOracleValue | undefined, unitIsPercentage = false): string | null {
  if (value === null || value === undefined || value === '') return null;
  const text = String(value).trim();
  const match = text.match(/^([+-]?)(\d+)(?:\.(\d*))?(\s*%)?$/);
  if (!match || (!match[4] && !unitIsPercentage)) return null;

  const decimals = match[3] ?? '';
  const firstThree = decimals.slice(0, 3).padEnd(3, '0');
  let scaled = BigInt(match[2]) * 1000n + BigInt(firstThree || '0');
  if (decimals.length > 3 && decimals[3] >= '5') scaled += 1n;

  const whole = (scaled / 1000n).toString();
  const fraction = (scaled % 1000n).toString().padStart(3, '0').replace(/0+$/, '');
  const sign = match[1] === '-' && scaled > 0n ? '-' : match[1] === '+' ? '+' : '';
  return `${sign}${whole}${fraction ? `.${fraction}` : ''}${match[4] ? '%' : ''}`;
}

export interface UthOracleApiStatus {
  apiKeyConfigured: boolean;
}

export async function fetchUthOracleApiStatus(signal?: AbortSignal): Promise<UthOracleApiStatus> {
  const response = await fetch(new URL(`${ApiUrls.uthOracleApi}/status`, window.location.origin), { signal });
  if (!response.ok) throw new Error(`UTH API status ${response.status}`);
  return response.json() as Promise<UthOracleApiStatus>;
}

const wait = (milliseconds: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timeout = window.setTimeout(resolve, milliseconds);
    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timeout);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });

/** Makes at most four authenticated proxy requests and observes a bounded server retry delay. */
export async function fetchUthOracle(chainId: number, oracleAddress: string, signal?: AbortSignal): Promise<UthOracleResponse> {
  const url = new URL(`${ApiUrls.uthOracleApi}/oracles/${chainId}/${encodeURIComponent(oracleAddress)}`, window.location.origin);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(url, { signal, headers: { accept: 'application/json' } });
    const payload = (await response.json().catch(() => ({}))) as UthOracleResponse & { detail?: string; error?: string };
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
