import type {
  FindingCategory,
  FindingSeverity,
  JsonObject,
  JsonValue,
  PrivacyFinding,
  PrivacyReport,
  SanitizeResult,
} from "./types.js";

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?<!\w)\+?\d(?:[\s().-]*\d){7,14}(?!\w)/g;
const CREDENTIAL_URL_PATTERN = /\b[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^@\s/]+@[^\s"'<>]+/gi;
const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}\b/gi;
const PROVIDER_SECRET_PATTERNS = [
  /\bgh[pousr]_[A-Za-z0-9_]{30,}\b/g,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
];

const EMPTY_COUNTS: Record<FindingCategory, number> = {
  contact: 0,
  credential: 0,
  identifier: 0,
  secret: 0,
  url: 0,
};

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function categoryForKey(key: string, credentialContext: boolean): FindingCategory | undefined {
  if (credentialContext) {
    return "credential";
  }

  const normalized = normalizeKey(key);
  if (normalized === "id" || normalized.endsWith("webhookid")) {
    return "identifier";
  }
  if (normalized.includes("email") || normalized.includes("phone")) {
    return "contact";
  }
  if (
    /(password|passwd|secret|token|apikey|authorization|privatekey|clientsecret|accesskey)/.test(
      normalized,
    )
  ) {
    return "secret";
  }
  if (/(url|uri|endpoint)$/.test(normalized)) {
    return "url";
  }
  return undefined;
}

function severityFor(category: FindingCategory): FindingSeverity {
  if (category === "credential" || category === "secret") {
    return "high";
  }
  if (category === "identifier") {
    return "low";
  }
  return "medium";
}

function codeFor(category: FindingCategory): string {
  return `redacted-${category}`;
}

class ReplacementRegistry {
  private readonly values = new Map<string, string>();
  private readonly counts: Record<FindingCategory, number> = { ...EMPTY_COUNTS };

  get(category: FindingCategory, raw: string): string {
    const key = `${category}\u0000${raw}`;
    const existing = this.values.get(key);
    if (existing) {
      return existing;
    }

    this.counts[category] += 1;
    const replacement = `[REDACTED_${category.toUpperCase()}_${this.counts[category]}]`;
    this.values.set(key, replacement);
    return replacement;
  }
}

interface RedactionContext {
  credential: boolean;
  findings: PrivacyFinding[];
  registry: ReplacementRegistry;
}

function recordFinding(
  context: RedactionContext,
  category: FindingCategory,
  path: string,
  replacement: string,
): void {
  context.findings.push({
    code: codeFor(category),
    category,
    severity: severityFor(category),
    path,
    replacement,
  });
}

function replaceMatches(
  value: string,
  pattern: RegExp,
  category: FindingCategory,
  path: string,
  context: RedactionContext,
): string {
  return value.replace(pattern, (match) => {
    const replacement = context.registry.get(category, match);
    recordFinding(context, category, path, replacement);
    return replacement;
  });
}

function redactString(value: string, path: string, key: string, context: RedactionContext): string {
  const keyCategory = categoryForKey(key, context.credential);
  if (keyCategory) {
    const replacement = context.registry.get(keyCategory, value);
    recordFinding(context, keyCategory, path, replacement);
    return replacement;
  }

  let redacted = value;
  redacted = replaceMatches(redacted, CREDENTIAL_URL_PATTERN, "secret", path, context);
  redacted = replaceMatches(redacted, BEARER_PATTERN, "secret", path, context);
  for (const pattern of PROVIDER_SECRET_PATTERNS) {
    redacted = replaceMatches(redacted, pattern, "secret", path, context);
  }
  redacted = replaceMatches(redacted, EMAIL_PATTERN, "contact", path, context);
  redacted = replaceMatches(redacted, PHONE_PATTERN, "contact", path, context);
  return redacted;
}

function visit(value: JsonValue, path: string, key: string, context: RedactionContext): JsonValue {
  if (Array.isArray(value)) {
    return value.map((item, index) => visit(item, `${path}[${index}]`, key, context));
  }

  if (typeof value === "object" && value !== null) {
    const output: JsonObject = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      output[childKey] = visit(childValue, `${path}.${childKey}`, childKey, {
        ...context,
        credential: context.credential || normalizeKey(childKey) === "credentials",
      });
    }
    return output;
  }

  if (typeof value === "string") {
    return redactString(value, path, key, context);
  }

  const category = categoryForKey(key, context.credential);
  if (category && value !== null) {
    const replacement = context.registry.get(category, String(value));
    recordFinding(context, category, path, replacement);
    return replacement;
  }

  return value;
}

export function sanitizeJson(value: JsonValue, source = "workflow.json"): SanitizeResult {
  const findings: PrivacyFinding[] = [];
  const context: RedactionContext = {
    credential: false,
    findings,
    registry: new ReplacementRegistry(),
  };
  const sanitized = visit(value, "$", "", context);
  const byCategory: Record<FindingCategory, number> = { ...EMPTY_COUNTS };
  for (const finding of findings) {
    byCategory[finding.category] += 1;
  }

  const report: PrivacyReport = {
    schemaVersion: 1,
    source,
    summary: {
      total: findings.length,
      byCategory,
    },
    findings,
  };

  return { value: sanitized, report };
}
