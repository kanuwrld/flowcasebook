import assert from "node:assert/strict";
import test from "node:test";
import { InputError, parseN8nWorkflow, toWorkflowGraph } from "../src/index.js";

test("parses an n8n export into a graph", () => {
  const workflow = parseN8nWorkflow({
    name: "Lead intake",
    nodes: [
      { id: "1", name: "Webhook", type: "n8n-nodes-base.webhook", parameters: {} },
      { id: "2", name: "CRM", type: "n8n-nodes-base.hubspot", parameters: {} },
    ],
    connections: {
      Webhook: {
        main: [[{ node: "CRM", type: "main", index: 0 }]],
      },
    },
  });

  const graph = toWorkflowGraph(workflow);
  assert.equal(graph.nodes.length, 2);
  assert.deepEqual(graph.edges, [{ from: "Webhook", to: "CRM", channel: "main" }]);
  assert.equal(graph.nodes[1]?.integration, "Hubspot");
});

test("rejects malformed workflow input", () => {
  assert.throws(
    () => parseN8nWorkflow('{"name":"Broken","nodes":[]}'),
    (error) => error instanceof InputError && /non-empty nodes array/.test(error.message),
  );
});
