// External lookups use fixed public sources. Keep registry timestamps distinct from model provenance.
const registryBase = "https://clinicaltrials.gov/api/v2/studies";
const fdaBase = "https://api.fda.gov/drug/label.json";
const trialFields =
  "NCTId,BriefTitle,OverallStatus,Phase,Condition,InterventionName,InterventionType,LastUpdatePostDate";

function trialRow(study) {
  const p = study.protocolSection,
    id = p.identificationModule.nctId;
  return {
    id,
    title: p.identificationModule.briefTitle,
    status: p.statusModule.overallStatus,
    conditions: p.conditionsModule?.conditions || [],
    phases: p.designModule?.phases || [],
    interventions: (p.armsInterventionsModule?.interventions || []).map(
      (x) => ({ type: x.type, name: x.name }),
    ),
    registry_updated: p.statusModule.lastUpdatePostDateStruct?.date || null,
    url: "https://clinicaltrials.gov/study/" + id,
  };
}
export async function trials(index, { query, limit, status }) {
  const url = new URL(registryBase);
  url.search = new URLSearchParams({
    "query.term": query,
    pageSize: String(limit),
    fields: trialFields,
    format: "json",
    countTotal: "true",
  }).toString();
  if (status) url.searchParams.set("filter.overallStatus", status);
  let result, source, updated, total;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: { Accept: "application/json" },
    });
    if (response.status === 400)
      throw new RangeError(
        "The registry rejected this query. Try a simpler search term.",
      );
    if (!response.ok) throw Error("Registry unavailable");
    const body = await response.json();
    result = body.studies.map(trialRow);
    total = body.totalCount;
    source = "live_registry";
    updated = new Date().toISOString();
  } catch (error) {
    if (error instanceof RangeError) throw error;
    const q = query.toLowerCase();
    const rows = index.registry.studies
      .map(trialRow)
      .filter(
        (t) =>
          (!status || t.status === status) &&
          [
            t.id,
            t.title,
            ...t.conditions,
            ...t.interventions.map((i) => i.name),
          ].some((x) => x.toLowerCase().includes(q)),
      );
    total = rows.length;
    result = rows.slice(0, limit);
    source = "limited_local_snapshot";
    updated = index.registry.retrieved_at;
  }
  return {
    data: { query, source, total, items: result },
    dataset_version: source === "live_registry" ? null : index.dataset_version,
    last_updated: updated,
    evidence_settings: ["Clinical trial registry"],
    citations: [
      { title: "ClinicalTrials.gov v2 search", url: url.href },
      ...result.map((t) => ({ title: t.title, url: t.url })),
    ],
    limitations: [
      "Trial registration describes a study plan or status. Check posted results and original publications for outcomes.",
      ...(source === "limited_local_snapshot"
        ? [
            "Live registry unavailable. Results use a bounded snapshot of selected mast-cell queries; other trials may exist.",
          ]
        : []),
    ],
  };
}

const pkFields = ["absorption", "metabolism", "half_life", "bioavailability"];
function missingLabel(r, kind, note, searchUrl) {
  const data =
    kind === "pk"
      ? { pharmacokinetics: Object.fromEntries(pkFields.map((x) => [x, null])) }
      : { interactions: null, contraindications: null };
  return {
    data: { compound: r.name, ...data },
    ...(searchUrl
      ? { dataset_version: null, last_updated: new Date().toISOString() }
      : {}),
    citations: [
      { title: r.name, url: "https://openmcas.org" + r.path },
      ...(searchUrl ? [{ title: "openFDA label lookup", url: searchUrl }] : []),
    ],
    limitations: [note, "An empty field indicates missing coverage."],
  };
}
export async function label(index, r, kind) {
  const note = index.labels[r.name];
  if (note) {
    const data =
      kind === "pk"
        ? { pharmacokinetics: note.pharmacokinetics }
        : {
            interactions: note.interactions,
            contraindications: note.contraindications,
          };
    const citations = [{ title: note.label, url: note.url }];
    if (kind !== "pk" && note.interaction_source)
      citations.push({
        title: "Cetirizine chewable tablet label",
        url: note.interaction_source,
      });
    return {
      data: {
        compound: r.name,
        product: note.label,
        primary_label_date: note.date,
        ...data,
      },
      citations,
      evidence_settings: ["US product labeling"],
      limitations: [
        "Selected US labeling findings. Formulation, route and studied populations matter. Check current labeling for the complete record.",
        ...(kind === "pk" && Object.values(note.pharmacokinetics).includes(null)
          ? [
              "The curated label summary does not establish absolute bioavailability.",
            ]
          : []),
      ],
    };
  }
  if (
    r.source === "Generated analog" ||
    r.identity ||
    !/^[-a-zA-Z0-9 ()]+$/.test(r.name)
  )
    return missingLabel(
      r,
      kind,
      "No verified product-label mapping in the catalog.",
    );
  const url = new URL(fdaBase);
  url.searchParams.set("search", 'openfda.generic_name:"' + r.name + '"');
  url.searchParams.set("limit", "10");
  const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (response.status === 404)
    return missingLabel(
      r,
      kind,
      "No matching US label was returned for this catalog name.",
      url.href,
    );
  if (!response.ok)
    throw Error("openFDA label service unavailable; retry later.");
  const body = await response.json(),
    name = r.name.toLowerCase();
  // Select an unambiguous single-ingredient label; never attach combination labels by substring.
  const normalize = (x) =>
    x
      .trim()
      .toLowerCase()
      .replace(
        / (hydrochloride|fumarate|sodium|mesylate|dihydrochloride|maleate|citrate)$/,
        "",
      );
  const item = body.results
    .filter(
      (x) =>
        x.set_id &&
        x.openfda?.substance_name?.length === 1 &&
        normalize(x.openfda.substance_name[0]) === normalize(name),
    )
    .sort((a, b) => b.effective_time.localeCompare(a.effective_time))[0];
  if (!item)
    return missingLabel(
      r,
      kind,
      "No unambiguous single-ingredient label was identified among the returned products.",
      url.href,
    );
  const src =
    "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=" +
    encodeURIComponent(item.set_id);
  const selected =
    kind === "pk"
      ? [
          item.pharmacokinetics?.length
            ? "pharmacokinetics"
            : "clinical_pharmacology",
        ]
      : ["drug_interactions", "contraindications"];
  const sections = {},
    omitted = [];
  for (const key of selected) {
    const text = item[key]?.join("\n");
    if (text?.length > 18000) omitted.push(key);
    sections[key] = text && text.length <= 18000 ? text : null;
  }
  return {
    dataset_version: null,
    last_updated: /^\d{8}$/.test(item.effective_time)
      ? item.effective_time.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3")
      : null,
    data: {
      compound: r.name,
      product: item.openfda.brand_name || [],
      route: item.openfda.route || [],
      label_effective_date: item.effective_time,
      label_sections: sections,
      ...(kind === "pk"
        ? {
            pharmacokinetics: Object.fromEntries(
              pkFields.map((k) => [k, null]),
            ),
          }
        : {
            interactions: sections.drug_interactions
              ? [sections.drug_interactions]
              : null,
            contraindications: sections.contraindications
              ? [sections.contraindications]
              : null,
          }),
    },
    citations: [{ title: "Selected US product label", url: src }],
    evidence_settings: ["US product labeling"],
    limitations: [
      "Selected single-ingredient product from openFDA. Missing sections may be covered elsewhere in the label.",
      ...(kind === "pk"
        ? [
            "These label sections have not been abstracted into normalized PK measurements.",
          ]
        : []),
      ...omitted.map(
        (k) =>
          k +
          " exceeds the response limit; consult the complete linked section.",
      ),
    ],
  };
}
