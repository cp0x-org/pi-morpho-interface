import {
  mainnet,
  base,
  polygon,
  unichain,
  arbitrum,
  optimism,
  worldchain,
  hyperEvm,
  katana,
  monad,
  stable,
  tempo,
  arc,
  xLayer,
  Chain
} from 'wagmi/chains';

import { robinhood } from './robinhood';

/** Chains the interface supports, in the order wallets list them. */
export const supportedChains: readonly [Chain, ...Chain[]] = [
  mainnet,
  base,
  polygon,
  unichain,
  arbitrum,
  optimism,
  worldchain,
  hyperEvm,
  katana,
  monad,
  stable,
  tempo,
  robinhood,
  arc,
  xLayer
];

const supportedChainIds = new Set<number>(supportedChains.map((chain) => chain.id));

/**
 * Whether wagmi knows the chain. The Morpho API also lists markets and vaults on chains the interface does not configure
 * (a new chain Morpho starts indexing, e.g. Alpen): wagmi throws ChainNotConfiguredError for any read, block watch or
 * switch on such a chain, which took the whole page down. API data is filtered with this, and chain-bound hooks check it.
 */
export const isSupportedChainId = (chainId: number | undefined | null): chainId is number =>
  typeof chainId === 'number' && supportedChainIds.has(chainId);
