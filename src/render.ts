import type { PrivacyReport, WorkflowGraph } from "./types.js";

function escapeMermaidLabel(value: string): string {
  return value.replace(/["<>]/g, "").replace(/\s+/g, " ").trim();
}

function nodeKey(index: number): string {
  return `N${index + 1}`;
}

export function renderMermaid(graph: WorkflowGraph): string {
  const indexes = new Map(graph.nodes.map((node, index) => [node.name, nodeKey(index)]));
  const lines = ["flowchart LR"];

  graph.nodes.forEach((node, index) => {
    const label = escapeMermaidLabel(`${node.name}\\n${node.integration}`);
    lines.push(`  ${nodeKey(index)}["${label}"]`);
  });

  for (const edge of graph.edges) {
    const from = indexes.get(edge.from);
    const to = indexes.get(edge.to);
    if (!from || !to) {
      continue;
    }
    const label = edge.channel === "main" ? "" : `|${escapeMermaidLabel(edge.channel)}|`;
    lines.push(`  ${from} -->${label} ${to}`);
  }

  return `${lines.join("\n")}\n`;
}

function reportSummary(report: PrivacyReport): string[] {
  return Object.entries(report.summary.byCategory)
    .filter(([, count]) => count > 0)
    .map(([category, count]) => `- ${category}: ${count}`);
}

export function renderCaseStudy(
  graph: WorkflowGraph,
  report: PrivacyReport,
  title: string,
): string {
  const integrations = [...new Set(graph.nodes.map((node) => node.integration))].sort();
  const privacyLines = reportSummary(report);

  return `# ${title}

> Generated locally by Flowcasebook. Review every artifact before publishing.

## Architecture

\`\`\`mermaid
${renderMermaid(graph).trimEnd()}
\`\`\`

## Verified workflow facts

- Nodes: ${graph.nodes.length}
- Connections: ${graph.edges.length}
- Integrations: ${integrations.join(", ")}
- Automated redactions: ${report.summary.total}

## Privacy review

${privacyLines.length > 0 ? privacyLines.join("\n") : "- No automated findings"}

Automated redaction is best-effort. Manually review client names, business-specific
terms, and domain context that pattern matching cannot understand.

## Business context — human evidence required

- **Problem:** <!-- Describe verified client or internal problem. -->
- **Constraints:** <!-- Add verified systems, approvals, and compliance limits. -->
- **Outcome:** <!-- Add measured result and measurement window. Do not estimate. -->

## Technical notes

- Workflow structure came from an exported automation definition.
- Raw sensitive values are never included in the privacy report.
- Generated artifacts contain no claim about revenue, time saved, or conversion lift.
`;
}
