import { InputError } from "./errors.js";
import type { FindingCategory, RedactionPolicy, RedactionPolicyRule } from "./types.js";

const CATEGORIES: FindingCategory[] = ["contact", "credential", "identifier", "secret", "url"];
const RULE_FIELDS = new Set(["category", "paths", "keyPatterns", "valuePatterns"]);
const POLICY_FIELDS = new Set(["schemaVersion", "rules"]);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown, ruleIndex: number, field: string): string[] {
  if (value === undefined) {
    return [];
  }
  if (
    !Array.isArray(value) ||
    value.some((item) => typeof item !== "string" || item.length === 0)
  ) {
    throw new InputError(`Policy rule ${ruleIndex + 1} has invalid ${field}.`);
  }
  return value;
}

function parseRule(value: unknown, index: number): RedactionPolicyRule {
  if (!isObject(value)) {
    throw new InputError(`Policy rule ${index + 1} must be an object.`);
  }
  if (Object.keys(value).some((field) => !RULE_FIELDS.has(field))) {
    throw new InputError(`Policy rule ${index + 1} contains unsupported fields.`);
  }

  if (!CATEGORIES.includes(value.category as FindingCategory)) {
    throw new InputError(`Policy rule ${index + 1} has invalid category.`);
  }

  const paths = stringArray(value.paths, index, "paths");
  const keyPatterns = stringArray(value.keyPatterns, index, "keyPatterns");
  const valuePatterns = stringArray(value.valuePatterns, index, "valuePatterns");
  if (paths.some((path) => !path.startsWith("$"))) {
    throw new InputError(`Policy rule ${index + 1} has invalid paths.`);
  }
  if (paths.length + keyPatterns.length + valuePatterns.length === 0) {
    throw new InputError(`Policy rule ${index + 1} needs at least one matcher.`);
  }

  return {
    category: value.category as FindingCategory,
    paths,
    keyPatterns,
    valuePatterns,
  };
}

export function parseRedactionPolicy(rawText: string): RedactionPolicy {
  let raw: unknown;
  try {
    raw = JSON.parse(rawText);
  } catch {
    throw new InputError("Policy file must contain valid JSON.");
  }

  if (!isObject(raw) || raw.schemaVersion !== 1 || !Array.isArray(raw.rules)) {
    throw new InputError("Policy file must use schemaVersion 1 and contain a rules array.");
  }
  if (Object.keys(raw).some((field) => !POLICY_FIELDS.has(field))) {
    throw new InputError("Policy file contains unsupported fields.");
  }

  return {
    schemaVersion: 1,
    rules: raw.rules.map(parseRule),
  };
}
