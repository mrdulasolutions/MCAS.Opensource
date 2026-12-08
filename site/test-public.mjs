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
const cases = {
  search_compounds: { query: "MRGPRX2", limit: 2 },
  get_compound: { name: "EVO756" },
  compare_compounds: { names: ["Cetirizine", "Avapritinib"] },
  get_compound_interactions: { name: "Cetirizine" },
  get_similar_compounds: { name: "Curcumin" },
  get_compound_pharmacokinetics: { name: "Avapritinib" },
  search_evidence: { query: "PSB-172656" },
  get_study: { id: "https://doi.org/10.1248/bpb.26.1685" },
  get_evidence_summary: {
    name: "Quercetin",
    hypothesis: "mast_cell_inhibition_at_10uM",
  },
  search_clinical_trials: { query: "EVO756", limit: 3 },
  get_evidence_gaps: { name: "EVO756", hypothesis: "sustained_MCAS_remission" },
  list_pathways: {},
  get_pathway: { name: "FcεRI" },
  get_target: { name: "H1" },
  get_trigger_mechanism: { query: "substance P" },
  run_screen: { target: "KIT", limit: 5 },
  run_sensitivity_analysis: {
    target: "KIT",
    baseline_weight: 0,
    alternative_weight: 1,
  },
  get_validation_results: {},
  generate_research_hypothesis: { name: "Cetirizine" },
  define_term: { term: "IC50" },
};
const listed = (await client.listTools()).tools;
assert.deepEqual(listed.map((t) => t.name).sort(), Object.keys(cases).sort());
const keys = [
  "data",
  "evidence_level",
  "evidence_settings",
  "citations",
  "limitations",
  "conflicting_evidence",
  "model_applicability",
  "dataset_version",
  "last_updated",
  "clinical_validation",
  "research_only",
].sort();
async function call(name, args, error = false) {
  const r = await client.callTool({ name, arguments: args });
  assert.equal(
    r.isError,
    error,
    name + JSON.stringify(r.structuredContent?.data?.error),
  );
  assert.deepEqual(r.structuredContent, JSON.parse(r.content[0].text));
  assert.deepEqual(Object.keys(r.structuredContent).sort(), keys);
  assert.equal(r.structuredContent.research_only, true);
  assert.equal(r.structuredContent.clinical_validation, "not_established");
  return r.structuredContent;
}
const publishedSchema = await read("/api/v1/mcp-response-schema");
assert.deepEqual([...publishedSchema.required].sort(), keys);
for (const t of listed) assert.deepEqual(t.outputSchema, publishedSchema);
const all = {};
for (const [name, args] of Object.entries(cases))
  all[name] = await call(name, args);
assert.equal(all.get_compound.data.url, evo.url);
assert.equal(all.search_compounds.data.total, results.total);
assert.equal(all.compare_compounds.data.compounds.length, 2);
assert.ok(all.get_compound_interactions.data.contraindications.length);
assert.ok(
  all.get_compound_pharmacokinetics.data.pharmacokinetics.half_life.includes(
    "hours",
  ),
);
assert.ok(all.get_similar_compounds.data.items[0].similarity > 0);
const studyHit = all.search_evidence.data.items[0];
assert.ok(
  (await call("get_study", { id: studyHit.study_id })).data.findings.length >=
    1,
);
assert.equal(all.get_study.data.findings.length, 10);
assert.ok(all.get_evidence_summary.conflicting_evidence.length);
assert.ok(
  all.search_clinical_trials.data.items.some((t) => t.id.startsWith("NCT")),
);
assert.ok(all.get_evidence_gaps.data.gaps.length);
assert.equal(all.list_pathways.data.items.length, 6);
assert.equal(all.get_pathway.data.steps.length, 3);
assert.equal(all.get_target.data.symbol, "HRH1");
assert.equal(all.get_trigger_mechanism.data.items[0].id, "substance-p");
assert.equal(all.run_screen.data.items.length, 5);
assert.ok(all.run_sensitivity_analysis.data.common_cohort > 0);
assert.equal(all.get_validation_results.data.external.positives, 2);
assert.ok(
  all.generate_research_hypothesis.data.falsification_criteria[0].includes(
    "H1",
  ),
);
assert.ok(
  all.define_term.data.scientific && all.define_term.data.plain_english,
);
assert.deepEqual(
  (await call("get_similar_compounds", { name: "EVO756" })).data.items,
  [],
);
assert.deepEqual(
  (await call("search_compounds", { query: "no such compound xyz" })).data
    .items,
  [],
);
await call("get_compound", { name: "unknown compound" }, true);
await call("compare_compounds", { names: ["Cetirizine", "Cetirizine"] }, true);
await call("run_screen", { target: "KIT", similarity_weight: 2 }, true);
console.log(
  "Verified all " +
    listed.length +
    " MCP tools and envelope consistency; registry source: " +
    all.search_clinical_trials.data.source,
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
