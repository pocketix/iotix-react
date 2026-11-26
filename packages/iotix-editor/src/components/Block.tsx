import {
  AbstractStatement,
  Block as LanguageBlock,
  Command,
  CompoundStatement as CompoundStatementModel
} from "../model/language.model";
import { Language, Statement as StatementModel } from "../model/meta-language.model";
import "./Block.css";
import "./Validation.css";
import { CmdStatement } from "./CmdStatement";
import { CompoundStatement } from "./CompoundStatement";
import { Statement } from "./Statement";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { useEffect, useState } from "react";
import { AutoComplete } from "primereact/autocomplete";
import { captureAnalyticsEvent } from "../util/analytics";
import { generateRandomId } from "../util/makeId";
import { InputText } from "primereact/inputtext";
import { ViolationMap, severityOf, statementViolations, toProblems, violationsAt } from "../util/violations";

const Block = (props: {
  block: LanguageBlock,
  language: Language,
  parent?: StatementModel,
  level: number,
  onUpdate: CallableFunction,
  /** The block's path in the program: `block` for the program's own, `block[0].block` for a statement's. */
  path?: string,
  violations?: ViolationMap,
  /** The label of the statement the block belongs to, for its messages. */
  parentLabel?: string,
  /** Hides the add-statement button (statements a command contains). */
  hideAdd?: boolean
}) => {
  const parent = props.parent ?? {
    name: "_"
  } as StatementModel;
  const path = props.path ?? "block";
  const blockViolations = violationsAt(props.violations, path);
  const blockSeverity = severityOf(blockViolations);
  const parentLabel = props.parentLabel ?? (parent.name === "_" ? "Program" : (props.language.statements[parent.name]?.label ?? parent.name));

  const [recommendedStatements, setRecommendedStatements] = useState([] as StatementModel[]);
  const [block, setBlock] = useState(props.block);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null as unknown as StatementModel);

  useEffect(() => {
    setBlock(props.block);
  }, [props.block]);

  const searchSuggestions = (query: string) => {
    const suggestions = Object.entries(props.language.statements)
      .filter(([key, val]) => (!val.levels || val.levels.includes(props.level)) &&
        (!val.avoidLevels || !val.avoidLevels.includes(props.level)) &&
        (!val.parents || val.parents.includes(parent.name)) &&
        (!val.avoidParents || !val.avoidParents.includes(parent.name)) && key.startsWith(query))
      .map(([, val]) => ({...val}));

    setRecommendedStatements(suggestions);
  };

  const add = () => {
    if (!selectedItem) {
      return;
    }

    const newBlock = [...block, {
      id: generateRandomId(),
      name: selectedItem.name || "",
      condition: undefined,
      params: [],
      block: []
    }];
    setBlock(newBlock);

    props.onUpdate(newBlock);

    captureAnalyticsEvent('added_statement', {
      statement: selectedItem.name,
      timestamp: new Date().toISOString(),
      vpl_version: 'vpl_old'
    });
  };

  const move = (index: number, direction: number) => {
    const newIndex = index + direction;

    const blockNextState = [...block];

    if ((index < 0 || newIndex < 0 || newIndex >= block.length || index >= block.length)) {
      return;
    }

    [blockNextState[index], blockNextState[newIndex]] = [blockNextState[newIndex], blockNextState[index]];

    setBlock(blockNextState);
    props.onUpdate(blockNextState);

    captureAnalyticsEvent('moved_statement', {
      movement: direction === 1 ? 'moved_down' : 'moved_up',
      timestamp: new Date().toISOString(),
      vpl_version: 'vpl_old'
    });
  };

  const remove = (index: number) => {
    captureAnalyticsEvent('removed_statement', {
      type: block[index].name,
      timestamp: new Date().toISOString(),
      vpl_version: 'vpl_old'
    });

    const blockNextState = [...block];
    blockNextState.splice(index, 1);
    setBlock(blockNextState);
    props.onUpdate(blockNextState);
  };

  const statementChanged = (statement: StatementModel, index: number) => {
    const blockNextState = [...block];
    blockNextState[index] = statement;
    setBlock(blockNextState);
    props.onUpdate(blockNextState);
  };

  function createTemplate(item: StatementModel) {
    return (
      <div className="recommendation-item">
        <i className={`pi ${item.icon}`}></i>
        <div>{item.label}</div>
      </div>
    );
  }

  return (
    <>
      <div className={`block ${blockSeverity ? `validation-${blockSeverity}` : ""}`} data-path={path}>
        {block.map((statement, index) => {
          const componentType: "cmd" | "compound" | undefined = props.language.statements[statement?.name]?.component;
          const statementPath = `${path}[${index}]`;

          if (componentType === "cmd") {
            return <CmdStatement statement={statement as Command} language={props.language}
                                 blockLength={block.length} position={index}
                                 parent={parent as unknown as AbstractStatement} level={props.level}
                                 onUp={() => move(index, -1)}
                                 onDown={() => move(index, 1)}
                                 onRemove={() => remove(index)}
                                 onStatementChanged={(statement: StatementModel) => statementChanged(statement, index)}
                                 path={statementPath} violations={props.violations}
                                 key={statement.id} />;
          }

          if (componentType === "compound") {
            return <CompoundStatement statement={statement as CompoundStatementModel}
                                      language={props.language}
                                      blockLength={block.length} position={index}
                                      parent={parent as unknown as AbstractStatement}
                                      level={props.level}
                                      onUp={() => move(index, -1)}
                                      onDown={() => move(index, 1)}
                                      onRemove={() => remove(index)}
                                      onStatementChanged={(statement: StatementModel) => statementChanged(statement, index)}
                                      path={statementPath} violations={props.violations}
                                      key={statement.id} />;
          }

          // Not in the language: shown with its parameters, condition and
          // statements, so nothing is lost while it is fixed in the text.
          const unknown = (statement ?? {}) as AbstractStatement & { params?: unknown, condition?: unknown, block?: unknown };
          const unknownViolations = statementViolations(props.violations, statementPath);
          const unknownParams = Array.isArray(unknown.params) ? unknown.params : [];
          const unknownChildren = Array.isArray(unknown.block) ? unknown.block as LanguageBlock : [];
          const asText = (value: unknown) => typeof value === "string" ? value : JSON.stringify(value);

          return <Statement onUp={() => move(index, -1)}
                            onDown={() => move(index, 1)}
                            onRemove={() => remove(index)}
                            body={
                              <>
                                {unknown.condition ?
                                  <div className="input-group unknown-condition" data-path={`${statementPath}.condition`}>
                                    <span>condition</span>
                                    <InputText className="input-field" value={asText(unknown.condition)} readOnly />
                                  </div> : <></>}
                                {unknownParams.map((param, paramIndex) =>
                                  <div key={paramIndex} className="input-group unknown-param" data-path={`${statementPath}.params[${paramIndex}]`}>
                                    <span>{paramIndex}</span>
                                    <InputText className="input-field" value={asText(param)} readOnly />
                                  </div>)}
                                {unknownChildren.length ?
                                  <Block block={unknownChildren} language={props.language} parent={unknown as any}
                                         parentLabel={asText(unknown.name)} level={props.level + 1}
                                         path={`${statementPath}.block`} violations={props.violations} hideAdd={true}
                                         onUpdate={(children: LanguageBlock) => statementChanged({ ...unknown, block: children } as any, index)} /> :
                                  <></>}
                              </>
                            }
                            color={props.language.err.color} icon={props.language.err.icon}
                            backgroundColor={props.language.err.backgroundColor}
                            error={unknownViolations.map(violation => violation.message).join("\n") || "Unknown statement!"}
                            problems={toProblems(asText(unknown.name ?? ""), unknownViolations)}
                            path={statementPath}
                            header={unknownParams.length ? <span>({unknownParams.map(asText).join(", ")})</span> : <></>}
                            title={statement?.name}
                            key={statement?.id ?? index} />;
        })}
        {blockViolations.map((violation, violationIndex) =>
          <div key={`violation-${violationIndex}`} data-rule={violation.rule}
               className={`validation-message ${violation.incomplete ? "incomplete" : "error"}`}>
            <i className={`pi ${violation.incomplete ? "pi-info-circle" : "pi-exclamation-triangle"}`}></i>
            <span>{toProblems(parentLabel, [violation])[0].text}</span>
          </div>)}
        {props.hideAdd ? <></> : <Button  icon="pi pi-plus" onClick={() => setDialogVisible(true)} style={{
          backgroundColor: props.language.statements[parent.name]?.backgroundColor ?? props.language.err.backgroundColor,
          borderColor: props.language.statements[parent.name]?.color ?? props.language.err.color,
          color: props.language.statements[parent.name]?.color ?? props.language.err.color
        }} />}
      </div>
      <Dialog onHide={() => {
        setDialogVisible(false);
      }} visible={dialogVisible} header={<span>Add statement</span>} footer={
        <>
          <Button  icon="pi pi-check" disabled={!selectedItem} onClick={() => {
            setDialogVisible(false);
            add();
          }} label="Add" />
          <Button  icon="pi pi-times" onClick={() => setDialogVisible(false)} label="Cancel" />
        </>
      }>
        <AutoComplete dropdown={true} completeMethod={(event) => searchSuggestions(event.query)} field="label"
                      value={selectedItem}
                      onChange={(e) => setSelectedItem(e.value)}
                      suggestions={recommendedStatements}
                      itemTemplate={createTemplate}
        />
      </Dialog>
    </>
  );
};

export { Block };
