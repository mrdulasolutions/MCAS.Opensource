# Read the OpenMCAS catalog

The Cloudflare service provides public, read-only access to the research atlas. The live catalog can change after a correction. Use a [dataset release](https://openmcas.org/datasets/) when an analysis needs to be reproducible.

Try a live request, copy its cURL command or hand the configured request to an agent in the [API & MCP reference](https://openmcas.org/integrations/).

## HTTP API v1

```sh
curl 'https://openmcas.org/api/v1/compounds?q=MRGPRX2&limit=5'
curl https://openmcas.org/api/v1/compounds/evo756
curl 'https://openmcas.org/api/v1/evidence?compound=EVO756'
curl https://openmcas.org/api/v1/pathways
curl https://openmcas.org/api/v1/datasets
```

Lists of compounds and findings return `items`, `total`, `limit` and `offset`. A compound detail response includes the evidence settings, original source URLs, model applicability and interpretation. [OpenAPI specification](https://openmcas.org/openapi.json)

## MCP

Connect a Streamable HTTP client to `https://openmcas.org/mcp`. No key is required. Use `tools/list` for accepted parameters, ranges and output schemas.

| Tool | Example arguments | Result |
|---|---|---|
| `search_compounds` | `{"query":"KIT","limit":5}` | Matching records and evidence settings |
| `get_compound` | `{"name":"EVO756"}` | Complete record with source studies |
| `compare_compounds` | `{"names":["Cetirizine","Ketotifen"]}` | Side-by-side evidence, mechanism and model outputs |
| `get_compound_interactions` | `{"name":"Cetirizine"}` | Documented product interactions, contraindications and gaps |
| `get_similar_compounds` | `{"name":"Curcumin","limit":5}` | Nearest catalog structures by fingerprint Tanimoto similarity |
| `get_compound_pharmacokinetics` | `{"name":"Avapritinib"}` | Formulation-specific PK findings and missing measurements |
| `search_evidence` | `{"pathway":"MRGPRX2","setting":"In vitro"}` | Study IDs, designs, findings and original sources |
| `get_study` | `{"id":"10.1248/bpb.26.1685"}` | Methods and indexed findings grouped by publication |
| `get_evidence_summary` | `{"name":"Luteolin","hypothesis":"mast_cell_inhibition_at_10uM"}` | Supporting, conflicting and unassessed evidence for the selected claim |
| `search_clinical_trials` | `{"query":"EVO756","limit":3}` | Registry IDs, interventions, populations and study status |
| `get_evidence_gaps` | `{"name":"EVO756","hypothesis":"sustained_MCAS_remission"}` | Missing evidence and relevant falsification criteria |
| `list_pathways` | `{}` | Curated maps and source references |
| `get_pathway` | `{"name":"MRGPRX2"}` | Signaling steps and their biological context |
| `get_target` | `{"name":"HRH1"}` | Gene, protein, biological role and UniProt reference |
| `get_trigger_mechanism` | `{"query":"cold"}` | Referenced relationships and their scope |
| `run_screen` | `{"target":"KIT","similarity_weight":0.75}` | Discovery Laboratory rankings from published model outputs |
| `run_sensitivity_analysis` | `{"target":"KIT","baseline_weight":0.75,"alternative_weight":0.25}` | Changes in scores and ranks within the common eligible cohort |
| `get_validation_results` | `{}` | Random, scaffold, publication and external benchmarks and replication status |
| `generate_research_hypothesis` | `{"name":"Cetirizine"}` | A source-backed prediction and a criterion that could challenge it |
| `define_term` | `{"term":"IC50"}` | Plain-English and scientific definitions |

### Reading a response

Server version 2 returns the same envelope in `structuredContent` and as JSON in `content[0].text`. For clients upgrading from version 1, read the compound record from `structuredContent.data` or the search hits from `structuredContent.data.items`. All eleven fields are present on successful results, empty searches and tool-level errors. Errors also set MCP `isError` and include a code and message under `data`. Transport and protocol failures follow MCP. [Machine-readable JSON Schema](https://openmcas.org/api/v1/mcp-response-schema)

| Field | Interpretation |
|---|---|
| `data` | Tool-specific payload |
| `evidence_level` | Formal evidence grade, null when no grade has been assigned |
| `evidence_settings` | Observed settings, such as cell assays, human studies, labeling or computational modeling |
| `citations` | Source objects with `title` and `url` |
| `limitations` | Limits on coverage or interpretation |
| `conflicting_evidence` | Findings with source URLs that challenge the assessed claim. An empty list does not establish consensus. |
| `model_applicability` | Available prediction-domain or screening context, otherwise null |
| `dataset_version` | Content identifier for the deployed catalog and MCP index. Live external results have no fixed local version. Cite frozen numerical releases separately. |
| `last_updated` | Catalog source revision date, registry retrieval time, or product label date according to provenance |
| `clinical_validation` | `not_established` describes OpenMCAS research conclusions. A drug's approved indications are a separate question. |
| `research_only` | Always true |

Structure search compares available radius-2 Morgan fingerprints. A compound with unresolved chemistry returns a coverage gap. The trial search identifies its source and uses a dated, bounded local snapshot if ClinicalTrials.gov is unavailable. The label tools have reviewed summaries for cetirizine and avapritinib and otherwise look for a matching single-ingredient US product. Uncurated PK sections retain their source text. Missing values carry no inference about safety.

To refresh the portable fingerprint cache, run `python scripts/mcp_structures.py` in an RDKit environment. Use `python scripts/refresh_mcp_trials.py` to refresh the registry fallback, then rebuild and deploy the atlas. Verify the contracts with `node site/test-public.mjs https://openmcas.org`.

## A2A

Discover the [A2A 1.0 agent card](https://openmcas.org/.well-known/agent-card.json). Send a compound name for a record or a target for matching records. Each request receives a direct reply.

```sh
curl https://openmcas.org/a2a \
  -H 'Content-Type: application/json' -H 'A2A-Version: 1.0' \
  -d '{"jsonrpc":"2.0","id":1,"method":"SendMessage","params":{"message":{"messageId":"example-001","role":"ROLE_USER","parts":[{"text":"EVO756"}]}}'
```

## Archive a version

The [first archived catalog](https://doi.org/10.5281/zenodo.24961013) contains the numerical research snapshot before the atlas added its reading aids.

From a committed revision, run `python3 scripts/freeze_dataset.py YYYY-MM-DD.N` with a new release number. The files in `data/releases/<version>/` identify one frozen JSON export. Decompress `research.json.gz` and compare its SHA-256 with `manifest.json`. The version page displays the same hash, source revision and citation. Each new snapshot uses a new directory.

Run `python3 scripts/publish_dataset.py <version> --interactive` to stage and verify the file on Zenodo. It prompts for a Zenodo credential through hidden input or accepts `ZENODO_TOKEN`. Publication records the version DOI in the manifest. Commit that manifest and rebuild the site to publish the DOI. Keep a released snapshot’s contents fixed.

## Reading levels

The Plain English view targets US grades 7–9 for the homepage, 6–8 for patient education and 8–10 for compound summaries. Scientific evidence is written for readers around grades 12–16. Linked methods reports retain graduate-level detail, including model assumptions, validation results and equations. Check the plain text in context with its study setting, keep symbols and reported concentrations in the scientific view, and define specialized terms in the glossary. Readability scores are editorial checks. Understanding the material also depends on a reader’s familiarity with the topic.
