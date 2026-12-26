export const HUD_TOTAL_TICKS = 60;
export const HUD_MAX_TICK_STAGGER_MS = 280;

export interface HudTickSegment {
  index: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  delayMs: number;
}

/**
 * Clamps any numeric progress value relative to `max` into [0, 100].
 * Non-finite inputs (NaN, Infinity, -Infinity) safely resolve to 0.
 */
export function clampProgressPercent(value: number, max: number = 100): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  const safeMax =
    typeof max === 'number' && Number.isFinite(max) && max > 0 ? max : 100;
  const pct = (value / safeMax) * 100;
  if (!Number.isFinite(pct)) return 0;
  return Math.min(100, Math.max(0, pct));
}

/**
 * Returns a rounded integer percentage in [0, 100] for display and ARIA values.
 */
export function roundProgressPercent(value: number, max: number = 100): number {
  return Math.round(clampProgressPercent(value, max));
}

/**
 * Computes the count of active radial gauge ticks: round(percent * 0.6) clamped to [0, totalTicks].
 */
export function getLitTickCount(
  percent: number,
  totalTicks: number = HUD_TOTAL_TICKS
): number {
  const safeTicks =
    typeof totalTicks === 'number' && Number.isFinite(totalTicks) && totalTicks > 0
      ? Math.round(totalTicks)
      : HUD_TOTAL_TICKS;
  const safePercent = clampProgressPercent(percent, 100);
  return Math.min(safeTicks, Math.max(0, Math.round((safePercent / 100) * safeTicks)));
}

/**
 * Precomputes radial tick line coordinates clockwise from 12 o'clock around `(center, center)`.
 */
export function buildRadialTicks(
  totalTicks: number = HUD_TOTAL_TICKS,
  center: number = 52,
  innerRadius: number = 40.5,
  outerRadius: number = 48.5
): HudTickSegment[] {
  const count = Math.max(1, Math.round(totalTicks));
  const ticks: HudTickSegment[] = [];
  const divisor = Math.max(1, count - 1);

  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (i / count) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ticks.push({
      index: i,
      x1: Number((center + cos * innerRadius).toFixed(2)),
      y1: Number((center + sin * innerRadius).toFixed(2)),
      x2: Number((center + cos * outerRadius).toFixed(2)),
      y2: Number((center + sin * outerRadius).toFixed(2)),
      delayMs: Math.round((i / divisor) * HUD_MAX_TICK_STAGGER_MS),
    });
  }

  return ticks;
}
