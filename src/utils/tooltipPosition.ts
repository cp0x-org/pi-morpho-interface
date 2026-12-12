type Size = { width: number; height: number };

export function tooltipPosition(
  { clientX, clientY }: { clientX: number; clientY: number },
  viewport: Size,
  scale = 1,
  box: Size = { width: 330, height: 230 }
) {
  const pageScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return {
    left: Math.max(8, Math.min(clientX / pageScale + 14, viewport.width / pageScale - box.width)),
    top: Math.max(8, Math.min(clientY / pageScale + 14, viewport.height / pageScale - box.height))
  };
}
