import { Language, Statement } from "../model/meta-language.model";
import { Statement as StatementComponent } from "./Statement";
import {
  AbstractStatement as AbstractStatementModel,
  Block as BlockModel,
  CompoundStatement as CompoundStatementModel
} from "../model/language.model";
import "./CompoundStatement.css";
import { Expression } from "./Expression";
import { Block } from "./Block";
import { ViolationMap, severityOf, statementViolations, toProblems, violationsAt } from "../util/violations";

const defaultStatementLanguage: Statement = {
  name: "if",
  component: "compound",
  label: "if",
  icon: "pi-question-circle",
  color: "white",
  backgroundColor: "#F08080",
  extensions: {
    enableCondition: true
  }
};

const CompoundStatement = (props: {
  statement: CompoundStatementModel,
  language: Language,
  blockLength: number,
  position: number,
  parent: AbstractStatementModel,
  level: number,
  isOpen?: boolean;
  onUp: CallableFunction,
  onDown: CallableFunction,
  onRemove: CallableFunction,
  onStatementChanged: CallableFunction,
  onOpen?: CallableFunction,
  /** The statement's path in the program, e.g. `block[0].block[1]`. */
  path?: string,
  violations?: ViolationMap
}) => {
  const statementFromLanguage = props.language.statements[props.statement.name];
  const path = props.path ?? `block[${props.position}]`;
  const label = statementFromLanguage?.label ?? props.statement.name;
  const ownViolations = statementViolations(props.violations, path);
  const conditionViolations = violationsAt(props.violations, `${path}.condition`);
  const conditionSeverity = severityOf(conditionViolations);
  const correctPosition = severityOf(ownViolations) !== "error";
  const updating = false;
  const backgroundColor = (correctPosition) ?
    (updating ? "#00AA00" : (statementFromLanguage?.backgroundColor ?? defaultStatementLanguage.backgroundColor ?? "")) :
    props.language.err.backgroundColor;

  function expressionValueChanged(condition: string) {
    props.onStatementChanged({
      ...props.statement,
      condition
    });
  }

  const up = () => props.onUp();

  const down = () => props.onDown();

  const remove = () => props.onRemove();

  const blockUpdate = (block: BlockModel) => {
    props.onStatementChanged({
      ...props.statement,
      block
    });
  };

  return (
    <StatementComponent
      title={label}
      icon={correctPosition ? (statementFromLanguage?.icon ?? defaultStatementLanguage.icon ?? "") : props.language.err.icon}
      color={correctPosition ? (statementFromLanguage?.color ?? defaultStatementLanguage.color ?? "") : props.language.err.color}
      backgroundColor={backgroundColor}
      error={correctPosition ? "" : ownViolations.map(violation => violation.message).join("\n")}
      problems={toProblems(label, ownViolations)}
      path={path}
      isOpen={props.isOpen}
      onUp={up}
      onDown={down}
      onRemove={remove}
      onOpen={props?.onOpen}
      header={
        statementFromLanguage?.extensions?.enableCondition ?
          <div className={`condition ${conditionSeverity ? `field-${conditionSeverity}` : ""}`} data-path={`${path}.condition`}>
            <Expression language={props.language} expressionValue={props.statement.condition} blockType={props.statement.name}
                        severity={conditionSeverity}
                        problemText={conditionViolations.map(violation => violation.message).join("\n")}
                        onExpressionValueChanged={expressionValueChanged} color={(statementFromLanguage?.color ?? defaultStatementLanguage.color ?? "")}
                        backgroundColor={backgroundColor} />
          </div> :
          <></>
      }
      body={
        <Block block={Array.isArray(props.statement.block) ? props.statement.block : []} language={props.language}
               parent={props.statement as any} parentLabel={label}
               level={props.level + 1} path={`${path}.block`} violations={props.violations} onUpdate={blockUpdate} />
      }
    />
  );
};

export { CompoundStatement, defaultStatementLanguage };
