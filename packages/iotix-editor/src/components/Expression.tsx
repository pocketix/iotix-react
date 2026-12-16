import { Dialog } from "primereact/dialog";
import { useEffect, useMemo, useRef, useState } from "react";
import "./Expression.css";
import "./Validation.css";
import { Button } from "primereact/button";
import { InputTextarea } from "primereact/inputtextarea";
import { Dropdown } from "primereact/dropdown";
import { Language, Variable } from "../model/meta-language.model";
import { InputText } from "primereact/inputtext";
import { preventDefaults } from "../util/preventDefaults";
import { captureAnalyticsEvent } from "../util/analytics";
import { Severity, checkEditorCondition } from "../util/violations";

const Expression = (props: {
  language: Language,
  expressionValue?: string,
  color: string,
  backgroundColor: string,
  blockType?: string,
  onExpressionValueChanged?: CallableFunction,
  /**
   * "condition" (the default): the value is a condition, which the dialog
   * checks against the interpreter's grammar and the language's variables.
   * "value": a command parameter, a literal value the interpreter does not
   * parse, so it is not checked.
   */
  kind?: "condition" | "value",
  /** Outlines the inline field: a validation problem points at this value. */
  severity?: Severity,
  /** The validation messages for this value, as the inline field's tooltip. */
  problemText?: string
}) => {
  const variables = props.language.variables;
  const [visible, setVisible] = useState(false);
  const [expressionString, setExpressionString] = useState(props.expressionValue?.toString() ? props.expressionValue : "");
  const [selectedVariable, setSelectedVariable] = useState({} as Variable);
  const textAreaRef = useRef({} as HTMLTextAreaElement);
  const [isChanged, setIsChanged] = useState(false);
  const checksCondition = (props.kind ?? "condition") === "condition";

  // Checked whenever the dialog shows a condition: when it opens (a pasted or
  // loaded condition is checked right away) and on every edit.
  const problems = useMemo(
    () => visible && checksCondition ? checkEditorCondition(expressionString ?? "", props.language) : [],
    [visible, checksCondition, expressionString, props.language]
  );
  const hasProblems = problems.length > 0;

  useEffect(() => {
    setExpressionString(props.expressionValue?.toString() ? props.expressionValue : "");
  }, [props.expressionValue]);

  const handleDialogSpie = () => {
    captureAnalyticsEvent('opened_expression_editor', {
      timestamp: new Date().toISOString(),
      vpl_version: 'vpl_old'
    });
  };

  const addVariable = () => {
    if (!selectedVariable.label)
      return;

    const start = textAreaRef.current.selectionStart;
    const end = textAreaRef.current.selectionEnd;

    const newString = expressionString.substring(0, start) + selectedVariable.label + expressionString.substring(end, expressionString.length);
    setExpressionString(newString);

    captureAnalyticsEvent('added_variable_to_expression', {
      variable: selectedVariable.label,
      timestamp: new Date().toISOString(),
      vpl_version: 'vpl_old'
    });
  };

  const updateExpression = (value: string) => {
    setExpressionString(value);
    setIsChanged(true);
  };

  const setExpressionAndClose = () => {
    updateExpression(expressionString);
    props.onExpressionValueChanged?.(expressionString);
    setVisible(false);

    captureAnalyticsEvent('updated_expression_dialog', {  
      expression: expressionString,
      block_type: props.blockType,
      timestamp: new Date().toISOString(),
      vpl_version: 'vpl_old'
    });
  };

  const onBlur = (value: string) => {
    if (isChanged) {
      captureAnalyticsEvent('updated_expression_input_field', {
        expression: expressionString,
        block_type: props.blockType,
        timestamp: new Date().toISOString(),
        vpl_version: 'vpl_old'
      });

      setIsChanged(false);
    }

    updateExpression(value);
    props.onExpressionValueChanged?.(expressionString);
    setVisible(false);
  };

  // In the open list a long name wraps after a dot first ("Water Level." |
  // "lvl_measurement_percent_full"); a piece wider than the list breaks anywhere.
  const variableItem = (option: { label: string }) =>
    (option.label.match(/[^.]*\.|[^.]+/g) ?? [option.label]).map((part, index) =>
      <span key={index} className="variable-part">{part}</span>);

  const footer = <>
    <Button  label="Cancel" icon="pi pi-times" onClick={() => setVisible(false)}
            className="p-button-text" />
    <Button  label="Ok" icon="pi pi-check" disabled={hasProblems} onClick={setExpressionAndClose} autoFocus />
  </>;

  const header = <>
    <span>Expression</span>
  </>;

  return (
    <>
      <div className={`p-inputgroup ${props.severity ? `field-${props.severity}` : ""}`}>
        <InputText className="input-field" value={expressionString} title={props.problemText || undefined} onChange={(e) => updateExpression(e.target.value)}
                   onClick={preventDefaults} onBlur={(e) => onBlur(e.target.value)}/>
        <Button  icon="pi pi-ellipsis-h" onClick={(event) => {
          setVisible(true);
          preventDefaults(event);
          handleDialogSpie();
        }} style={{
          backgroundColor: props.backgroundColor,
          borderColor: props.color,
          color: props.color,
        }}/>
      </div>
      <Dialog visible={visible} onHide={() => setVisible(false)} draggable={false} resizable={false}
              breakpoints={{ "960px": "75vw" }} style={{ width: "50vw" }}
              footer={footer} header={header} onClick={preventDefaults} dismissableMask={true} onMaskClick={(e) =>
        preventDefaults(e.nativeEvent)
      }>
        <div className="dialog-menu">
          <Dropdown value={selectedVariable} onChange={(e) => setSelectedVariable(e.value)}
                    options={variables} optionLabel="label" className={"grow"} panelClassName="expression-variable-panel"
                    itemTemplate={variableItem} placeholder="Use a variable" />
          <Button  label="Add" icon="pi pi-plus" onClick={addVariable} outlined />
        </div>
        <InputTextarea value={expressionString} className={`text-area ${hasProblems ? "error" : ""}`} ref={textAreaRef}
                       onChange={(e) => {
                         updateExpression(e.target.value);
                       }} rows={5} cols={30} />
        {hasProblems ?
          <div className="validation-messages expression-problems">
            {problems.map((problem, index) =>
              <div key={index} className="validation-message error" data-rule={problem.rule}>
                <i className="pi pi-exclamation-triangle"></i>
                <span>{problem.message}</span>
              </div>)}
          </div> : <></>}
      </Dialog>
    </>
  );
};

export { Expression };
