// Compile this consumer example against the packed SDK and actual Cypress types in CI.
import { defineConfig } from 'cypress';
import { registerRenderCheck } from '@rendercheck/sdk/cypress/plugin';
import '@rendercheck/sdk/cypress';

export default defineConfig({
  e2e: {
    setupNodeEvents(on) {
      registerRenderCheck(on);
      on('task', { ping: () => 'pong' });
      on('after:run', () => Promise.resolve());
    },
  },
});
