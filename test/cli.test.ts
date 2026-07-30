import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { runCli } from "../src/cli.js";

test("check returns one for findings without printing raw values", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flowcasebook-cli-"));
  const input = join(directory, "workflow.json");
  const sensitive = "owner@example.invalid";
  await writeFile(
    input,
    JSON.stringify({
      name: "Demo",
      nodes: [
        {
          id: "node-1",
          name: "Webhook",
          type: "n8n-nodes-base.webhook",
          parameters: { email: sensitive },
        },
      ],
      connections: {},
    }),
  );

  const stdout: string[] = [];
  const stderr: string[] = [];
  try {
    const code = await runCli(["check", input], {
      cwd: directory,
      stdout: (message) => stdout.push(message),
      stderr: (message) => stderr.push(message),
    });

    assert.equal(code, 1);
    assert.equal(stderr.length, 0);
    assert.doesNotMatch(stdout.join("\n"), /owner@example\.invalid/);
    assert.match(stdout.join("\n"), /REDACTED_CONTACT/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("invalid input returns two", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flowcasebook-invalid-"));
  const input = join(directory, "broken.json");
  await writeFile(input, "not json");

  const stderr: string[] = [];
  try {
    const code = await runCli(["check", input], {
      cwd: directory,
      stdout: () => undefined,
      stderr: (message) => stderr.push(message),
    });
    assert.equal(code, 2);
    assert.match(stderr.join("\n"), /valid JSON/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("check loads a local redaction policy", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flowcasebook-policy-"));
  const input = join(directory, "workflow.json");
  const policy = join(directory, "policy.json");
  const sensitive = "Fictional Northstar GmbH";
  await writeFile(
    input,
    JSON.stringify({
      name: "Demo",
      nodes: [
        {
          id: "node-1",
          name: "Transform",
          type: "n8n-nodes-base.set",
          parameters: { clientName: sensitive },
        },
      ],
      connections: {},
    }),
  );
  await writeFile(
    policy,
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

  const stdout: string[] = [];
  const stderr: string[] = [];
  try {
    const code = await runCli(["check", input, "--policy", policy, "--format", "json"], {
      cwd: directory,
      stdout: (message) => stdout.push(message),
      stderr: (message) => stderr.push(message),
    });

    assert.equal(code, 1);
    assert.equal(stderr.length, 0);
    assert.doesNotMatch(stdout.join("\n"), /Northstar/);
    assert.match(stdout.join("\n"), /\$\.nodes\[0\]\.parameters\.clientName/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("build applies a local redaction policy to generated artifacts", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flowcasebook-policy-build-"));
  const input = join(directory, "workflow.json");
  const policy = join(directory, "policy.json");
  const output = join(directory, "case-study");
  const sensitive = "Fictional Northstar GmbH";
  await writeFile(
    input,
    JSON.stringify({
      name: "Demo",
      nodes: [
        {
          id: "node-1",
          name: "Transform",
          type: "n8n-nodes-base.set",
          parameters: { clientName: sensitive },
        },
      ],
      connections: {},
    }),
  );
  await writeFile(
    policy,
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

  const stderr: string[] = [];
  try {
    const code = await runCli(["build", input, "--out", output, "--policy", policy], {
      cwd: directory,
      stdout: () => undefined,
      stderr: (message) => stderr.push(message),
    });
    const artifacts = await Promise.all(
      ["CASE_STUDY.md", "privacy-report.json", "workflow.mmd", "workflow.sanitized.json"].map(
        (file) => readFile(join(output, file), "utf8"),
      ),
    );

    assert.equal(code, 0);
    assert.equal(stderr.length, 0);
    assert.ok(artifacts.every((artifact) => !artifact.includes(sensitive)));
    assert.match(artifacts.join("\n"), /REDACTED_IDENTIFIER/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("invalid policy returns two without echoing private contents", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flowcasebook-policy-invalid-"));
  const input = join(directory, "workflow.json");
  const policy = join(directory, "policy.json");
  await writeFile(
    input,
    JSON.stringify({
      name: "Demo",
      nodes: [
        {
          id: "node-1",
          name: "Transform",
          type: "n8n-nodes-base.set",
          parameters: {},
        },
      ],
      connections: {},
    }),
  );
  await writeFile(
    policy,
    JSON.stringify({
      schemaVersion: 1,
      rules: [
        {
          category: "identifier",
          paths: ["Fictional Northstar GmbH"],
        },
      ],
    }),
  );

  const stderr: string[] = [];
  try {
    const code = await runCli(["check", input, "--policy", policy], {
      cwd: directory,
      stdout: () => undefined,
      stderr: (message) => stderr.push(message),
    });

    assert.equal(code, 2);
    assert.match(stderr.join("\n"), /invalid paths/);
    assert.doesNotMatch(stderr.join("\n"), /Northstar/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
