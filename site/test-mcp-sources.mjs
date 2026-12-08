import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mock, test } from "node:test";
import { trials, label } from "./mcp-sources.js";

const registry = JSON.parse(
  await readFile(
    new URL("../data/mcp/registry-snapshot.json", import.meta.url),
  ),
);
const index = { registry, labels: {}, dataset_version: "snapshot-test" };
test("trial service failure identifies the restricted fallback and its date", async () => {
  const stub = mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  try {
    const r = await trials(index, { query: "EVO756", limit: 2 });
    assert.equal(r.data.source, "limited_local_snapshot");
    assert.equal(r.last_updated, registry.retrieved_at);
    assert.ok(r.data.items.length > 0 && r.data.items.length <= 2);
    assert.equal(r.dataset_version, index.dataset_version);
  } finally {
    stub.mock.restore();
  }
});
test("a combination label cannot be attached to a single compound", async () => {
  const stub = mock.method(globalThis, "fetch", async () =>
    Response.json({
      results: [
        { set_id: "example", openfda: { substance_name: ["TEST", "SECOND"] } },
      ],
    }),
  );
  try {
    const r = await label(
      index,
      { name: "Test", path: "/compounds/test/" },
      "interactions",
    );
    assert.equal(r.data.interactions, null);
    assert.equal(r.dataset_version, null);
    assert.ok(
      r.citations.some((c) => c.url.startsWith("https://api.fda.gov/")),
    );
    assert.ok(r.limitations.length);
  } finally {
    stub.mock.restore();
  }
});
test("live product labeling preserves source context, date and missing endpoints", async () => {
  const stub = mock.method(globalThis, "fetch", async () =>
    Response.json({
      results: [
        {
          set_id: "example",
          effective_time: "20261201",
          pharmacokinetics: ["Population-specific study."],
          openfda: {
            substance_name: ["TEST HYDROCHLORIDE"],
            brand_name: ["Test product"],
            route: ["ORAL"],
          },
        },
      ],
    }),
  );
  try {
    const r = await label(index, { name: "Test" }, "pk");
    assert.equal(r.dataset_version, null);
    assert.equal(r.last_updated, "2026-12-01");
    assert.equal(r.data.pharmacokinetics.half_life, null);
    assert.equal(
      r.data.label_sections.pharmacokinetics,
      "Population-specific study.",
    );
  } finally {
    stub.mock.restore();
  }
});
