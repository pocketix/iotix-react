// The library starts PostHog once analytics is enabled and consented to.
// Stub PostHog Cloud so E2E runs don't depend on network access to it
// (mirrors cypress/support/component.ts).
beforeEach(() => {
  cy.intercept("https://*.posthog.com/**", { statusCode: 200, body: {} });
});
