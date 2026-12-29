/**
 * Option and region checks shared by every entry point. They throw `RenderCheck:` errors, which the
 * CLI turns into exit code 2 and the MCP server into an error result.
 */
import type { AssertionOptions, Region } from './types';

const fail = (m: string): never => {
  throw new Error(`RenderCheck: ${m}`);
};

function inRange(name: string, value: unknown, min: number, max: number) {
  if (value === undefined) return;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    fail(`${name} must be a number from ${min} to ${max} (got ${JSON.stringify(value)})`);
  }
}

/** Checks the numeric options. Throws on the first one that is not usable. */
export function validateOptions(options: AssertionOptions = {}): void {
  inRange('minConfidence', options.minConfidence, 0, 100);
  inRange('minContrastRatio', options.minContrastRatio, 1, 21);
  const r = options.region;
  if (r !== undefined) {
    for (const k of ['x', 'y', 'width', 'height'] as const) {
      if (typeof r[k] !== 'number' || !Number.isFinite(r[k])) fail(`region ${k} must be a finite number`);
    }
    if (r.width <= 0 || r.height <= 0) fail('region width and height must be greater than zero');
  }
}

/** The part of the region that lies inside the image, in whole pixels. Throws when none does. */
export function intersectRegion(region: Region, width: number, height: number): { left: number; top: number; width: number; height: number } {
  const left = Math.max(0, Math.round(region.x));
  const top = Math.max(0, Math.round(region.y));
  const right = Math.min(width, Math.round(region.x + region.width));
  const bottom = Math.min(height, Math.round(region.y + region.height));
  if (right - left < 1 || bottom - top < 1) {
    fail(`region ${region.x},${region.y},${region.width},${region.height} is outside the ${width}x${height} image`);
  }
  return { left, top, width: right - left, height: bottom - top };
}
