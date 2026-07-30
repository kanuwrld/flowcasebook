#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { buildCasebook } from "./build.js";
import { InputError } from "./errors.js";
import { parseN8nWorkflow } from "./n8n.js";
import { parseRedactionPolicy } from "./policy.js";
import { sanitizeJson } from "./redact.js";
import type { RedactionPolicy } from "./types.js";

const VERSION = "0.2.0";
const VALUE_OPTIONS = new Set(["--format", "--out", "--policy", "--title"]);

export interface CliIo {
  cwd: string;
  stderr: (message: string) => void;
  stdout: (message: string) => void;
}

const DEFAULT_IO: CliIo = {
  cwd: process.cwd(),
  stderr: (message) => console.error(message),
  stdout: (message) => console.log(message),
};

function help(): string {
  return `Flowcasebook ${VERSION}

Usage:
  flowcasebook build <workflow.json> --out <directory> [--title <title>] [--policy <policy.json>]
  flowcasebook check <workflow.json> [--format text|json] [--policy <policy.json>]

Commands:
  build  Create sanitized JSON, Mermaid, Markdown, and privacy report
  check  Report findings without printing raw sensitive values

Exit codes:
  0  Success / no findings
  1  Privacy findings detected by check
  2  Invalid input or usage error`;
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) {
    return undefined;
  }
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new InputError(`${name} requires a value.`);
  }
  return value;
}

function inputArgument(args: string[]): string | undefined {
  for (let index = 1; index < args.length; index += 1) {
    const argument = args[index];
    if (!argument) {
      continue;
    }
    if (VALUE_OPTIONS.has(argument)) {
      index += 1;
      continue;
    }
    if (!argument.startsWith("--")) {
      return argument;
    }
  }
  return undefined;
}

function safeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return "Unknown error.";
}

async function loadPolicy(args: string[], io: CliIo): Promise<RedactionPolicy | undefined> {
  const policyPath = option(args, "--policy");
  if (!policyPath) {
    return undefined;
  }
  try {
    return parseRedactionPolicy(await readFile(resolve(io.cwd, policyPath), "utf8"));
  } catch (error) {
    if (error instanceof InputError) {
      throw error;
    }
    throw new InputError("Could not read policy file.");
  }
}

async function checkCommand(args: string[], io: CliIo): Promise<number> {
  const input = inputArgument(args);
  if (!input) {
    throw new InputError("check requires a workflow JSON path.");
  }
  const format = option(args, "--format") ?? "text";
  if (format !== "text" && format !== "json") {
    throw new InputError("--format must be text or json.");
  }

  const inputPath = resolve(io.cwd, input);
  const rawText = await readFile(inputPath, "utf8");
  const workflow = parseN8nWorkflow(rawText, basename(inputPath));
  const policy = await loadPolicy(args, io);
  const { report } = sanitizeJson(workflow.raw, basename(inputPath), policy);

  if (format === "json") {
    io.stdout(JSON.stringify(report, null, 2));
  } else {
    io.stdout(`Findings: ${report.summary.total}`);
    for (const finding of report.findings) {
      io.stdout(
        `${finding.severity.toUpperCase()} ${finding.category} ${finding.path} -> ${finding.replacement}`,
      );
    }
  }

  return report.summary.total > 0 ? 1 : 0;
}

async function buildCommand(args: string[], io: CliIo): Promise<number> {
  const input = inputArgument(args);
  const output = option(args, "--out");
  if (!input || !output) {
    throw new InputError("build requires <workflow.json> and --out <directory>.");
  }

  const result = await buildCasebook({
    inputPath: resolve(io.cwd, input),
    outputDirectory: resolve(io.cwd, output),
    policy: await loadPolicy(args, io),
    title: option(args, "--title"),
  });

  io.stdout(`Created case study in ${result.outputDirectory}`);
  io.stdout(`Automated redactions: ${result.report.summary.total}`);
  return 0;
}

export async function runCli(args: string[], io: CliIo = DEFAULT_IO): Promise<number> {
  try {
    if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
      io.stdout(help());
      return 0;
    }
    if (args.includes("--version") || args.includes("-v")) {
      io.stdout(VERSION);
      return 0;
    }

    const command = args[0];
    if (command === "check") {
      return await checkCommand(args, io);
    }
    if (command === "build") {
      return await buildCommand(args, io);
    }
    throw new InputError(`Unknown command: ${command ?? ""}`);
  } catch (error) {
    io.stderr(`Error: ${safeError(error)}`);
    return 2;
  }
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  process.exitCode = await runCli(process.argv.slice(2));
}
