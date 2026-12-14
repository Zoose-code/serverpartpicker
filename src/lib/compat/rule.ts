import type { BuildContext } from "./context";
import type { CheckResult, Note, RuleGroup, Severity } from "./types";

export interface RuleSink {
  pass(title: string, message: string, itemIds: string[], details?: string[]): void;
  warn(title: string, message: string, itemIds: string[], details?: string[]): void;
  fail(title: string, message: string, itemIds: string[], details?: string[]): void;
  note(title: string, message: string, itemIds: string[]): void;
}

export interface Rule {
  id: string;
  group: RuleGroup;
  title: string;
  /** Plain-language description shown in the documentation page. */
  description: string;
  run(ctx: BuildContext, out: RuleSink): void;
}

export function defineRule(rule: Rule): Rule {
  return rule;
}

export function createSink(rule: Rule, results: CheckResult[], notes: Note[]): RuleSink {
  const push = (severity: Severity) => (title: string, message: string, itemIds: string[], details?: string[]) => {
    results.push({ ruleId: rule.id, group: rule.group, severity, title, message, itemIds, ...(details?.length ? { details } : {}) });
  };
  return {
    pass: push("pass"),
    warn: push("warn"),
    fail: push("fail"),
    note: (title, message, itemIds) => notes.push({ ruleId: rule.id, title, message, itemIds }),
  };
}
