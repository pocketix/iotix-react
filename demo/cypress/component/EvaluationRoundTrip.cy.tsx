import { IotixEditor } from "iotix-react";
import type { Program } from "iotix-react/dist/types/model/language.model";
import type { Language } from "iotix-react/dist/types/model/meta-language.model";
import type { EditorSettings } from "iotix-react/dist/types/model/editor-settings.model";

// The evaluation fixtures iotix-node runs with their expected commands - see
// iotix-shared-tests/README.md. Loading each into the editor and saving it
// back must give the same program, so the editor's output is exactly what
// the interpreter's tests evaluate.
import { fixtures, language } from "../../../iotix-shared-tests/fixtures/evaluation";
import * as selectorsModule from "../../../iotix-shared-tests/scenarios/selectors";
import * as scenarios from "../../../iotix-shared-tests/scenarios/sharedScenarios";

const { common, perRepo } = selectorsModule as unknown as {
  common: Record<string, string>;
  perRepo: { react: Record<string, string> };
};
const sel = { ...common, ...perRepo.react };

const manualSyncSettings = {
  menu: { enabled: true, enableToggleVisual: true, enableSaveVisual: true, enableUndo: true, enableRedo: true, enableSync: true, enableSaveText: true, enableToggleText: true, enableLang: true },
  visualEditor: { enabled: true },
  textEditor: { enabled: true, style: {} },
  common: { manualSync: true },
} as EditorSettings;

describe("Evaluation fixtures round-trip through the editor unchanged", () => {
  for (const [file, fixture] of Object.entries(fixtures)) {
    it(file, () => {
      const onProgramChange = cy.stub().as("onProgramChange");

      cy.mount(
        <IotixEditor
          language={language as unknown as Language}
          // A fresh copy per test, in case the editor edits it in place.
          program={JSON.parse(JSON.stringify(fixture.program)) as Program}
          level={0}
          onProgramChange={onProgramChange}
          settings={manualSyncSettings}
        />
      );

      scenarios.roundTripsProgramUnchanged(sel, fixture.program.block);
    });
  }
});
