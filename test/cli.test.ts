import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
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
