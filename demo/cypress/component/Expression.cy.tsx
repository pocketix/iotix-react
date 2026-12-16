import { Expression } from "../../../packages/iotix-editor/src/components/Expression";
import language from "../../../iotix-shared-tests/fixtures/language.json";

// Shared, framework-agnostic assertions — see iotix-shared-tests/README.md
import * as selectorsModule from "../../../iotix-shared-tests/scenarios/selectors";
import * as scenarios from "../../../iotix-shared-tests/scenarios/sharedScenarios";

const { common } = selectorsModule as unknown as { common: Record<string, string> };

// Regression test for "checkExpression()/syntaxError is a no-op" (see main
// report: `const [syntaxError] = useState(false)` had no setter, so the
// already-wired disabled-button/error-styling in this component's dialog
// never actually fired for any input, however malformed). Shared with
// iotixng's equivalent check in IotixVpProgram.cy.ts.
//
// The dialog checks a condition against the interpreter's grammar and the
// language's variables (checkCondition), so the reference these scenarios use
// must be a variable of the language: the shared language fixture's only
// variable is "temp", so "5451.Relay1" is added here.
const languageWithRelay = {
  ...(language as any),
  variables: [...(language as any).variables, { id: "5451.Relay1", label: "5451.Relay1" }],
};

function baseProps(overrides: Partial<Parameters<typeof Expression>[0]> = {}) {
  return {
    language: languageWithRelay,
    expressionValue: "",
    color: "#495057",
    backgroundColor: "#f5f5f5",
    onExpressionValueChanged: () => {},
    ...overrides,
  };
}

describe("Expression syntax validation (shared cross-repo scenario)", () => {
  it("flags a malformed expression and disables the Ok button", () => {
    cy.mount(<Expression {...baseProps()} />);
    scenarios.flagsSyntaxErrorAndDisablesOk(common, "5451.Relay1 ==");
  });

  it("does not flag a well-formed expression", () => {
    cy.mount(<Expression {...baseProps()} />);
    scenarios.acceptsWellFormedExpression(common, "5451.Relay1 == 1");
  });
});

// Regression test for the variable picker in the expression dialog: on a
// phone, picking a long variable name pushed the Add button out of the
// dialog. The open list must show the name in full and stay on screen; once
// picked, the closed field cuts the name off and Add stays inside the dialog.
// iotixng has the same test in IotixVpProgram.cy.ts.
describe("Expression variable picker on a phone", () => {
  const longName = "Water Level.lvl_measurement_percent_full";
  const wrapsAtDot = "Water Level.lvl_measurement_percent_full_of_the_tank";
  const tooLong = "Pump.a_parameter_name_far_too_long_for_one_line_of_a_phone_screen";

  it("shows a long name in full while picking and keeps Add inside the dialog", () => {
    cy.viewport(360, 780);
    const lang = {
      ...languageWithRelay,
      variables: [...languageWithRelay.variables, { id: longName, label: longName }, { id: wrapsAtDot, label: wrapsAtDot },
        { id: tooLong, label: tooLong }],
    };
    cy.mount(<Expression {...baseProps({ language: lang })} />);

    cy.get(common.expressionEllipsisButton).click({ force: true });
    cy.get(".p-dialog .p-dropdown").click();
    cy.contains(".p-dropdown-item", longName).should("be.visible").then(([item]) => {
      expect(item.scrollWidth, "the open list shows the name in full").to.be.at.most(item.clientWidth);
      expect(item.getBoundingClientRect().right, "the open list stays on screen").to.be.at.most(360);
    });
    // A name too long for one line breaks at the dot, not at the space in
    // "Water Level".
    cy.contains(".p-dropdown-item", wrapsAtDot).then(([item]) => {
      const [device, parameter] = Array.from(item.querySelectorAll(".variable-part"));
      expect(device.textContent).to.equal("Water Level.");
      expect(device.getClientRects(), "the device name stays on one line").to.have.length(1);
      expect(parameter.getClientRects(), "the parameter stays on one line").to.have.length(1);
      expect(parameter.getBoundingClientRect().top, "the parameter starts a new line")
        .to.be.at.least(device.getBoundingClientRect().bottom);
    });
    // A piece wider than the list breaks anywhere rather than spilling out.
    cy.contains(".p-dropdown-item", tooLong).then(([item]) => {
      expect(item.scrollWidth, "a too long piece wraps inside the list").to.be.at.most(item.clientWidth);
    });
    cy.contains(".p-dropdown-item", longName).click();

    cy.get(".p-dialog .p-dropdown").should("contain.text", "Water Level");
    cy.get(".p-dialog").then(([dialog]) => {
      const box = dialog.getBoundingClientRect();
      const field = dialog.querySelector(".p-dropdown")!.getBoundingClientRect();
      cy.contains(".p-dialog button", "Add").should("be.visible").then(([button]) => {
        const add = button.getBoundingClientRect();
        expect(add.right, "Add ends inside the dialog").to.be.at.most(box.right);
        expect(add.left, "Add starts after the field").to.be.at.least(field.right);
      });
    });
  });
});
