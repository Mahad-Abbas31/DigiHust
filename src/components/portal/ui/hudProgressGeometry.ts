export const HUD_TOTAL_TICKS = 72;
export const HUD_MAX_TICK_STAGGER_MS = 280;

export interface HudTickSegment {
  index: number;
  angleDeg: number;
  mixPercent: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  pointerX1: number;
  pointerY1: number;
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
 * Computes the count of active radial gauge ticks clamped to [0, totalTicks].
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
 * Returns the 0-based index of the pointer tick (last lit tick, or 0 at start when 0% lit).
 */
export function getPointerTickIndex(
  percent: number,
  totalTicks: number = HUD_TOTAL_TICKS
): number {
  const lit = getLitTickCount(percent, totalTicks);
  return lit > 0 ? lit - 1 : 0;
}

/**
 * Computes clockwise angle in degrees [0, 360) for the pointer tick.
 */
export function getPointerAngleDeg(
  percent: number,
  totalTicks: number = HUD_TOTAL_TICKS
): number {
  const safeTicks =
    typeof totalTicks === 'number' && Number.isFinite(totalTicks) && totalTicks > 0
      ? Math.round(totalTicks)
      : HUD_TOTAL_TICKS;
  const ptrIdx = getPointerTickIndex(percent, safeTicks);
  return Number(((ptrIdx / safeTicks) * 360).toFixed(2));
}

/**
 * Precomputes radial tick line coordinates clockwise from 12 o'clock around `(center, center)`.
 * Standard ticks are 10px long (`innerRadius`..`outerRadius`); pointer tick extends inward to 14px (`pointerInnerRadius`..`outerRadius`).
 */
export function buildRadialTicks(
  totalTicks: number = HUD_TOTAL_TICKS,
  center: number = 66,
  innerRadius: number = 54,
  outerRadius: number = 64,
  pointerInnerRadius: number = 50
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
      angleDeg: Number(((i / count) * 360).toFixed(2)),
      mixPercent: Math.round((i / divisor) * 100),
      x1: Number((center + cos * innerRadius).toFixed(2)),
      y1: Number((center + sin * innerRadius).toFixed(2)),
      x2: Number((center + cos * outerRadius).toFixed(2)),
      y2: Number((center + sin * outerRadius).toFixed(2)),
      pointerX1: Number((center + cos * pointerInnerRadius).toFixed(2)),
      pointerY1: Number((center + sin * pointerInnerRadius).toFixed(2)),
      delayMs: Math.round((i / divisor) * HUD_MAX_TICK_STAGGER_MS),
    });
  }

  return ticks;
}
