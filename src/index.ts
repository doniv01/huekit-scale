/**
 * @huekit/scale — generate a perceptual lightness scale from one OKLCH color
 *
 * Part of huekit, the OKLCH toolkit for designers.
 * Zero dependencies. Pure math.
 */

export interface OklchInput {
  /** Lightness 0–1 (ignored — the scale generates its own L per stop) */
  l?: number;
  /** Chroma 0+ */
  c: number;
  /** Hue angle in degrees 0–360 */
  h: number;
}

export interface ScaleOptions {
  /** Decimal places in each oklch() string (default: 4) */
  precision?: number;
  /**
   * Map of stop name → lightness value (0–1). Defaults to an 11-stop
   * Tailwind-style ramp from 50 (lightest) to 950 (darkest).
   */
  stops?: Record<string | number, number>;
}

/** Default 11-stop lightness ramp, tuned for perceptual evenness. */
export const DEFAULT_STOPS: Record<number, number> = {
  50: 0.971,
  100: 0.936,
  200: 0.885,
  300: 0.808,
  400: 0.704,
  500: 0.602,
  600: 0.519,
  700: 0.446,
  800: 0.379,
  900: 0.317,
  950: 0.257,
};

const ACHROMATIC_THRESHOLD = 1e-4;

/**
 * Generate a lightness scale from a base color, keeping hue and chroma
 * constant while stepping lightness across the stops.
 *
 * @param input - A hex string ('#3b82f6') OR an OKLCH object ({ c, h })
 * @param options - precision and custom stops
 * @returns An object keyed by stop name, each an oklch() CSS string
 *
 * @example
 * scale('#3b82f6')
 * // → { 50: 'oklch(0.971 0.188 259.81)', ..., 950: 'oklch(0.257 0.188 259.81)' }
 *
 * scale({ c: 0.19, h: 260 })
 * // → { 50: 'oklch(0.971 0.19 260)', ... }
 */
export function scale(
  input: string | OklchInput,
  options: ScaleOptions = {}
): Record<string, string> {
  const { c, h } = resolveInput(input);
  const precision = options.precision ?? 4;
  const stops = options.stops ?? DEFAULT_STOPS;

  // Achromatic guard: if chroma is ~0, hue is meaningless, pin to 0.
  const chroma = round(c, precision);
  const hue = chroma < ACHROMATIC_THRESHOLD ? 0 : round(h, precision);

  const result: Record<string, string> = {};
  for (const [stop, lightness] of Object.entries(stops)) {
    const l = round(clamp(lightness, 0, 1), precision);
    result[stop] = `oklch(${l} ${chroma} ${hue})`;
  }
  return result;
}

// ─── input resolution ─────────────────────────────────────────────────────

function resolveInput(input: string | OklchInput): { c: number; h: number } {
  if (typeof input === "string") {
    return hexToCh(input);
  }
  if (input && typeof input.c === "number" && typeof input.h === "number") {
    return { c: input.c, h: input.h };
  }
  throw new Error(
    `Invalid input to scale(): expected a hex string or { c, h } object, got ${JSON.stringify(
      input
    )}`
  );
}

// Minimal inline hex → OKLCH chroma+hue (so scale has zero runtime deps).
// Mirrors @huekit/hex; kept local to avoid a dependency for this tiny need.
function hexToCh(hex: string): { c: number; h: number } {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length !== 3 && clean.length !== 6) {
    throw new Error(`Invalid hex color: "${hex}". Expected 3 or 6 digits.`);
  }
  if (!/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error(`Invalid hex color: "${hex}". Contains non-hex characters.`);
  }
  const full =
    clean.length === 3 ? clean.split("").map((x) => x + x).join("") : clean;
  const n = parseInt(full, 16);
  const r = lin(((n >> 16) & 255) / 255);
  const g = lin(((n >> 8) & 255) / 255);
  const b = lin((n & 255) / 255);

  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_;
  const bv = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_;

  const c = Math.sqrt(a * a + bv * bv);
  let hh = 0;
  if (c >= ACHROMATIC_THRESHOLD) {
    hh = (Math.atan2(bv, a) * 180) / Math.PI;
    if (hh < 0) hh += 360;
  }
  return { c, h: hh };
}

function lin(x: number): number {
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function round(n: number, precision: number): number {
  const f = Math.pow(10, precision);
  return Math.round(n * f) / f;
}
