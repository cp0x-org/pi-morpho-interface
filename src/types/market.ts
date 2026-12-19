export interface MarketState {
  borrowAssets: number;
  supplyAssets: number;
  fee: number;
  utilization: number;
  dailyNetBorrowApy: number;
  dailyNetSupplyApy: number;
  totalLiquidity: string;
  totalLiquidityUsd: number;
  size: string;
  sizeUsd: number;
  netBorrowApy: number;
  netSupplyApy: number;
}
export interface Asset {
  address: string;
  symbol: string;
  decimals: number;
  logoURI?: string;
}

export interface MarketChain {
  id: number;
  network: string;
}

export interface MarketInterface {
  price: string;
  marketId: string;
  lltv: string;
  oracle: { address: string } | null;
  irmAddress: string;
  chain: MarketChain;
  loanAsset: Asset;
  collateralAsset: Asset;
  state: MarketState;
}

export type MarketDirectory = Omit<MarketInterface, 'price' | 'state'> & { price?: string; state?: MarketState };
