import { InputError } from "./errors.js";
import type {
  GraphEdge,
  GraphNode,
  JsonObject,
  JsonValue,
  N8nNode,
  N8nWorkflow,
  WorkflowGraph,
} from "./types.js";

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(input: string): unknown {
  try {
    return JSON.parse(input) as unknown;
  } catch {
    throw new InputError("Input is not valid JSON.");
  }
}

function requireString(value: JsonValue | undefined, path: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new InputError(`${path} must be a non-empty string.`);
  }
  return value;
}

function parseNode(value: JsonValue, index: number): N8nNode {
  if (!isObject(value)) {
    throw new InputError(`nodes[${index}] must be an object.`);
  }

  const parameters = value.parameters;
  if (parameters !== undefined && !isObject(parameters)) {
    throw new InputError(`nodes[${index}].parameters must be an object.`);
  }

  return {
    id: requireString(value.id, `nodes[${index}].id`),
    name: requireString(value.name, `nodes[${index}].name`),
    type: requireString(value.type, `nodes[${index}].type`),
    parameters: parameters ?? {},
  };
}

export function parseN8nWorkflow(input: string | JsonValue, source = "workflow.json"): N8nWorkflow {
  const parsed = typeof input === "string" ? parseJson(input) : input;
  if (!isObject(parsed)) {
    throw new InputError(`${source} must contain a JSON object.`);
  }

  if (!Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
    throw new InputError(`${source} must contain a non-empty nodes array.`);
  }

  const connections = parsed.connections;
  if (connections !== undefined && !isObject(connections)) {
    throw new InputError(`${source} connections must be an object.`);
  }

  const name =
    typeof parsed.name === "string" && parsed.name.trim() !== ""
      ? parsed.name
      : "Untitled workflow";

  return {
    name,
    nodes: parsed.nodes.map(parseNode),
    connections: connections ?? {},
    raw: parsed,
  };
}

function humanizeIntegration(type: string): string {
  const tail = type.split(".").at(-1) ?? type;
  return tail
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function parseEdges(connections: JsonObject, nodeNames: Set<string>): GraphEdge[] {
  const edges: GraphEdge[] = [];

  for (const [from, channelsValue] of Object.entries(connections)) {
    if (!isObject(channelsValue) || !nodeNames.has(from)) {
      continue;
    }

    for (const [channel, outputsValue] of Object.entries(channelsValue)) {
      if (!Array.isArray(outputsValue)) {
        continue;
      }

      for (const output of outputsValue) {
        if (!Array.isArray(output)) {
          continue;
        }

        for (const connection of output) {
          if (
            isObject(connection) &&
            typeof connection.node === "string" &&
            nodeNames.has(connection.node)
          ) {
            edges.push({ from, to: connection.node, channel });
          }
        }
      }
    }
  }

  return edges;
}

export function toWorkflowGraph(workflow: N8nWorkflow): WorkflowGraph {
  const nodes: GraphNode[] = workflow.nodes.map((node) => ({
    id: node.id,
    name: node.name,
    type: node.type,
    integration: humanizeIntegration(node.type),
  }));
  const nodeNames = new Set(nodes.map((node) => node.name));

  return {
    name: workflow.name,
    nodes,
    edges: parseEdges(workflow.connections, nodeNames),
  };
}
