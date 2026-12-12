export function fitValueFontSize(text: string, base = 'var(--t-amount-size)'): string {
  // Cp0xGrotesk tabular digits are 0.62em wide.
  const widthInEm = (Math.max(1, text.length) * 0.62).toFixed(2);
  return `clamp(16px, calc(100cqi / ${widthInEm}), ${base})`;
}
