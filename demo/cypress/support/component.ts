import { mount } from "@cypress/react";

Cypress.Commands.add("mount", mount);

// The library initializes PostHog analytics as a side effect of import
// (see packages/iotix-editor/src/index.tsx) — stub it out so component
// tests don't depend on network access to posthog.iotix.org.
beforeEach(() => {
  cy.intercept("https://posthog.iotix.org/**", { statusCode: 200, body: {} });
});

// npm run test:coverage: hand the spec's istanbul counters to the Node side
// (cypress/coverage.ts) once all its tests have run.
after(() => {
  cy.window({ log: false }).then((win) => {
    const coverage = (win as unknown as { __coverage__?: unknown }).__coverage__;

    if (coverage) {
      cy.task("coverage:merge", coverage, { log: false });
    }
  });
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      mount: typeof mount;
    }
  }
}
