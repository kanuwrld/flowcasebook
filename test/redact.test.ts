import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeJson } from "../src/index.js";

const sensitiveWorkflow = {
  id: "internal-workflow-42",
  name: "Lead intake",
  nodes: [
    {
      id: "node-1",
      name: "Contact owner@example.invalid",
      type: "n8n-nodes-base.httpRequest",
      parameters: {
        apiKey: "not-a-live-api-key",
        endpoint: "https://user:pass@crm.example.invalid/leads",
        message: "Call +49 30 12345678 or email owner@example.invalid",
        note: "Keep this ordinary text",
      },
      credentials: {
        httpHeaderAuth: {
          id: "credential-123",
          name: "Client production credential",
        },
      },
    },
  ],
  connections: {},
};

test("redacts sensitive values without recording originals", () => {
  const result = sanitizeJson(sensitiveWorkflow, "fixture.json");
  const serialized = JSON.stringify(result);

  assert.doesNotMatch(serialized, /owner@example\.invalid/);
  assert.doesNotMatch(serialized, /not-a-live-api-key/);
  assert.doesNotMatch(serialized, /user:pass/);
  assert.doesNotMatch(serialized, /Client production credential/);
  assert.match(serialized, /Keep this ordinary text/);
  assert.ok(result.report.summary.total >= 7);
  assert.ok(result.report.findings.every((finding) => !("original" in finding)));
});

test("uses deterministic replacements for repeated values", () => {
  const first = sanitizeJson(sensitiveWorkflow, "fixture.json");
  const second = sanitizeJson(sensitiveWorkflow, "fixture.json");
  assert.deepEqual(first, second);
});
