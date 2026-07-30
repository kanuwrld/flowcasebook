import assert from "node:assert/strict";
import test from "node:test";
import { renderCaseStudy, renderMermaid } from "../src/index.js";
import type { PrivacyReport, WorkflowGraph } from "../src/types.js";

const graph: WorkflowGraph = {
  name: "Demo",
  nodes: [
    { id: "1", name: "Webhook", type: "n8n-nodes-base.webhook", integration: "Webhook" },
    { id: "2", name: "AI Agent", type: "@n8n/nodes.openAi", integration: "Open Ai" },
  ],
  edges: [{ from: "Webhook", to: "AI Agent", channel: "main" }],
};

const report: PrivacyReport = {
  schemaVersion: 1,
  source: "demo.json",
  summary: {
    total: 1,
    byCategory: { contact: 1, credential: 0, identifier: 0, secret: 0, url: 0 },
  },
  findings: [
    {
      code: "redacted-contact",
      category: "contact",
      severity: "medium",
      path: "$.nodes[0].parameters.email",
      replacement: "[REDACTED_CONTACT_1]",
    },
  ],
};

test("renders workflow nodes and edges as Mermaid", () => {
  const diagram = renderMermaid(graph);
  assert.match(diagram, /N1.*Webhook/);
  assert.match(diagram, /N1 --> N2/);
});

test("renders facts and leaves outcomes for human evidence", () => {
  const markdown = renderCaseStudy(graph, report, "Lead qualification");
  assert.match(markdown, /Nodes: 2/);
  assert.match(markdown, /Connections: 1/);
  assert.match(markdown, /human evidence required/i);
  assert.match(markdown, /Do not estimate/);
  assert.doesNotMatch(markdown, /saved \d+ hours/i);
});
