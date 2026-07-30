import assert from "node:assert/strict";
import test from "node:test";
import { parseRedactionPolicy, sanitizeJson } from "../src/index.js";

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

test("redacts an exact path from a local policy", () => {
  const policy = parseRedactionPolicy(
    JSON.stringify({
      schemaVersion: 1,
      rules: [
        {
          category: "identifier",
          paths: ["$.nodes[0].parameters.clientName"],
        },
      ],
    }),
  );

  const result = sanitizeJson(
    {
      name: "Demo",
      nodes: [
        {
          parameters: {
            clientName: "Fictional Northstar GmbH",
            publicLabel: "Lead routing",
          },
        },
      ],
    },
    "fixture.json",
    policy,
  );
  const serialized = JSON.stringify(result);

  assert.doesNotMatch(serialized, /Fictional Northstar GmbH/);
  assert.match(serialized, /REDACTED_IDENTIFIER_1/);
  assert.match(serialized, /Lead routing/);
});

test("redacts every scalar below an exact container path", () => {
  const policy = parseRedactionPolicy(
    JSON.stringify({
      schemaVersion: 1,
      rules: [
        {
          category: "identifier",
          paths: ["$.internalContext"],
        },
      ],
    }),
  );

  const result = sanitizeJson(
    {
      internalContext: {
        client: "Fictional Northstar GmbH",
        projects: ["Project Northstar"],
      },
      publicLabel: "Lead routing",
    },
    "fixture.json",
    policy,
  );
  const serialized = JSON.stringify(result);

  assert.doesNotMatch(serialized, /Northstar/);
  assert.match(serialized, /Lead routing/);
  assert.equal(result.report.summary.byCategory.identifier, 2);
});

test("redacts key names matched by case-insensitive wildcards", () => {
  const policy = parseRedactionPolicy(
    JSON.stringify({
      schemaVersion: 1,
      rules: [
        {
          category: "identifier",
          keyPatterns: ["client*"],
        },
      ],
    }),
  );

  const result = sanitizeJson(
    {
      clientName: "Fictional Northstar GmbH",
      CLIENT_CODE: "northstar-42",
      publicLabel: "Lead routing",
    },
    "fixture.json",
    policy,
  );
  const serialized = JSON.stringify(result);

  assert.doesNotMatch(serialized, /Fictional Northstar GmbH|northstar-42/);
  assert.match(serialized, /Lead routing/);
  assert.equal(result.report.summary.byCategory.identifier, 2);
});

test("redacts overlapping literal value patterns longest-first", () => {
  const policy = parseRedactionPolicy(
    JSON.stringify({
      schemaVersion: 1,
      rules: [
        {
          category: "identifier",
          valuePatterns: ["Northstar", "Northstar GmbH"],
        },
      ],
    }),
  );

  const result = sanitizeJson(
    {
      note: "Route Fictional leads to Northstar GmbH, then notify Northstar.",
    },
    "fixture.json",
    policy,
  );
  const serialized = JSON.stringify(result);

  assert.doesNotMatch(serialized, /Northstar|GmbH/);
  assert.equal(result.report.summary.byCategory.identifier, 2);
  assert.ok(result.report.findings.every((finding) => !("original" in finding)));
});

test("does not match policy literals inside generated replacements", () => {
  const policy = parseRedactionPolicy(
    JSON.stringify({
      schemaVersion: 1,
      rules: [
        {
          category: "identifier",
          valuePatterns: ["Northstar", "REDACTED"],
        },
      ],
    }),
  );

  const result = sanitizeJson({ note: "Northstar" }, "fixture.json", policy);

  assert.deepEqual(result.value, { note: "[REDACTED_IDENTIFIER_1]" });
  assert.equal(result.report.summary.total, 1);
});

test("rejects invalid policy rules without echoing their contents", () => {
  assert.throws(
    () =>
      parseRedactionPolicy(
        JSON.stringify({
          schemaVersion: 1,
          rules: [
            {
              category: "identifier",
              paths: ["Fictional Northstar GmbH"],
            },
          ],
        }),
      ),
    (error: Error) => {
      assert.match(error.message, /Policy rule 1/);
      assert.doesNotMatch(error.message, /Northstar/);
      return true;
    },
  );
});

test("accepts an empty versioned policy", () => {
  const policy = parseRedactionPolicy('{"schemaVersion":1,"rules":[]}');
  const result = sanitizeJson({ note: "Public workflow note" }, "fixture.json", policy);

  assert.equal(result.report.summary.total, 0);
  assert.deepEqual(result.value, { note: "Public workflow note" });
});

test("rejects remote imports without echoing their location", () => {
  assert.throws(
    () =>
      parseRedactionPolicy(
        JSON.stringify({
          schemaVersion: 1,
          rules: [],
          imports: ["https://private.example.invalid/policy.json"],
        }),
      ),
    (error: Error) => {
      assert.match(error.message, /unsupported fields/);
      assert.doesNotMatch(error.message, /private\.example/);
      return true;
    },
  );
});
