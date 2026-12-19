import React from 'react';
import Box from '@mui/material/Box';
import { TokenIcon } from './TokenIcon';

interface TokenPairIconProps {
  primarySymbol: string;
  secondarySymbol: string;
  primaryLogoURI?: string;
  secondaryLogoURI?: string;
  size?: number;
}

/** Overlapping token icons for a market pair (collateral / loan), matching the visual footprint of a single TokenIcon. */
export const TokenPairIcon: React.FC<TokenPairIconProps> = ({
  primarySymbol,
  secondarySymbol,
  primaryLogoURI,
  secondaryLogoURI,
  size = 28
}) => {
  if (!primarySymbol && !secondarySymbol) {
    return null;
  }

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
      {primarySymbol && (
        <TokenIcon
          symbol={primarySymbol}
          logoURI={primaryLogoURI}
          sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}
          avatarProps={{
            alt: '',
            sx: { width: size, height: size }
          }}
        />
      )}
      {secondarySymbol && (
        <TokenIcon
          symbol={secondarySymbol}
          logoURI={secondaryLogoURI}
          sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, ml: primarySymbol ? -1.25 : 0 }}
          avatarProps={{
            alt: '',
            sx: {
              width: size,
              height: size,
              zIndex: 1,
              border: '2px solid',
              borderColor: 'background.paper',
              boxSizing: 'content-box'
            }
          }}
        />
      )}
    </Box>
  );
};
