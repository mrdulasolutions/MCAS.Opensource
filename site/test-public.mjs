import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const base = process.argv[2] || "http://localhost:8787";
async function read(path) {
  const r = await fetch(base + path);
  assert.equal(r.status, 200, path);
  return r.json();
}
const results = await read("/api/v1/compounds?q=MRGPRX2&limit=2");
assert.equal(results.items.length, 2);
assert.ok(results.total > 2);
const evo = await read("/api/v1/compounds/evo756");
assert.equal(evo.name, "EVO756");
assert.ok(evo.studies[0].url && evo.plainSummary && evo.mast === null);
assert.equal(
  (await read("/api/v1/evidence?compound=EVO756")).items.length,
  evo.studies.length,
);
assert.equal((await read("/api/v1/pathways")).length, 6);
assert.equal((await fetch(base + "/api/v1/compounds?limit=-1")).status, 400);
assert.equal(
  (await fetch(base + "/api/v1/compounds/not-a-record")).status,
  404,
);
const [release] = await read("/api/v1/datasets");
const asset = await fetch(base + new URL(release.download).pathname);
assert.equal(
  createHash("sha256")
    .update(Buffer.from(await asset.arrayBuffer()))
    .digest("hex"),
  release.sha256,
);

const client = new Client({ name: "openmcas-test", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(new URL(base + "/mcp")));
const tools = (await client.listTools()).tools.map((t) => t.name).sort();
assert.deepEqual(tools, ["get_compound", "search_compounds"]);
assert.equal(
  JSON.parse(
    (
      await client.callTool({
        name: "get_compound",
        arguments: { name: "EVO756" },
      })
    ).content[0].text,
  ).url,
  evo.url,
);
assert.equal(
  JSON.parse(
    (
      await client.callTool({
        name: "search_compounds",
        arguments: { query: "MRGPRX2", limit: 2 },
      })
    ).content[0].text,
  ).total,
  results.total,
);
assert.equal(
  (
    await client.callTool({
      name: "get_compound",
      arguments: { name: "unknown compound" },
    })
  ).isError,
  true,
);
await client.close();

const card = await read("/.well-known/agent-card.json");
const endpoint = new URL(card.supportedInterfaces[0].url).pathname;
async function rpc(method, params) {
  const response = await fetch(base + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "A2A-Version": "1.0" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  return response.json();
}
const msg = { messageId: "qa", role: "ROLE_USER", parts: [{ text: "EVO756" }] };
const answer = (await rpc("SendMessage", { message: msg })).result.message;
assert.equal(answer.role, "ROLE_AGENT");
assert.ok(answer.contextId);
assert.ok(answer.parts[0].text.includes(evo.studies[0].url));
assert.equal((await rpc("GetTask", { id: "missing" })).error.code, -32001);
assert.equal(
  (await rpc("SendMessage", { message: { ...msg, parts: [{ data: {} }] } }))
    .error.code,
  -32005,
);
console.log(
  "REST, frozen archive checksum, MCP client and A2A checks passed on " + base,
);
