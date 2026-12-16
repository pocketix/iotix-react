/// <reference types="vite/client" />
import { IotixEditor } from "iotix-react";
import type { Program } from "iotix-react/dist/types/model/language.model";
import type { Language } from "iotix-react/dist/types/model/meta-language.model";
import type { EditorSettings } from "iotix-react/dist/types/model/editor-settings.model";
import { statementViolations, severityOf, indexViolations, validateEditorProgram } from "../../../packages/iotix-editor/src/util/violations";

// The evaluation fixtures (see EvaluationRoundTrip.cy.tsx). Each invalid one
// must show its problems on the blocks they belong to: the editor runs the
// interpreter's validator (copied from iotix-node) on the program it shows.
import { fixtures as evaluationFixtures, language } from "../../../iotix-shared-tests/fixtures/evaluation";

// Newer iotix-shared-tests fixtures name the language they are validated
// against, and a case may override it (after a device update).
type Fixture = {
  language?: string;
  program: { block: unknown[] };
  cases: { language?: string }[];
};
const fixtures = evaluationFixtures as unknown as Record<string, Fixture>;

// Every language file next to the fixtures (language.json, and e.g.
// language-after-update.json, which a fixture's case names after a device update).
const languageFiles = import.meta.glob("../../../iotix-shared-tests/fixtures/evaluation/language*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

const languageFile = (name: string) => {
  const found = Object.entries(languageFiles).find(([file]) => file.endsWith(`/${name}`));

  expect(found, `language file ${name}`).to.not.equal(undefined);

  return found![1] as Language;
};

const evaluationLanguage = language as unknown as Language;

const bothPanesSettings = {
  menu: { enabled: true, enableToggleVisual: true, enableSaveVisual: true, enableUndo: true, enableRedo: true, enableSync: true, enableSaveText: true, enableToggleText: true, enableLang: true },
  visualEditor: { enabled: true },
  textEditor: { enabled: true, style: {} },
  common: { manualSync: false },
} as EditorSettings;

function mountProgram(program: unknown, lang: Language = evaluationLanguage, settings?: EditorSettings) {
  const onProgramChange = cy.stub().as("onProgramChange");

  cy.mount(
    <IotixEditor
      language={lang}
      program={JSON.parse(JSON.stringify(program)) as Program}
      level={0}
      onProgramChange={onProgramChange}
      settings={settings}
    />
  );
  cy.get(".block").should("exist");
}

const byPath = (path: string) => `[data-path="${path}"]`;
const FIELD_SUFFIX = /\.(condition|params\[\d+\])$/;

// A fixture's program is invalid under the language of the case that expects
// a validation error (capability-removed: the language after a device update).
const fixtureLanguageName = (fixture: Fixture) =>
  fixture.cases.find(item => item.language)?.language ?? fixture.language ?? "language.json";

describe("Validation: invalid evaluation fixtures show their problems", () => {
  Object.entries(fixtures)
    .filter(([file, fixture]) => file.startsWith("invalid/") && (fixture.language ?? "language.json") === "language.json")
    .forEach(([file, fixture]) => {
      it(file, () => {
        const lang = fixtureLanguageName(fixture) === "language.json" ? evaluationLanguage : languageFile(fixtureLanguageName(fixture));
        const violations = validateEditorProgram(fixture.program, lang);

        mountProgram(fixture.program, lang);

        if (violations.length === 0) {
          // runaway-loop: valid under the language, only the interpreter's
          // iteration limit stops it.
          cy.get(".validation-message").should("not.exist");
          return;
        }

        const map = indexViolations(violations);

        cy.get(".validation-message:visible").should("have.length.at.least", 1);

        violations.forEach(violation => {
          cy.get(".validation-message").should("contain.text", violation.message);

          if (FIELD_SUFFIX.test(violation.path)) {
            // The field is outlined, and its statement is marked.
            cy.get(byPath(violation.path)).should("have.class", violation.incomplete ? "field-incomplete" : "field-error");
            const statementPath = violation.path.replace(FIELD_SUFFIX, "");
            cy.get(byPath(statementPath)).should("have.class", `validation-${severityOf(statementViolations(map, statementPath))}`);
          } else {
            const marked = violation.rule === "empty-block" ? "validation-incomplete" :
              `validation-${severityOf(statementViolations(map, violation.path))}`;

            cy.get(byPath(violation.path)).should("have.class", marked);
          }
        });
      });
    });
});

describe("Validation: valid fixtures", () => {
  ["irrigation.json", "retention.json"].forEach(file => {
    it(`${file} shows no messages`, () => {
      mountProgram(fixtures[file].program);
      cy.get(".accordion").should("have.length.at.least", 1);
      cy.get(".validation-message").should("not.exist");
      cy.get(".validation-error, .validation-incomplete, .field-error, .field-incomplete").should("not.exist");
    });
  });
});

describe("Validation: language changes", () => {
  it("marks commands a language update removed (language cog dialog)", () => {
    const updated = JSON.parse(JSON.stringify(language));
    delete updated.statements["22.1.setRelay1"];

    mountProgram(fixtures["retention.json"].program);
    cy.get(".validation-message").should("not.exist");

    cy.get("button:has(.pi-cog)").click();
    cy.get(".lang-text-area").then(($area) => {
      const area = $area[0] as HTMLTextAreaElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;

      setter.call(area, JSON.stringify(updated));
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    cy.contains("button", /^Ok$/).click();

    cy.get(".validation-message").should("have.length", 2);
    cy.get(".validation-message").should("contain.text", "device 22 has no such command");
    cy.get(byPath("block[0].block[0].block[0].block[0]")).should("have.class", "validation-error")
      .find(".unknown-param input").should("have.value", "close");
  });
});

describe("Validation: conditions", () => {
  const malformed = {
    block: [{ name: "if", condition: "21.lvl_measurement_percentage_full >", block: [{ name: "22.1.setRelay1", params: ["close"] }] }]
  };

  it("outlines a malformed condition on load and shows the parse error", () => {
    mountProgram(malformed);

    cy.get(byPath("block[0].condition")).should("have.class", "field-error");
    cy.get(byPath("block[0]")).should("have.class", "validation-error")
      .find(".validation-message.error").should("contain.text", "If: Could not parse condition");
  });

  it("flags a malformed condition when the dialog opens, disables Ok and keeps Add enabled", () => {
    mountProgram(malformed);

    cy.get(`${byPath("block[0].condition")} button:has(.pi-ellipsis-h)`).click();
    cy.get(".p-dialog .text-area").should("be.visible").and("have.class", "error");
    cy.get(".expression-problems").should("contain.text", "Could not parse condition");
    cy.contains(".p-dialog button", /^Ok$/).should("be.disabled");
    cy.contains(".p-dialog button", /^Add$/).should("not.be.disabled");

    // Completing the condition clears the problem.
    cy.get(".p-dialog .text-area").type(" 50", { delay: 0 });
    cy.get(".p-dialog .text-area").should("not.have.class", "error");
    cy.get(".expression-problems").should("not.exist");
    cy.contains(".p-dialog button", /^Ok$/).should("not.be.disabled");
  });

  it("flags a reference to an unknown device in the dialog", () => {
    mountProgram({ block: [{ name: "if", condition: "9.temperature > 20", block: [{ name: "22.1.setRelay1", params: ["close"] }] }] });

    cy.get(`${byPath("block[0].condition")} button:has(.pi-ellipsis-h)`).click();
    cy.get(".expression-problems").should("contain.text", "device 9 (in 9.temperature) is not known");
    cy.contains(".p-dialog button", /^Ok$/).should("be.disabled");
  });
});

describe("Validation: incomplete blocks", () => {
  it("shows a new If (no condition, empty body) in amber, not red", () => {
    mountProgram({ block: [{ name: "if", condition: "", block: [] }] });

    cy.get(byPath("block[0]")).should("have.class", "validation-incomplete").and("not.have.class", "validation-error");
    cy.get(`${byPath("block[0]")} > .accordion-header`).should("not.have.class", "error");
    cy.get(`${byPath("block[0]")} > .accordion-header .accordion-icon`).should("have.class", "pi-question-circle");
    cy.get(`${byPath("block[0]")} > .validation-messages .validation-message`)
      .should("have.class", "incomplete").and("contain.text", "If: needs a condition");
    cy.get(byPath("block[0].condition")).should("have.class", "field-incomplete");
    cy.get(byPath("block[0].block")).should("have.class", "validation-incomplete")
      .children(".validation-message.incomplete").should("contain.text", "If: Empty block");
    cy.get(".validation-message.error").should("not.exist");
  });
});

describe("Validation: what the visual editor used to hide", () => {
  it("renders statements a command contains, and removing the last drops the block", () => {
    mountProgram({ block: [{ name: "22.1.setRelay1", params: ["close"], block: [{ name: "23.1.setValve", params: ["open"] }] }] });

    cy.get(byPath("block[0]")).should("have.class", "validation-error")
      .find("> .validation-messages").should("contain.text", "is a command and cannot contain statements, but contains 1");
    cy.get(".contained-statements").should("contain.text", "Contained statements (not allowed here)");
    cy.get(`.contained-statements ${byPath("block[0].block[0]")} .accordion-title`).should("have.text", "GardenValve.setValve");

    cy.get(`${byPath("block[0].block[0]")} > .accordion-header .pi-times`).click({ force: true });
    cy.get(".contained-statements").should("not.exist");
    cy.get("@onProgramChange").its("lastCall.args.0.block.0").should((statement: any) => {
      expect(statement).to.not.have.property("block");
      expect(statement.params).to.deep.equal(["close"]);
    });
    cy.get(".validation-message").should("not.exist");
  });

  it("shows an unknown statement's params and the reason", () => {
    mountProgram({ block: [{ name: "22.9.selfDestruct", params: ["now"] }] });

    cy.get(byPath("block[0]")).should("have.class", "validation-error");
    cy.get(`${byPath("block[0].params[0]")} input`).should("have.value", "now");
    cy.get(".validation-message").should("contain.text", "22.9.selfDestruct: device 22 has no such command");
  });

  it("labels structure fields with name and type and shows extra params", () => {
    // setRelay1 with one typed field, as newer iotix-shared-tests languages declare it.
    const typed = JSON.parse(JSON.stringify(language));
    typed.statements["22.1.setRelay1"].extensions = { params: { type: "structure", defs: [{ name: "state", type: "string" }] } };

    mountProgram({ block: [{ name: "22.1.setRelay1", params: ["close", "open"] }] }, typed as Language);

    cy.get(byPath("block[0].params[0]")).should("contain.text", "state").and("contain.text", "· string");
    cy.get(`${byPath("block[0].params[1]")}.extra-param`).should("contain.text", "extra")
      .find("input.input-field").should("have.value", "open");
    cy.get(".validation-message").should("contain.text", "takes 1 parameter(s) (state), got 2");

    cy.get(`${byPath("block[0].params[1]")} .pi-times`).click({ force: true });
    cy.get("@onProgramChange").its("lastCall.args.0.block.0.params").should("deep.equal", ["close"]);
    cy.get(".extra-param").should("not.exist");
    cy.get(".validation-message").should("not.exist");
  });
});

describe("Validation: text editor JSON errors", () => {
  it("shows the JSON error under the text and a banner over the visual editor", () => {
    mountProgram(fixtures["retention.json"].program, evaluationLanguage, bothPanesSettings);

    cy.get(".text-editor .text-area").clear().type("[{", { delay: 0 });
    cy.get(".text-editor-error", { timeout: 3000 }).should("be.visible").and("contain.text", "JSON");
    cy.get(".text-error-banner").should("be.visible")
      .and("contain.text", "The text has a JSON error; the visual editor shows the last valid program.");
    // The visual editor keeps the last valid program.
    cy.get(".visual-editor .accordion").should("have.length.at.least", 1);

    cy.get(".text-editor .text-area").clear().type("{{}}", { delay: 0 });
    cy.get(".text-editor-error", { timeout: 3000 }).should("contain.text", "Expected a JSON array of statements");
    cy.get(".text-error-banner").should("be.visible");
    cy.get("@onProgramChange").should("not.have.been.called");

    cy.get(".text-editor .text-area").clear().type("[]", { delay: 0 });
    cy.get(".text-editor-error", { timeout: 3000 }).should("not.exist");
    cy.get(".text-error-banner").should("not.exist");
    cy.get("@onProgramChange").its("lastCall.args.0.block").should("deep.equal", []);
  });

  it("validates a program pasted into the text editor", () => {
    mountProgram({ block: [] }, evaluationLanguage, bothPanesSettings);

    cy.get(".text-editor .text-area").clear()
      .type(JSON.stringify([{ name: "fork", condition: "", block: [{ name: "while", condition: "23.cycles < 3", block: [{ name: "23.1.setValve", params: ["pulse"] }] }] }]),
        { delay: 0, parseSpecialCharSequences: false });
    cy.get(byPath("block[0].block[0]"), { timeout: 3000 }).should("have.class", "validation-error")
      .find("> .validation-messages").should("contain.text", "While: must not be inside \"fork\"");
  });
});
