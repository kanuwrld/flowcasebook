import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { parseN8nWorkflow, toWorkflowGraph } from "./n8n.js";
import { sanitizeJson } from "./redact.js";
import { renderCaseStudy, renderMermaid } from "./render.js";
import type { BuildResult, RedactionPolicy } from "./types.js";

export interface BuildOptions {
  inputPath: string;
  outputDirectory: string;
  policy?: RedactionPolicy;
  title?: string;
}

export async function buildCasebook(options: BuildOptions): Promise<BuildResult> {
  const inputPath = resolve(options.inputPath);
  const outputDirectory = resolve(options.outputDirectory);
  const source = basename(inputPath);
  const rawText = await readFile(inputPath, "utf8");
  const workflow = parseN8nWorkflow(rawText, source);
  const sanitized = sanitizeJson(workflow.raw, source, options.policy);
  const sanitizedWorkflow = parseN8nWorkflow(sanitized.value, source);
  const graph = toWorkflowGraph(sanitizedWorkflow);
  const title = options.title?.trim() || sanitizedWorkflow.name;

  const files = {
    sanitizedWorkflow: resolve(outputDirectory, "workflow.sanitized.json"),
    diagram: resolve(outputDirectory, "workflow.mmd"),
    caseStudy: resolve(outputDirectory, "CASE_STUDY.md"),
    privacyReport: resolve(outputDirectory, "privacy-report.json"),
  };

  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([
    writeFile(files.sanitizedWorkflow, `${JSON.stringify(sanitized.value, null, 2)}\n`, "utf8"),
    writeFile(files.diagram, renderMermaid(graph), "utf8"),
    writeFile(files.caseStudy, renderCaseStudy(graph, sanitized.report, title), "utf8"),
    writeFile(files.privacyReport, `${JSON.stringify(sanitized.report, null, 2)}\n`, "utf8"),
  ]);

  return {
    outputDirectory,
    files,
    report: sanitized.report,
  };
}
