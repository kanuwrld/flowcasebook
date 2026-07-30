export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

export interface JsonObject {
  [key: string]: JsonValue;
}

export interface N8nNode {
  id: string;
  name: string;
  type: string;
  parameters: JsonObject;
}

export interface N8nWorkflow {
  name: string;
  nodes: N8nNode[];
  connections: JsonObject;
  raw: JsonObject;
}

export interface GraphNode {
  id: string;
  name: string;
  type: string;
  integration: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  channel: string;
}

export interface WorkflowGraph {
  name: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type FindingCategory = "contact" | "credential" | "identifier" | "secret" | "url";

export type FindingSeverity = "high" | "low" | "medium";

export interface RedactionPolicyRule {
  category: FindingCategory;
  paths: string[];
  keyPatterns: string[];
  valuePatterns: string[];
}

export interface RedactionPolicy {
  schemaVersion: 1;
  rules: RedactionPolicyRule[];
}

export interface PrivacyFinding {
  code: string;
  category: FindingCategory;
  severity: FindingSeverity;
  path: string;
  replacement: string;
}

export interface PrivacyReport {
  schemaVersion: 1;
  source: string;
  summary: {
    total: number;
    byCategory: Record<FindingCategory, number>;
  };
  findings: PrivacyFinding[];
}

export interface SanitizeResult {
  value: JsonValue;
  report: PrivacyReport;
}

export interface BuildResult {
  outputDirectory: string;
  files: {
    caseStudy: string;
    diagram: string;
    privacyReport: string;
    sanitizedWorkflow: string;
  };
  report: PrivacyReport;
}
