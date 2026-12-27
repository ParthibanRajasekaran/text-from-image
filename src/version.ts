/**
 * The published package version, injected at build time by vite.config.ts from
 * packages/rendercheck/package.json. Pages show this value and never type a version by hand.
 */
declare const __RENDERCHECK_VERSION__: string;

export const RENDERCHECK_VERSION: string = __RENDERCHECK_VERSION__;
