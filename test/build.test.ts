import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildCasebook } from "../src/index.js";

test("build creates publishable artifacts without raw sensitive values", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flowcasebook-build-"));
  const inputPath = join(directory, "workflow.json");
  const outputDirectory = join(directory, "case-study");
  const rawEmail = "owner@example.invalid";

  await writeFile(
    inputPath,
    JSON.stringify({
      id: "workflow-1",
      name: "Lead routing",
      nodes: [
        {
          id: "node-1",
          name: "Webhook",
          type: "n8n-nodes-base.webhook",
          parameters: { email: rawEmail },
        },
      ],
      connections: {},
    }),
  );

  try {
    const result = await buildCasebook({ inputPath, outputDirectory });
    const artifacts = await Promise.all(
      Object.values(result.files).map((path) => readFile(path, "utf8")),
    );

    assert.equal(artifacts.length, 4);
    assert.ok(artifacts.every((artifact) => !artifact.includes(rawEmail)));
    assert.match(artifacts.join("\n"), /REDACTED_CONTACT/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
