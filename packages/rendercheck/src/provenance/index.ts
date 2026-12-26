/**
 * Public entry of the provenance reader. It is built and exported on its own (`./provenance`)
 * and is deliberately not re-exported from `./core`, so Playwright and Cypress users never load it.
 */
export * from './limits';
export * from './report';
export * from './load';
export * from './compare';
export { assess as checkProvenance, reportForTooLarge } from './assess';
