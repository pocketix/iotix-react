// Code coverage of the editor library for `npm run test:coverage`. With
// COVERAGE=1 the component specs import the library's TypeScript source
// (instead of its built bundle) instrumented by istanbul; after each spec the
// counters are merged here and written for `nyc report`.
import path from "path";
import fs from "fs";
import { mergeConfig, type UserConfig } from "vite";
import { createCoverageMap } from "istanbul-lib-coverage";

export const coverageEnabled = process.env.COVERAGE === "1";

const repositoryRoot = path.resolve(__dirname, "..", "..");
const outputDirectory = path.join(repositoryRoot, ".nyc_output");

export async function withCoverage(viteConfig: UserConfig): Promise<UserConfig> {
  // ESM-only, while Cypress loads its config as CommonJS.
  const { default: istanbul } = await import("vite-plugin-istanbul");

  return mergeConfig(viteConfig, {
    resolve: {
      alias: { "iotix-react": path.join(repositoryRoot, "packages/iotix-editor/src/index.tsx") },
    },
    plugins: [
      istanbul({
        cwd: repositoryRoot,
        include: ["packages/iotix-editor/src/**"],
        extension: [".ts", ".tsx"],
        requireEnv: false,
      }),
    ],
  });
}

export function registerCoverageTasks(on: Cypress.PluginEvents) {
  const coverage = createCoverageMap({});

  on("task", {
    "coverage:merge"(spec: Record<string, unknown>) {
      coverage.merge(spec as never);
      return null;
    },
  });

  on("after:run", () => {
    fs.mkdirSync(outputDirectory, { recursive: true });
    fs.writeFileSync(path.join(outputDirectory, "out.json"), JSON.stringify(coverage.toJSON()));
  });
}
