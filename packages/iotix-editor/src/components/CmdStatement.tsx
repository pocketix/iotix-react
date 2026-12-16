import { Language, Statement } from "../model/meta-language.model";
import { Statement as StatementComponent } from "./Statement";
import { AbstractStatement as AbstractStatementModel, Block as BlockModel, Command } from "../model/language.model";
import "./CmdStatement.css";
import "./Validation.css";
import { Button } from "primereact/button";
import { Expression } from "./Expression";
import { Block } from "./Block";
import { ViolationMap, severityOf, statementViolations, toProblems, violationsAt } from "../util/violations";

const defaultStatementLanguage: Statement = {
  name: "unknown",
  component: "cmd",
  label: "unknown",
  icon: "pi-bolt",
  color: "white",
  backgroundColor: "#F08080",
  extensions: {
    params: {
      type: "array",
      defs: "string"
    }
  }
};

const typeLabel = (type: unknown) => typeof type === "function" ? type.name.toLowerCase() : typeof type === "string" ? type : "";

const CmdStatement = (props: {
  statement: Command,
  language: Language,
  blockLength: number,
  position: number,
  parent: AbstractStatementModel,
  level: number,
  isOpen?: boolean,
  onUp: CallableFunction,
  onDown: CallableFunction,
  onRemove: CallableFunction,
  onStatementChanged: CallableFunction
  onOpen?: CallableFunction,
  /** The statement's path in the program, e.g. `block[0].block[1]`. */
  path?: string,
  violations?: ViolationMap
}) => {
  const statementFromLanguage = props.language.statements[props.statement.name];
  const params = statementFromLanguage?.extensions?.params;
  const path = props.path ?? `block[${props.position}]`;
  const label = statementFromLanguage?.label ?? props.statement.name;
  const ownViolations = statementViolations(props.violations, path);
  const severity = severityOf(ownViolations);
  const correctPosition = severity !== "error";
  const updating = false;
  const statementParams = Array.isArray(props.statement.params) ? props.statement.params : [];
  const containedStatements = (props.statement as Command & { block?: BlockModel }).block;
  const hasContainedStatements = Array.isArray(containedStatements) && containedStatements.length > 0;

  const backgroundColor = (correctPosition) ?
    (updating ? "#00AA00" : (statementFromLanguage?.backgroundColor ?? defaultStatementLanguage.backgroundColor ?? "")) :
    props.language.err.backgroundColor;
  const color = statementFromLanguage?.color ?? defaultStatementLanguage.color ?? "";

  const paramPath = (index: number) => `${path}.params[${index}]`;
  const paramSeverity = (index: number) => severityOf(violationsAt(props.violations, paramPath(index)));
  const paramClass = (index: number) => paramSeverity(index) ? `field-${paramSeverity(index)}` : "";
  const paramProblemText = (index: number) => violationsAt(props.violations, paramPath(index)).map(violation => violation.message).join("\n");

  const up = () => props.onUp();

  const down = () => props.onDown();

  const removeStatement = () => props.onRemove();

  const removeParam = (index: number) => {
    const newStatementParameters = [...statementParams];
    newStatementParameters.splice(index, 1);
    props.onStatementChanged({
      ...props.statement,
      params: newStatementParameters
    });
  };

  const editStatementParam = (value: string, index: number) => {
    const newStatementParameters = [...statementParams];
    newStatementParameters[index] = value;
    props.onStatementChanged({
      ...props.statement,
      params: newStatementParameters
    });
  };

  const add = () => {
    const newStatementParameters = [...statementParams, " "];
    props.onStatementChanged({
      ...props.statement,
      params: newStatementParameters
    });
  };

  // A command cannot contain statements; ones that arrive in its block (from
  // the text editor or a host) are shown so they can be moved or removed.
  // Removing the last one removes the block too.
  const containedBlockUpdate = (block: BlockModel) => {
    const { block: _removed, ...withoutBlock } = props.statement as Command & { block?: BlockModel };

    props.onStatementChanged(block.length ? { ...props.statement, block } : withoutBlock);
  };

  const removeButtonStyle = {
    margin: "1px",
    backgroundColor: `${(statementFromLanguage?.backgroundColor ?? defaultStatementLanguage.backgroundColor)}44`,
    borderColor: color,
    color
  };

  const paramField = (index: number) =>
    <Expression
      language={props.language} expressionValue={statementParams[index]}
      blockType={props.statement.name}
      kind="value"
      severity={paramSeverity(index)}
      problemText={paramProblemText(index)}
      onExpressionValueChanged={(value: string) => editStatementParam(value, index)}
      color={color}
      backgroundColor={backgroundColor}/>;

  const structureDefs = params && params.type === "structure" && Array.isArray(params.defs) ?
    params.defs as { name: string, type: unknown }[] : [];

  return (
    <StatementComponent
      title={label}
      icon={correctPosition ? (statementFromLanguage?.icon ?? defaultStatementLanguage.icon ?? "") : props.language.err.icon}
      color={correctPosition ? color : props.language.err.color}
      backgroundColor={backgroundColor}
      error={correctPosition ? "" : ownViolations.map(violation => violation.message).join("\n")}
      problems={toProblems(label, ownViolations)}
      path={path}
      isOpen={props.isOpen}
      onUp={up}
      onDown={down}
      onRemove={removeStatement}
      onOpen={props?.onOpen}
      header={
        <span>({
          statementParams.map((parameter, index) => <span
            key={index}>{(index ? ", " : "") + parameter}</span>)
        })</span>
      }
      body={
        <>
          {params && params?.type === "array" ?
            <>
              {
                statementParams.map((_parameter, index) =>
                  <div key={index} className={`input-group ${paramClass(index)}`} data-path={paramPath(index)}>
                    {paramField(index)}
                    <Button
                      className="accordion-button" icon="pi pi-times" onClick={() => removeParam(index)}
                      style={removeButtonStyle}
                    />
                  </div>)
              }

              <div className="input-group">
                <Button  className="accordion-button" icon="pi pi-plus" onClick={add}
                        style={{
                          backgroundColor: (statementFromLanguage?.backgroundColor ?? defaultStatementLanguage.backgroundColor),
                          borderColor: color,
                          color
                        }}
                />
              </div>
            </> :
            // A structure, or no parameters at all (every parameter is extra).
            !params || params?.type === "structure" ?
              <>
                {
                  structureDefs.map((fieldDef, index) =>
                    <div key={fieldDef.name} className={`input-group ${paramClass(index)}`} data-path={paramPath(index)}>
                      <label className="param-label">
                        <span>{fieldDef.name}</span>
                        {typeLabel(fieldDef.type) ? <span className="param-type">· {typeLabel(fieldDef.type)}</span> : <></>}
                      </label>
                      {paramField(index)}
                    </div>)
                }
                {
                  // Parameters beyond the structure's fields: shown, marked and
                  // removable, so nothing in the program is hidden.
                  statementParams.map((_parameter, index) => index < structureDefs.length ? null :
                    <div key={`extra-${index}`} className={`input-group extra-param ${paramClass(index)}`} data-path={paramPath(index)}>
                      <span className="param-extra">extra</span>
                      {paramField(index)}
                      <Button
                        className="accordion-button" icon="pi pi-times" onClick={() => removeParam(index)}
                        style={removeButtonStyle}
                      />
                    </div>)
                }
              </> :
              <></>}
          {hasContainedStatements ?
            <div className="contained-statements" data-path={`${path}.block`}>
              <div className="contained-statements-title">Contained statements (not allowed here)</div>
              <Block block={containedStatements as BlockModel} language={props.language} parent={props.statement as any}
                     level={props.level + 1} path={`${path}.block`} violations={props.violations}
                     hideAdd={true} onUpdate={containedBlockUpdate} />
            </div> : <></>}
        </>
      }
    />
  );
};

export { CmdStatement, defaultStatementLanguage };
