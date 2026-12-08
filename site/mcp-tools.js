import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { rankScreen } from "./assets/screen.js";
import { trials, label } from "./mcp-sources.js";

const base = "https://openmcas.org";
const repo = "https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/";
const validation = repo + "experiments/EXP-027-generalization.md";
const source = (title, url) => ({ title, url });
const unique = (a) => [...new Set(a)];
const term = z.string().trim().min(1).max(200);
const limit = z.number().int().min(1).max(50).default(10);
const name = { name: term };
const studySetting = (s) =>
  s.design === "Product labeling" ? "US product labeling" : s.type;
const settings = z.enum([
  "Human clinical",
  "US product labeling",
  "In vitro",
  "Animal",
  "Computational",
]);
const targetSet = z.enum([
  "HRH1",
  "HRH2",
  "CYSLTR1",
  "MRGPRX2",
  "BTK",
  "KEAP1",
  "CNR2",
  "SYK",
  "PTGS2",
  "KIT",
  "GLP1R",
]);
const pool = z
  .enum(["Compound library", "Generated analog", "All scored structures"])
  .default("Compound library");
const scope = z
  .enum(["Any domain", "Inside similarity domain"])
  .default("Any domain");
const screen = { target: targetSet, pool, scope, limit };
const weight = z.number().min(0).max(1);
const endpoints = z.enum([
  "curated_mechanism",
  "MRGPRX2_blockade",
  "H1_symptom_control",
  "sulforaphane_retains_first_rank_without_prior",
  "mast_cell_inhibition_at_10uM",
  "sustained_MCAS_remission",
]);
const claim = { ...name, hypothesis: endpoints.default("curated_mechanism") };
const citationSchema = z.object({ title: z.string(), url: z.string() });
const envelopeSchema = z.object({
  data: z.record(z.string(), z.unknown()),
  evidence_level: z.string().nullable(),
  evidence_settings: z.array(z.string()),
  citations: z.array(citationSchema),
  limitations: z.array(z.string()),
  conflicting_evidence: z.array(
    z.object({ finding: z.string(), url: z.string() }),
  ),
  model_applicability: z.record(z.string(), z.unknown()).nullable(),
  dataset_version: z.string().nullable(),
  last_updated: z.string().nullable(),
  clinical_validation: z.literal("not_established"),
  research_only: z.literal(true),
});
function envelope(index, fields) {
  const value = {
    data: {},
    evidence_level: null,
    evidence_settings: [],
    citations: [],
    limitations: [],
    conflicting_evidence: [],
    model_applicability: null,
    dataset_version: index?.dataset_version ?? null,
    last_updated: index?.last_updated ?? null,
    clinical_validation: "not_established",
    research_only: true,
    ...fields,
  };
  value.citations = [
    ...new Map(value.citations.map((c) => [c.url, c])).values(),
  ];
  return envelopeSchema.parse(value);
}
const indexedSettings = (r) =>
  r.types.split(", ").filter((s) => settings.options.includes(s));
const applicability = (r) => ({
  domain: r.domain,
  nearest_training_similarity: r.nearest,
  training_parent_match: r.trainingMatch,
  individual_interval: null,
});
const recordCite = (r) => source(r.name, base + r.path);
const studyCite = (s) => source(s.design, s.url);
const targetAliases = {
  H1: "HRH1",
  H2: "HRH2",
  FCΕRI: "FCER1A",
  FCERI: "FCER1A",
  NRF2: "NFE2L2",
  "COX-2": "PTGS2",
  CB2: "CNR2",
  CD117: "KIT",
};
const canonical = (t) => targetAliases[t.toUpperCase()] || t.toUpperCase();
const pathwayName = (d, name) =>
  Object.keys(d.pathways).find((n) => canonical(n) === canonical(name));
const pathwayUrl = (n) =>
  base + "/pathways/" + (n === "FcεRI" ? "fceri" : n.toLowerCase()) + "/";
function requireRecord(ctx, name) {
  const r = ctx.record(ctx.data, name);
  if (!r) throw new RangeError("Unknown compound: " + name);
  return r;
}
function studyRow(i, s) {
  return {
    study_id: i.studyIds[s.url],
    ...s,
    evidence_setting: studySetting(s),
  };
}
function modelNotes(r) {
  return {
    evidence_settings: unique([
      ...indexedSettings(r),
      ...r.studies.map(studySetting),
    ]),
    citations: [recordCite(r), ...r.studies.map(studyCite)],
    model_applicability: applicability(r),
    limitations: [
      "Scores prioritize research. Individual prediction intervals have not been calibrated.",
    ],
  };
}
function evidenceFor(ctx, r, hypothesis) {
  const panel = ctx.index.external.find((x) => x.compound === r.name);
  if (hypothesis === "curated_mechanism") {
    if (r.name === "Cetirizine") hypothesis = "H1_symptom_control";
    else if (r.target.toUpperCase().includes("MRGPRX2"))
      hypothesis = "MRGPRX2_blockade";
    else if (r.name === "Sulforaphane")
      hypothesis = "sulforaphane_retains_first_rank_without_prior";
    else if (panel) hypothesis = "mast_cell_inhibition_at_10uM";
  }
  const supporting = [],
    conflicting = [],
    related = [],
    qualifiers = [];
  for (const s of r.studies) {
    const row = studyRow(ctx.index, s);
    if (
      hypothesis === "H1_symptom_control" &&
      r.name === "Cetirizine" &&
      s.design === "Randomized controlled trial"
    )
      supporting.push(row);
    else if (
      hypothesis === "MRGPRX2_blockade" &&
      ["QWF", "PSB-172656", "EVO756", "Compound B"].includes(r.name) &&
      s.type === "In vitro" &&
      s.mechanism === "MRGPRX2"
    )
      supporting.push(row);
    else if (
      hypothesis === "mast_cell_inhibition_at_10uM" &&
      panel &&
      s.url === "https://doi.org/" + panel.doi
    )
      (panel.active_at_10uM === "1" ? supporting : conflicting).push(row);
    else if (
      hypothesis === "sulforaphane_retains_first_rank_without_prior" &&
      r.name === "Sulforaphane" &&
      s.url.endsWith("/EXP-026-keap1-ablation.md")
    )
      conflicting.push(row);
    else related.push(row);
  }
  if (hypothesis === "H1_symptom_control" && r.name === "Cetirizine")
    qualifiers.push(
      "The curated symptom trial measured urticaria outcomes. It did not isolate the receptor mechanism.",
    );
  if (hypothesis === "mast_cell_inhibition_at_10uM")
    qualifiers.push(
      "The claim uses the EXP-027 cutoff of IC50 ≤10 µM for tryptase-release inhibition in this human cultured mast-cell assay.",
    );
  const gaps = [];
  if (!supporting.length && !conflicting.length)
    gaps.push(
      "No directionally assessed finding for this claim in the indexed evidence.",
    );
  if (!r.studies.some((s) => s.type === "Human clinical"))
    gaps.push("No human clinical finding indexed for this compound.");
  if (hypothesis === "sustained_MCAS_remission")
    gaps.push(
      "No indexed clinical study tests a sustained MCAS remission endpoint.",
    );
  if (r.mast != null && r.domain !== "Inside similarity domain")
    gaps.push("Model applicability: " + r.domain + ".");
  if (!r.raw.smiles)
    gaps.push(
      "No scored molecular structure for this compound in the published model output.",
    );
  return {
    data: { compound: r.name, hypothesis, supporting, related, gaps },
    conflicting_evidence: conflicting.map((s) => ({
      finding: s.finding,
      url: s.url,
    })),
    evidence_settings: unique(r.studies.map(studySetting)),
    citations: [
      recordCite(r),
      ...r.studies.map(studyCite),
      ...(panel && hypothesis === "mast_cell_inhibition_at_10uM"
        ? [source("EXP-027 assay threshold", validation)]
        : []),
    ],
    limitations: [
      "Evidence direction is assigned only for curated claim–endpoint pairs. This index is not a systematic review.",
      ...qualifiers,
    ],
  };
}
function predictedEndpoint(r, criteria) {
  if (!criteria.length) return null;
  const endpoints = [
    ["H1 antagonism", "reduces histamine-evoked H1 receptor signaling"],
    ["H2 antagonism", "reduces histamine-evoked H2 receptor signaling"],
    ["reduced leukotriene", "reduces leukotriene D4–evoked CysLT1 signaling"],
    [
      "KIT inhibition",
      "reduces KIT phosphorylation in cells carrying the specified KIT genotype",
    ],
    ["NRF2 hypothesis", "increases NRF2-responsive gene expression"],
    [
      "MRGPRX2 antagonist",
      "reduces agonist-evoked MRGPRX2 signaling in the studied receptor model",
    ],
    [
      "SYK pathway",
      "reduces downstream SYK substrate signaling after receptor stimulation",
    ],
    [
      "stabilization effect",
      "reduces stimulus-evoked mediator release in viable mast cells",
    ],
    ["anti-IgE", "binds free IgE and reduces its availability for FcεRI"],
  ];
  const match = endpoints.find(([marker]) =>
    criteria.some((c) => c.includes(marker)),
  );
  return match
    ? r.name + " " + match[1] + " relative to the relevant comparator."
    : null;
}
const tool = (description, schema, run, external = false) => ({
  description,
  input: z.object(schema).strict(),
  run,
  external,
});
const tools = {
  search_compounds: tool(
    "Search published names, targets or mechanisms.",
    { query: term, limit },
    (c, a) => {
      const rows = c.matches(c.data, a.query),
        items = rows.slice(0, a.limit);
      return {
        data: { total: rows.length, items: items.map(c.summary) },
        evidence_settings: unique(items.flatMap(indexedSettings)),
        citations: items.map(recordCite),
      };
    },
  ),
  get_compound: tool(
    "Retrieve a complete compound record with evidence and model context.",
    name,
    (c, a) => {
      const r = requireRecord(c, a.name);
      return { data: r, ...modelNotes(r) };
    },
  ),
  compare_compounds: tool(
    "Compare two to six named compounds across evidence, target annotations, model estimates and applicability.",
    { names: z.array(term).min(2).max(6) },
    (c, a) => {
      const rows = a.names.map((n) => requireRecord(c, n));
      if (new Set(rows.map((r) => r.name)).size !== rows.length)
        throw new RangeError("Choose distinct compounds.");
      return {
        data: {
          compounds: rows.map((r) => ({
            ...c.summary(r),
            mechanism: r.mechanism,
            composite: r.composite,
            mixed_assay: r.mast,
            predicted_hERG: r.herg,
            predicted_Ames: r.ames,
            studies: r.studies.map((s) => studyRow(c.index, s)),
          })),
        },
        citations: rows.flatMap((r) => modelNotes(r).citations),
        model_applicability: Object.fromEntries(
          rows.map((r) => [r.name, applicability(r)]),
        ),
        evidence_settings: unique(rows.flatMap(indexedSettings)),
        limitations: [
          "Missing measurements are null. Relative model scores do not establish relative clinical efficacy or safety.",
        ],
      };
    },
  ),
  get_compound_interactions: tool(
    "Read documented product interactions, contraindications and label coverage gaps.",
    name,
    (c, a) => label(c.index, requireRecord(c, a.name), "interactions"),
    true,
  ),
  get_similar_compounds: tool(
    "Rank other catalog structures by Morgan fingerprint Tanimoto similarity.",
    { ...name, limit, min_similarity: weight.default(0) },
    (c, a) => {
      const r = requireRecord(c, a.name),
        bits = c.index.fingerprints[r.name],
        covered = Object.keys(c.index.fingerprints).length;
      const notes = {
        evidence_settings: ["Computational"],
        citations: [
          recordCite(r),
          source("Fingerprint generation", repo + "scripts/mcp_structures.py"),
        ],
        limitations: [
          "Radius-2, 2048-bit achiral Morgan fingerprints. Structural similarity alone cannot establish shared activity.",
        ],
      };
      if (!bits)
        return {
          ...notes,
          data: { compound: r.name, covered_structures: covered, items: [] },
          limitations: [
            ...notes.limitations,
            "No verified fingerprint for this record.",
          ],
        };
      const q = new Set(bits),
        items = c.data.compounds
          .filter((x) => x.name !== r.name && c.index.fingerprints[x.name])
          .map((x) => {
            const b = c.index.fingerprints[x.name],
              inter = b.reduce((n, v) => n + Number(q.has(v)), 0);
            return {
              ...c.summary(x),
              similarity: inter / (q.size + b.length - inter),
            };
          })
          .filter((x) => x.similarity >= a.min_similarity)
          .sort(
            (a, b) =>
              b.similarity - a.similarity || a.name.localeCompare(b.name),
          );
      return {
        ...notes,
        data: {
          compound: r.name,
          covered_structures: covered,
          total_matches: items.length,
          rdkit: c.index.rdkit,
          items: items.slice(0, a.limit),
        },
      };
    },
  ),
  get_compound_pharmacokinetics: tool(
    "Retrieve absorption, metabolism, half-life and bioavailability data with formulation and population context.",
    name,
    (c, a) => label(c.index, requireRecord(c, a.name), "pk"),
    true,
  ),
  search_evidence: tool(
    "Search indexed findings by text and optional compound, pathway, design or evidence setting.",
    {
      query: term.optional(),
      compound: term.optional(),
      pathway: term.optional(),
      design: term.optional(),
      setting: settings.optional(),
      limit,
    },
    (c, a) => {
      const includes = (s, q) =>
        !q || s.toLowerCase().includes(q.toLowerCase());
      const rows = c.data.studies.filter(
        (s) =>
          includes(
            [s.compound, s.mechanism, s.type, s.design, s.finding].join(" "),
            a.query,
          ) &&
          includes(s.compound, a.compound) &&
          (!a.pathway || canonical(s.mechanism) === canonical(a.pathway)) &&
          includes(s.design, a.design) &&
          (!a.setting || studySetting(s) === a.setting),
      );
      const hits = rows.slice(0, a.limit);
      return {
        data: {
          total: rows.length,
          items: hits.map((s) => studyRow(c.index, s)),
        },
        evidence_settings: unique(hits.map(studySetting)),
        citations: hits.map(studyCite),
        limitations: ["One publication may contribute several findings."],
      };
    },
  ),
  get_study: tool(
    "Get the indexed methods, findings and limitations for a study ID from search_evidence or its source URL.",
    { id: z.string().trim().min(1).max(512) },
    (c, a) => {
      const rows = c.data.studies.filter(
        (s) =>
          c.index.studyIds[s.url] === a.id ||
          s.url === a.id ||
          s.url === "https://doi.org/" + a.id,
      );
      if (!rows.length)
        throw new RangeError("Unknown indexed study identifier.");
      return {
        data: {
          id: c.index.studyIds[rows[0].url],
          methodology: unique(rows.map((s) => s.design)),
          indexed_mechanisms: unique(rows.map((s) => s.mechanism)),
          study_context:
            rows[0].url === "https://doi.org/10.1248/bpb.26.1685"
              ? "The external audit uses ten flavonoids from the human cultured mast-cell tryptase-release column in Table 1. IC50 values are in µM; greater-than signs indicate lower bounds."
              : null,
          findings: rows,
        },
        citations: rows.map(studyCite),
        evidence_settings: unique(rows.map(studySetting)),
        limitations: [
          "Methods reflect the indexed study design. Read the linked source for inclusion criteria, controls and full analyses.",
          ...unique(
            rows
              .filter((s) => s.type === "In vitro")
              .map(
                () =>
                  "Cell results apply to the specified assay and do not establish a clinical outcome.",
              ),
          ),
        ],
      };
    },
  ),
  get_evidence_summary: tool(
    "Assess a named compound against a specified research claim. Separate supporting, conflicting and unassessed findings.",
    claim,
    (c, a) => evidenceFor(c, requireRecord(c, a.name), a.hypothesis),
  ),
  search_clinical_trials: tool(
    "Search ClinicalTrials.gov for registered studies and interventions. Uses a dated local subset if the registry is unavailable.",
    {
      query: term,
      limit,
      status: z
        .enum([
          "RECRUITING",
          "NOT_YET_RECRUITING",
          "ACTIVE_NOT_RECRUITING",
          "COMPLETED",
          "TERMINATED",
          "WITHDRAWN",
          "SUSPENDED",
          "ENROLLING_BY_INVITATION",
          "UNKNOWN",
          "AVAILABLE",
          "NO_LONGER_AVAILABLE",
          "APPROVED_FOR_MARKETING",
          "TEMPORARILY_NOT_AVAILABLE",
        ])
        .optional(),
    },
    (c, a) => trials(c.index, a),
    true,
  ),
  get_evidence_gaps: tool(
    "Identify unanswered questions in the indexed compound evidence and its experimental coverage.",
    claim,
    (c, a) => {
      const r = requireRecord(c, a.name),
        result = evidenceFor(c, r, a.hypothesis);
      return {
        ...result,
        data: {
          compound: r.name,
          hypothesis: result.data.hypothesis,
          gaps: result.data.gaps,
          mechanism_specific_criteria: r.criteria,
        },
        model_applicability: applicability(r),
      };
    },
  ),
  list_pathways: tool(
    "List all curated pathway maps with their references.",
    {},
    (c) => ({
      data: {
        items: Object.entries(c.data.pathways).map(([name, p]) => ({
          name,
          url: pathwayUrl(name),
          annotation: p[5],
          reference: p[4],
        })),
      },
      citations: [source("Pathway Explorer", base + "/pathways/")],
    }),
  ),
  get_pathway: tool(
    "Retrieve the pathway steps, signaling mechanism, receptor or protein and references.",
    name,
    (c, a) => {
      const n = pathwayName(c.data, a.name);
      if (!n) throw new RangeError("Unknown pathway. Use list_pathways.");
      const p = c.data.pathways[n];
      return {
        data: {
          name: n,
          protein: p[1],
          annotation: p[5],
          mechanism: p[3],
          steps: p.slice(0, 3).map((label, i) => ({
            label,
            role: c.data.reading.pathwaySteps[n][i][0],
            description: c.data.reading.pathwaySteps[n][i][1],
          })),
        },
        citations: [source("Pathway source", p[4]), source(n, pathwayUrl(n))],
        limitations: ["This map summarizes selected signaling events."],
      };
    },
  ),
  get_target: tool(
    "Look up a catalog molecular target by gene symbol, protein name or common alias.",
    name,
    (c, a) => {
      const query = canonical(a.name),
        entry = Object.entries(c.index.targets).find(
          ([id, t]) =>
            id === query ||
            t.name.toLowerCase() === a.name.toLowerCase() ||
            t.uniprot === query,
        );
      if (!entry) throw new RangeError("Unknown catalog target.");
      const [id, t] = entry,
        n = pathwayName(c.data, id);
      return {
        data: {
          symbol: id,
          ...t,
          biological_role: roles[id],
          pathway: n ? pathwayUrl(n) : null,
        },
        citations: [
          source(
            t.name,
            "https://www.uniprot.org/uniprotkb/" + t.uniprot + "/entry",
          ),
        ],
        limitations: [
          "A protein annotation does not establish engagement by a specific compound.",
        ],
      };
    },
  ),
  get_trigger_mechanism: tool(
    "Look up curated trigger–mechanism relationships by trigger or receptor; omit query to list coverage.",
    { query: term.optional() },
    (c, a) => {
      const q = a.query?.toLowerCase() || "",
        items = c.index.triggers.filter((t) =>
          [t.id, ...t.names].some((n) => n.toLowerCase().includes(q)),
        );
      return {
        data: { items },
        evidence_settings: unique(items.map((t) => t.setting)),
        citations: items.map((t) => source(t.id, t.url)),
        limitations: [
          "Coverage is restricted to referenced relationships. It cannot identify an individual's trigger.",
        ],
      };
    },
  ),
  run_screen: tool(
    "Execute the Discovery Laboratory ranking over published structures and predictions.",
    { ...screen, similarity_weight: weight.default(0.75) },
    (c, a) => {
      const rows = rankScreen(
        c.data.compounds,
        a.target,
        a.pool,
        a.scope,
        a.similarity_weight,
      );
      return {
        ...screenMeta(a),
        data: {
          parameters: a,
          eligible: rows.length,
          items: rows.slice(0, a.limit),
        },
      };
    },
  ),
  run_sensitivity_analysis: tool(
    "Re-rank the same eligible cohort under two weights and compare matched ranks and scores.",
    {
      ...screen,
      baseline_weight: weight.default(0.75),
      alternative_weight: weight.default(0.25),
    },
    (c, a) => {
      const run = (w) =>
        rankScreen(c.data.compounds, a.target, a.pool, a.scope, w);
      const first = run(a.baseline_weight),
        second = run(a.alternative_weight),
        eligible = new Set(second.map((r) => r.name)),
        baseline = first.filter((r) => eligible.has(r.name)),
        old = new Map(
          baseline.map((r, i) => [r.name, { rank: i + 1, score: r.score }]),
        );
      const changes = second
        .filter((r) => old.has(r.name))
        .map((r, i) => ({
          name: r.name,
          original_rank: old.get(r.name).rank,
          new_rank: i + 1,
          ranks_gained: old.get(r.name).rank - i - 1,
          original_score: old.get(r.name).score,
          new_score: r.score,
        }));
      return {
        ...screenMeta(a),
        data: {
          parameters: a,
          baseline_eligible: first.length,
          alternative_eligible: second.length,
          common_cohort: changes.length,
          items: changes.slice(0, a.limit),
        },
        limitations: [
          "Ranks are recomputed within the intersection of both eligible pools. Positive ranks_gained means moving upward. This analysis varies the two Discovery Laboratory terms.",
        ],
      };
    },
  ),
  get_validation_results: tool(
    "Retrieve published classifier benchmarks, the negative external result and pilot replication status.",
    {},
    (c) => ({
      data: {
        experiment: "EXP-027",
        internal: c.index.benchmarks,
        external: {
          n: c.index.external.length,
          positives: c.index.external.filter((r) => r.active_at_10uM === "1")
            .length,
          roc_auc: 0,
          average_precision: 0.156,
          negative_finding: "Both actives ranked below all eight inactives.",
        },
        replication:
          "No independent replication of the preregistered OpenMCAS pilot has been deposited.",
      },
      model_applicability: {
        assay: "Mixed mast-cell activity labels",
        individual_prediction_intervals: null,
      },
      citations: [
        source("Validation report", validation),
        source("External panel", "https://doi.org/10.1248/bpb.26.1685"),
        source("Pilot registry", base + "/registry/"),
      ],
      evidence_settings: ["Computational", "In vitro"],
      limitations: [
        "Internal values are means across five folds. The external panel contains ten compounds in one chemical series.",
      ],
    }),
  ),
  generate_research_hypothesis: tool(
    "Construct a falsifiable research hypothesis from a catalog annotation and its mechanism-specific criteria.",
    name,
    (c, a) => {
      const r = requireRecord(c, a.name),
        curated = r.criteria.filter((x) => !x.includes("yet to be curated"));
      const hypothesis = predictedEndpoint(r, curated);
      return {
        data: {
          compound: r.name,
          hypothesis,
          proposed_mechanism: r.mechanism || r.target || null,
          falsification_criteria: curated,
          basis: r.studies.map((s) => studyRow(c.index, s)),
          status: hypothesis
            ? "candidate_hypothesis"
            : "insufficient_mechanism_specific_basis",
        },
        ...modelNotes(r),
        limitations: [
          "Hypotheses are derived from curated mechanism–endpoint relationships. An unsupported direction or clinical effect is not inferred.",
        ],
      };
    },
  ),
  define_term: tool(
    "Retrieve both plain-English and scientific definitions for an atlas glossary term.",
    { term },
    (c, a) => {
      const n = Object.keys(c.index.scientific).find(
        (x) => x.toLowerCase() === a.term.toLowerCase(),
      );
      if (!n) throw new RangeError("Unknown glossary term.");
      return {
        data: {
          term: n,
          plain_english: c.data.reading.glossary[n],
          scientific: c.index.scientific[n],
        },
        citations: [
          source(
            "OpenMCAS glossary",
            base + "/glossary/#" + c.data.reading.termIds[n],
          ),
          source(
            "Technical glossary",
            repo + "data/mcp/glossary-scientific.json",
          ),
        ],
      };
    },
  ),
};
const roles = {
  MRGPRX2:
    "Ligand-sensitive GPCR implicated in IgE-independent mast-cell activation.",
  KIT: "Stem cell factor receptor supporting mast-cell growth and survival.",
  FCER1A: "IgE-binding alpha subunit of the high-affinity IgE receptor.",
  SYK: "Tyrosine kinase transmitting signals from activated immunoreceptors.",
  BTK: "Cytoplasmic kinase involved in immune receptor signaling.",
  KEAP1: "Adaptor involved in NRF2 turnover and cellular stress sensing.",
  NFE2L2:
    "Transcription factor regulating cellular responses to electrophilic and oxidative stress.",
  HRH1: "Histamine receptor mediating responses including sensory and vascular signaling.",
  HRH2: "Histamine receptor involved in gastric acid secretion and other tissue responses.",
  HRH3: "Histamine receptor that regulates neurotransmitter release.",
  HRH4: "Histamine receptor involved in signaling in immune cells.",
  CYSLTR1:
    "Receptor for cysteinyl leukotrienes involved in inflammatory signaling.",
  TPSAB1: "Encodes mast-cell tryptase, a granule-associated protease.",
  GLP1R:
    "Peptide hormone receptor involved in glucose-dependent insulin secretion.",
  TLR4: "Pattern-recognition receptor involved in innate immune signaling.",
  CNR2: "Cannabinoid receptor expressed in immune and other cells.",
  PTGS2: "Cyclooxygenase enzyme catalyzing steps in prostanoid biosynthesis.",
};
function screenMeta(a) {
  return {
    evidence_settings: ["Computational"],
    citations: [
      source("Discovery Laboratory", base + "/lab/"),
      source("Validation report", validation),
    ],
    model_applicability: { domain_filter: a.scope, individual_intervals: null },
    limitations: [
      "Scores combine ligand resemblance with a mixed-assay model and do not demonstrate binding, activity direction or clinical benefit.",
    ],
  };
}

export const outputSchema = z.toJSONSchema(envelopeSchema);
const manifest = Object.entries(tools).map(([name, t]) => ({
  name,
  description: t.description,
  inputSchema: z.toJSONSchema(t.input),
  outputSchema,
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: t.external,
  },
}));
export function researchServer(loadContext) {
  const server = new Server(
    { name: "openmcas-catalog", version: "2.0.0" },
    {
      capabilities: { tools: {} },
      instructions:
        "Every tool returns the OpenMCAS research envelope. Clinical validation refers to OpenMCAS research claims. Evidence quality is null unless graded.",
    },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: manifest,
  }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    let index,
      fields,
      isError = false;
    try {
      const t = Object.hasOwn(tools, params.name) ? tools[params.name] : null;
      if (!t) throw new RangeError("Unknown OpenMCAS tool.");
      const parsed = t.input.safeParse(params.arguments ?? {});
      if (!parsed.success)
        throw new RangeError(
          parsed.error.issues
            .map((i) => i.path.join(".") + ": " + i.message)
            .join("; "),
        );
      const ctx = await loadContext();
      index = ctx.index;
      fields = await t.run(ctx, parsed.data);
    } catch (error) {
      isError = true;
      fields = {
        data: {
          error:
            error instanceof RangeError
              ? "invalid_input"
              : "source_unavailable",
          message:
            error instanceof RangeError
              ? error.message
              : "The requested research source is unavailable. Retry later.",
        },
        limitations: ["This call did not produce research results."],
      };
    }
    const result = envelope(index, fields);
    return {
      isError,
      structuredContent: result,
      content: [{ type: "text", text: JSON.stringify(result) }],
    };
  });
  return server;
}
