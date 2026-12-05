import React, { useState } from 'react';
import Box from '@mui/material/Box';
import { Avatar } from '@mui/material';

interface CuratorIconProps {
  name: string;
  /** Icon URL from the Morpho API, used when there is no local one in public/curators. */
  image?: string | null;
}

/** "Steakhouse Financial" -> "steakhouse-financial": the file name in public/curators. */
export const curatorSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const CuratorIcon = ({ name, image }: CuratorIconProps) => {
  const slug = curatorSlug(name);
  const sources = [`/curators/${slug}.svg`, `/curators/${slug}.png`, image].filter(Boolean) as string[];
  const [index, setIndex] = useState(0);

  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    if (index + 1 < sources.length) {
      setIndex(index + 1);
    } else {
      // no source loaded: hide the icon
      (e.target as HTMLImageElement).style.display = 'none';
    }
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Avatar src={sources[index]} alt={`${name} icon`} sx={{ width: 24, height: 24 }} slotProps={{ img: { onError: handleError } }} />
    </Box>
  );
};
