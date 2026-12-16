import { Language } from "../model/meta-language.model";
import { ConditionProblem, ValidationViolation, checkCondition, validateProgram } from "./validation/ProgramValidator";
import type { Language as ValidatorLanguage } from "./validation/Language";

/** Violations from validateProgram(), by their path in the program (`block[0].condition`, ...). */
type ViolationMap = Map<string, ValidationViolation[]>;

type Severity = "error" | "incomplete" | undefined;

/** A violation as a statement shows it: one line under its header. */
type Problem = {
  text: string;
  incomplete?: boolean;
  rule?: string;
};

const emptyViolations: ViolationMap = new Map();

// The editor's meta-language is a subset of the validator's (copied from
// iotix-node) Language type, so the editor's language is passed as is.
const toValidatorLanguage = (language: Language) => language as unknown as ValidatorLanguage;

const validateEditorProgram = (program: unknown, language: Language): ValidationViolation[] =>
  validateProgram(program, toValidatorLanguage(language));

const checkEditorCondition = (condition: string, language: Language): ConditionProblem[] =>
  checkCondition(condition, toValidatorLanguage(language));

const indexViolations = (violations: ValidationViolation[]): ViolationMap => {
  const map: ViolationMap = new Map();

  violations.forEach(violation => {
    map.set(violation.path, [...(map.get(violation.path) ?? []), violation]);
  });

  return map;
};

const violationsAt = (map: ViolationMap | undefined, path: string): ValidationViolation[] =>
  map?.get(path) ?? [];

/**
 * The violations a statement shows on its block: those at its own path and
 * at its condition and parameters (not those of its nested block).
 */
const statementViolations = (map: ViolationMap | undefined, path: string): ValidationViolation[] => {
  if (!map) {
    return [];
  }

  const result: ValidationViolation[] = [];

  map.forEach((violations, violationPath) => {
    if (violationPath === path || violationPath === `${path}.condition` || violationPath.startsWith(`${path}.params[`)) {
      result.push(...violations);
    }
  });

  return result;
};

/** "error" if any violation is not just unfinished, "incomplete" if all are, undefined for none. */
const severityOf = (violations: { incomplete?: boolean }[]): Severity => {
  if (violations.length === 0) {
    return undefined;
  }

  return violations.some(violation => !violation.incomplete) ? "error" : "incomplete";
};

const severityClass = (prefix: string, severity: Severity) => severity ? `${prefix}-${severity}` : "";

/** The validator's message, prefixed with the statement's label for readability. */
const toProblems = (label: string, violations: ValidationViolation[]): Problem[] =>
  violations.map(violation => ({
    text: `${label}: ${violation.message}`,
    incomplete: violation.incomplete,
    rule: violation.rule
  }));

export {
  emptyViolations,
  validateEditorProgram,
  checkEditorCondition,
  indexViolations,
  violationsAt,
  statementViolations,
  severityOf,
  severityClass,
  toProblems
};
export type { ViolationMap, Severity, Problem };
