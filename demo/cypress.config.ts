import { defineConfig } from "cypress";
import viteConfig from "./vite.config";
import { coverageEnabled, registerCoverageTasks, withCoverage } from "./cypress/coverage";

export default defineConfig({
  component: {
    devServer: {
      framework: "react",
      bundler: "vite",
      viteConfig: () => (coverageEnabled ? withCoverage(viteConfig) : viteConfig),
    },
    setupNodeEvents(on, config) {
      if (coverageEnabled) {
        registerCoverageTasks(on);
      }

      return config;
    },
    // Desktop-sized viewport: both editors have separate mobile-responsive
    // show/hide CSS for the visual/text panes (and default to OPPOSITE
    // initial states there), which is out of scope
    // for these shared behavioral scenarios.
    viewportWidth: 1280,
    viewportHeight: 800,
  },
  e2e: {
    // Against the real running demo app (react-scripts start), not cy.mount -
    // proves the visual/text editors round-trip correct JSON end-to-end.
    baseUrl: "http://localhost:3000",
    viewportWidth: 1280,
    viewportHeight: 800,
  },
});
