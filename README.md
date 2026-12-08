# OpenMCAS

**Open science. Transparent discovery. Better answers for mast cell disease.**

An independent, open-source computational research platform dedicated to understanding mast cell disorders and discovering potential therapeutic pathways.

[Explore OpenMCAS](https://openmcas.org) · [Patient guide](https://openmcas.org/#patients) · [Hugging Face demo](https://huggingface.co/spaces/MRDula/openmcas-browser)

The composite score ranks research hypotheses. It is not a probability of effectiveness. The Evidence Explorer identifies the study setting and measured outcome for each indexed finding.

[![License: MIT](docs/badges/license.svg)](LICENSE)
[![Validate SMILES](https://github.com/mrdulasolutions/MCAS.Opensource/actions/workflows/validate.yml/badge.svg)](https://github.com/mrdulasolutions/MCAS.Opensource/actions/workflows/validate.yml)
[![Sync HF Space](https://github.com/mrdulasolutions/MCAS.Opensource/actions/workflows/sync-hf-space.yml/badge.svg)](https://github.com/mrdulasolutions/MCAS.Opensource/actions/workflows/sync-hf-space.yml)
[![Experiments](docs/badges/experiments.svg)](experiments/)
[![Publication-holdout ROC AUC](docs/badges/mast-cell-predictor.svg)](experiments/EXP-027-generalization.md)
[![ChEMBL records](docs/badges/chembl-records.svg)](experiments/EXP-011-chembl-bioassay-predictor.md)
[![Compounds](docs/badges/compounds.svg)](data/compounds/MCAS_Compound_Library_v1.csv)
[![Generated analogs](docs/badges/generated-analogs.svg)](outputs/reinvent_generated.csv)
[![Recovery@20](docs/badges/recovery-at-20.svg)](experiments/EXP-024-expanded-benchmarks-self-debias.md)
[![Recovery@10](docs/badges/recovery-at-10.svg)](experiments/EXP-024-expanded-benchmarks-self-debias.md)
[![Negative precision@10](docs/badges/negative-precision-at-10.svg)](experiments/EXP-024-expanded-benchmarks-self-debias.md)
[![Audit gates](docs/badges/audit-gates.svg)](scripts/check_audit_gates.py)
[![Min Spearman ρ](docs/badges/min-spearman.svg)](experiments/EXP-008-sensitivity-analysis.md)
[![KEAP1 Vina](docs/badges/keap1-vina.svg)](experiments/EXP-009-keap1-vina-docking.md)
[![Live viewer](docs/badges/live-viewer.svg)](https://huggingface.co/spaces/MRDula/openmcas-browser)
[![A2A Agent Card](docs/badges/agent-card.svg)](AGENT_CARD.md)

> ⚠️ **Not medical advice.** Hypothesis-generation tooling and in silico
> predictions for research and educational purposes only. Not a substitute
> for clinical care. Do not self-diagnose or self-treat MCAS, MCAD, or any
> other condition. Full text: [docs/disclaimers.md](docs/disclaimers.md).

## What this is, in one paragraph

A laptop-runnable, MIT-licensed pipeline that takes pharma drugs, herbs,
supplements, and AI-generated novel analogs, scores them against MCAS-relevant
targets (KEAP1 / MRGPRX2 / KIT / FcεRI / HRH1–4 / CYSLTR1 / BTK / GLP1R),
combines covalent-warhead chemistry with predicted toxicity endpoints, and produces
a transparent **composite ranking** across rescue, maintenance and disease modification hypotheses.

Avapritinib’s library and KIT reference structures were corrected and rescored. The mast-cell estimate is outside its applicability domain, and the KIT model includes training-set overlap. [Correction, source identities and results](experiments/avapritinib-correction.md)

The ranking has been audited in four ways:

1. **It finds what it should (coarse).** **52** held-out clinical mast-cell drugs blind-scored (EXP-024 expansion) → **84.6% recovery@20**, **25% recovery@10**, **7.7% recovery@5**. Self-similarity de-bias improved strict recovery@10 vs the pre-debias ~9.5% on the old 21-set. Read the full curve ([EXP-024](experiments/EXP-024-expanded-benchmarks-self-debias.md)).
2. **It rejects what it shouldn't.** **117** unrelated drugs → **100% precision@10** — none enter any category top-10 ([EXP-024](experiments/EXP-024-expanded-benchmarks-self-debias.md)).
3. **Rank sensitivity.** Removing the KEAP1 and sulforaphane terms changes the leader from sulforaphane to midostaurin in the same 169-candidate pool. Sulforaphane moves to sixth. [Ablation experiment](experiments/EXP-026-keap1-ablation.md)
4. **Predictor generalization.** Mean ROC AUC falls from 0.916 with random folds to 0.890 with scaffold folds and 0.653 with publication folds. On a separate ten-flavonoid human mast-cell panel the model ranked both actives below all eight inactives. [Validation and domain audit](experiments/EXP-027-generalization.md)

CI enforces floor gates via [`scripts/check_audit_gates.py`](scripts/check_audit_gates.py).

The [MRGPRX2 candidate screen](outputs/three_candidate_screen/README.md) compares three model predictions with published mast-cell assays. The [peptide guide](data/compounds/README.md#peptides-and-mrgprx2) covers chemical identity, antagonist evidence and challenge agents.

## Try it in your browser (no clone, no install)

🌐 **Live viewer:** **[huggingface.co/spaces/MRDula/openmcas-browser](https://huggingface.co/spaces/MRDula/openmcas-browser)** — public, MIT-licensed. Viewer **v0.2** adds top cards with one-line “why”, honest recovery@5/10/20 curves, negative-control table, and per-compound **falsify me** notes. Filter by mechanism / evidence / warhead; inspect ADMET + ChEMBL + mast-cell scores. (Self-host: [docs/deploying-the-viewer.md](docs/deploying-the-viewer.md).)

---

## 🧭 Start here — pick your door

| You are… | Go here |
|---|---|
| 🧍 **A patient or caregiver** | [audiences/for-patients.md](audiences/for-patients.md) |
| 🩺 **A clinician** | [audiences/for-clinicians.md](audiences/for-clinicians.md) |
| 🔬 **A researcher** | [audiences/for-researchers.md](audiences/for-researchers.md) |
| 🎓 **An academic lab** | [audiences/for-academia.md](audiences/for-academia.md) |
| 🤝 **A nonprofit / foundation** | [audiences/for-nonprofits.md](audiences/for-nonprofits.md) |
| 🏭 **Industry / pharma** | [audiences/for-industry.md](audiences/for-industry.md) |
| 💻 **A developer** | [audiences/for-developers.md](audiences/for-developers.md) |
| 📰 **Press / media** | [audiences/for-press.md](audiences/for-press.md) |

Or read the [FAQ](docs/faq.md) and [glossary](docs/glossary.md).

---

## What this is

A reproducible MIT-licensed pipeline that takes pharma drugs, herbs,
supplements, and AI-generated novel analogs and ranks them by their
plausibility as MCAS / MCAD candidates across three categories:

- **Rescue** — acute mediator blockade.
- **Maintenance** — daily stabilization.
- **Disease Modification Hypotheses** — compounds prioritized for studies of upstream pathways. Clinical disease modification and sustained remission require longitudinal patient evidence. [Outcome definitions](docs/glossary.md#outcomes-and-evidence)

Every prediction is published openly so any researcher can audit,
falsify, or extend it. No paywalls, no IP capture, no pharma gatekeeping.

---

## Live results

> 🤖 **Auto-generated artifacts.** The tables below — and the Top-10 tables in `hypotheses/{rescue,maintenance,remission}.md` — are produced by `scripts/rank_hypotheses.py` from the current library + generated analogs + target scores + warhead scores + ADMET QSAR. Each Top-10 carries a provenance line with timestamp + commit hash. **Re-running the script overwrites them.** Composite formula: [EXP-005](experiments/EXP-005-multi-objective-ranking.md). Audit: [EXP-006](experiments/EXP-006-known-actives-recovery.md).

### 🔴 Rescue top 5
| # | Compound | Class | Composite |
|---|---|---|---|
| 1 | Cetirizine | H1 antagonist (2nd-gen) | 0.576 |
| 2 | Hydroxyzine | H1 antagonist (1st-gen) | 0.570 |
| 3 | Fexofenadine | H1 antagonist (2nd-gen) | 0.522 |
| 4 | Loratadine | H1 antagonist (2nd-gen) | 0.516 |
| 5 | Famotidine | H2 antagonist | 0.513 |

[Full ranking →](hypotheses/rescue.md#top-ai-ranked-candidates)

### 🟡 Maintenance top 5
| # | Compound | Class | Composite |
|---|---|---|---|
| 1 | Curcumin | Polyphenol / Michael acceptor / Nrf2 | 0.644 |
| 2 | Rosmarinic acid | Polyphenol | 0.616 |
| 3 | Luteolin | Flavonoid (BBB-crossing) | 0.616 |
| 4 | Thymoquinone | Quinone (Nigella) | 0.598 |
| 5 | Baicalein | Flavone (Scutellaria) | 0.594 |

[Full ranking →](hypotheses/maintenance.md#top-ai-ranked-candidates)

### 🟢 Disease Modification Hypotheses — top 5 under the original weights
| # | Compound | Class | Composite |
|---|---|---|---|
| 1 | **Sulforaphane** | Natural ITC / KEAP1 covalent / Nrf2 | **0.725** |
| 2 | **Erucin** | Sulfide ITC (arugula) | 0.688 |
| 3 | Phenethyl-ITC | Natural ITC (watercress) / KEAP1 / HDAC | 0.665 |
| 4 | Iberin | Sulfoxide ITC (cabbage / broccoli) | 0.619 |
| 5 | Midostaurin | Multi-kinase (KIT/FLT3) | 0.572 |

> 🔄 Post EXP-023/024/025 (BTB docking + self-debias + novelty filter): SFN reclaims #1; near-duplicate `GEN_*` drop out of the top-5.

[Full ranking →](hypotheses/remission.md#top-ai-ranked-candidates)

---

## How it works

```mermaid
flowchart LR
  S[data/compounds/seeds.json] --> B[build_compound_library.py]
  B --> L[MCAS_Compound_Library_v1.csv]
  L --> G[generate_sfn_analogs.py]
  G --> A[outputs/reinvent_generated.csv]
  L --> W[score_warheads.py]
  A --> W
  L --> T[score_against_targets.py]
  A --> T
  L --> Q[run_qsar.py]
  A --> Q
  W --> R[rank_hypotheses.py]
  T --> R
  Q --> R
  R --> RR[outputs/ranked_*.csv]
  R --> H[hypotheses/*.md auto-updated]
```

Each script is documented as a [standardized experiment report](experiments/):

| ID | Experiment | Method |
|----|---|---|
| [EXP-001](experiments/EXP-001-sfn-seeded-analog-generation.md) | SFN-class analog generation | RDKit BRICS + bioisostere + warhead-graft, 7 ITC seeds |
| [EXP-002](experiments/EXP-002-ligand-based-target-screening.md) | Ligand-based virtual screening | Tanimoto vs curated references, 8 MCAS targets |
| [EXP-003](experiments/EXP-003-covalent-warhead-scoring.md) | Covalent-warhead SMARTS + KEAP1 pharmacophore | 13 reactive-group patterns |
| [EXP-004](experiments/EXP-004-admet-qsar.md) | ADMET QSAR | RandomForest on PyTDC tasks (hERG / AMES / BBB) — AUC 0.89–0.91 |
| [EXP-005](experiments/EXP-005-multi-objective-ranking.md) | Multi-objective ranking | Composite of evidence + target + warhead + safety + drug-likeness |
| [EXP-006](experiments/EXP-006-known-actives-recovery.md) | Known Actives Recovery benchmark | Blind scoring of 21 held-out clinical drugs — **100% recovery@20** |
| [EXP-007](experiments/EXP-007-negative-control-benchmark.md) | Negative-control benchmark | 20 unrelated drugs — **100% precision@10**, all correctly rejected |
| [EXP-008](experiments/EXP-008-sensitivity-analysis.md) | Sensitivity analysis | ±50% per-weight sweep — **min Spearman ρ = 0.93**, SFN #1 stable in 100% of perturbations |
| [EXP-009](experiments/EXP-009-keap1-vina-docking.md) | KEAP1 Vina docking + data-bug fix | Real AutoDock Vina docking on 4L7B; **every top-15 by ligand efficiency carries the ITC warhead**. Disclosed + fixed three wrong PubChem CIDs |
| [EXP-010](experiments/EXP-010-joint-perturbation-lhs.md) | Joint-perturbation Latin-hypercube weight sweep | 200-sample LHS — **Erucin leads the original disease modification ranking in 91.5% of samples**; ITC top-5 in its top-10 in ≥99% of samples |
| [EXP-011](experiments/EXP-011-chembl-bioassay-predictor.md) | ChEMBL bioassay pull + per-target activity predictors | **67,372 records across 11 MCAS targets**, CV R² 0.52–0.80 (median 0.69); integrated as +0.10 ChEMBL-validated potency bonus |
| [EXP-015](experiments/EXP-015-audit-retread.md) | Audit retread on post-ChEMBL composite | 3 of 4 audits held or tightened (precision@10 = 100%, min ρ tightened 0.933→0.946); disease modification candidate recovery regression diagnosed as benchmark-label issue, not composite failure |
| [EXP-016](experiments/EXP-016-mast-cell-predictor.md) | Mast-cell-specific bioassay predictor (β-hex / LAD2 / HMC-1 / histamine release) | **Random-fold ROC AUC 0.916 ± 0.019**. See EXP-027 for grouped and external tests. Luteolin 0.728, Midostaurin 0.840. +0.05 universal bonus across all categories |
| [EXP-012](experiments/EXP-012-covalent-c151-adduct.md) | Covalent KEAP1-C151 dithiocarbamate adduct proxy | MMFF94 reaction-energy proxy for the actual SFN mechanism; every ITC produces favorable adduct (ΔE −32 to −76 kcal/mol) |
| [EXP-013](experiments/EXP-013-rl-generation.md) | Iterative REINVENT-style generation | 4-iter generate-and-select; **265 candidates**; drug-like aromatic sulfonyl-ITCs emerge in iter 3 (QED 0.59-0.60) |
| [EXP-017](experiments/EXP-017-enamine-availability-check.md) | Procurement check for top generated SFN-class analogs | **20 / 25 (80%)** novel analogs pass the Enamine REAL Space envelope; vendor lookup URLs published. Wet-lab bridge ready. |
| [EXP-019](experiments/EXP-019-cannabinoids-and-terpenes.md) | Cannabinoid + terpene library expansion + CB2 (CNR2) target | 24 new compounds (CBD / CBG / Δ9-THC / PEA / β-caryophyllene / α-bisabolol / linalool / limonene / eucalyptol / ...); **PEA #9 in maintenance**; all audits hold |
| [EXP-020](experiments/EXP-020-flavonoids-polyphenols-cannabinoid-acids.md) | Flavonoid + Nrf2 polyphenol + cannabinoid-acid expansion | 29 new compounds (16 mast-cell flavonoids + 8 Nrf2 polyphenols/triterpenes + 5 cannabinoid acids). **CBDA #24 maintenance**, Xanthohumol #28 (Michael warhead), Fisetin #38. Audits hold; surfaced piceatannol-SYK + carnosic-acid-quinone target/warhead gaps |
| [EXP-021](experiments/EXP-021-new-compounds-syk-cox2-catechol.md) | SYK + COX-2 weighted + catechol covalent warhead + 9 new compounds (methylene blue, NAD+/NMN/NR, ivermectin, testosterone) | **Piceatannol #47 → #12** (SYK); **Luteolin #5 → #2** (catechol); **Baicalein into top-5**; **Carnosic acid #86 → #53** (catechol). recovery@10 *improved* 4.8% → 9.5% with audits intact. The three EXP-020 §10 gaps closed. |
| [EXP-022](experiments/EXP-022-sensitivity-lhs-rerun.md) | Joint-perturbation LHS over EXP-021 composite | 200 samples × 6 macro-weights. **Curcumin maintenance #1 in 100%** of samples (PTGS2 lift makes it immovable). **Combined SFN class (Erucin + Sulforaphane) lead the original disease modification ranking in 100%** (60/40 split — chemically interchangeable). Piceatannol new in top-10 in 47% of samples. Negative controls still rejected from every top-10. |

---

## Just browse the results (no install)

🌐 **Live Hugging Face Space:** **[huggingface.co/spaces/MRDula/openmcas-browser](https://huggingface.co/spaces/MRDula/openmcas-browser)** — read-only, public, refreshes when the pipeline reruns. Self-host recipe: [docs/deploying-the-viewer.md](docs/deploying-the-viewer.md).

Or locally:
```bash
pip install -r requirements-app.txt
streamlit run app.py
```

## Reproduce the whole thing in 3 minutes

```bash
git clone https://github.com/mrdulasolutions/MCAS.Opensource.git
cd MCAS.Opensource
python -m venv .venv && source .venv/bin/activate
pip install -e . PyTDC scikit-learn 'setuptools<81'

python scripts/build_compound_library.py
python scripts/validate_smiles.py
python scripts/generate_sfn_analogs.py
python scripts/score_warheads.py
python scripts/score_against_targets.py
python scripts/run_qsar.py
python scripts/rank_hypotheses.py
python scripts/benchmark_known_actives.py    # optional — held-out recovery audit
```

The `hypotheses/*.md` files will be re-populated with the latest top-10
tables. Diff against the existing ones to see what changed.

---

## Repo map

```
audiences/              Audience-segmented onramps (patients / clinicians / researchers / academia / nonprofits / industry / developers / press)
data/                   Curated compound library, injury mechanisms, triggers, targets
scripts/                The 7-script pipeline (build → generate → score → rank)
notebooks/              Same pipeline in Jupyter form (01–05)
experiments/            Standardized experiment reports (EXP-001 … EXP-005)
hypotheses/             Rescue / maintenance / disease modification hypotheses / injury / trigger hypothesis docs
outputs/                Pipeline outputs (rankings, predictions, generated analogs)
docs/                   Methods, disclaimers, wet-lab protocols, contributing, FAQ, glossary
.claude/skills/         Claude Code skill plugin for guided contribution
.github/                Issue templates (8 routes) + PR template + CI
```

---

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md) ·
[Add a compound](.github/ISSUE_TEMPLATE/compound_suggestion.md) ·
[Report a trigger](.github/ISSUE_TEMPLATE/trigger_report.md) ·
[Propose a hypothesis](.github/ISSUE_TEMPLATE/hypothesis_proposal.md) ·
[Academic collaboration](.github/ISSUE_TEMPLATE/academic_collaboration.md) ·
[Nonprofit partnership](.github/ISSUE_TEMPLATE/nonprofit_partnership.md) ·
[Wet-lab pre-registration](.github/ISSUE_TEMPLATE/wet_lab_preregistration.md)

Full guide: [docs/how_to_contribute.md](docs/how_to_contribute.md).

Or in [Claude Code](https://claude.ai/code), use one of the bundled skills:
`/openmcas-add-compound`, `/openmcas-report-trigger`,
`/openmcas-run-experiment`, `/openmcas-new-experiment-report`. See [.claude/README.md](.claude/README.md).

### Code of Conduct + governance

[CONTRIBUTING.md](CONTRIBUTING.md) ·
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) ·
[SECURITY.md](SECURITY.md) ·
[ROADMAP.md](ROADMAP.md) ·
[CONTACT.md](CONTACT.md) ·
[AGENT_CARD.md](AGENT_CARD.md)

### 📖 Wiki

Pharmacology primers, per-compound deep dives, and patient-friendly
explainers live in the [**OpenMCAS wiki**](https://github.com/mrdulasolutions/MCAS.Opensource/wiki):

- [Route of Administration](https://github.com/mrdulasolutions/MCAS.Opensource/wiki/Route-of-Administration) — why the same compound behaves very differently buccal vs. swallowed
- [Buccal Rescue Pharmacology](https://github.com/mrdulasolutions/MCAS.Opensource/wiki/Buccal-Rescue-Pharmacology) — what makes a compound fast through the oral mucosa
- [1st vs 2nd Gen Antihistamines](https://github.com/mrdulasolutions/MCAS.Opensource/wiki/First-vs-Second-Gen-Antihistamines) — the BBB / drowsiness / rescue-onset tradeoff
- [Diphenhydramine Deep Dive](https://github.com/mrdulasolutions/MCAS.Opensource/wiki/Diphenhydramine-Deep-Dive)

### 📣 Patient-reported response observations

Anonymous reports of what compound + route + dose pattern has worked
or hasn't worked are tracked via the [response observation issue template](.github/ISSUE_TEMPLATE/response_observation.md).
No PHI; pattern-level data only.

**Canonical example:** [issue #1 — Buccal diphenhydramine, ~10 min onset](https://github.com/mrdulasolutions/MCAS.Opensource/issues/1).
That issue is the reference for how to file a response observation: compound,
route, onset, what did not work, and no identifying detail. Match its shape.

### Agent2Agent (A2A) protocol

This project publishes an [A2A agent card](AGENT_CARD.md) describing its
10 skills (library search, compound add, trigger report, ligand-based
screening, warhead scoring, ADMET QSAR, SFN-class analog generation,
multi-objective ranking, experiment-report scaffolding, hypothesis
proposal). The canonical machine-readable manifest is at
[`.well-known/agent-card.json`](.well-known/agent-card.json) (also at
[`/.well-known/agent.json`](/.well-known/agent.json) for legacy clients
and [`/a2a.json`](a2a.json) at root).

---

## Limitations (read before citing)

- **Author-chosen weights.** The composite formula in [EXP-005](experiments/EXP-005-multi-objective-ranking.md) was set by hand, not learned. Sensitivity / LHS audits ([EXP-008](experiments/EXP-008-sensitivity-analysis.md), [EXP-022](experiments/EXP-022-sensitivity-lhs-rerun.md)) show rank order is stable, but weights are still author-chosen.
- **Ligand-based screening is the default target signal.** `score_*` files are Tanimoto similarities to curated reference ligands — early-triage, not pose prediction. KEAP1 Kelch Vina ([EXP-009](experiments/EXP-009-keap1-vina-docking.md)) is an enrichment, not a full multi-target docking campaign.
- **QSAR is RandomForest on Morgan FPs.** Strong baseline (validation AUC 0.89–0.91 on PyTDC) but graph nets can still improve. PR welcome.
- **No metabolism / interaction modeling.** CYP / GST / UGT effects (a real sulforaphane liability) remain open.
- **Reference-set self-similarity.** Anchors score ~1.0 against themselves; this **caps recovery@5/@10** ([EXP-006](experiments/EXP-006-known-actives-recovery.md)). Coarse recovery@20 is the headline success metric.
- **21-compound recovery set is small**; disease modification expected-set size is especially thin. Expansion is on the [roadmap](ROADMAP.md).
- **Generated tops can be near-duplicates of SFN/Erucin/Iberin.** Check `tanimoto_to_SFN` before treating `GEN_*` as novel scaffolds.
- **No human validation.** Every headline result is a *hypothesis*. Wet-lab is how this becomes evidence — see [audiences/for-academia.md](audiences/for-academia.md).

## Why this exists

MCAS / MCAD patients deserve better than symptom-by-symptom management.
We're publishing every hypothesis and prediction openly so that no finding
can be locked behind a patent. If a wet-lab validates a compound here,
the world gets it. If a wet-lab refutes one, the world gets that too.

## Who's behind it

**MR Dula Medical** (a DBA of **MR Dula Enterprise, LLC**), Raleigh, NC, USA.
Independent open-research project. Not affiliated with pharma, not VC-backed,
not currently a 501(c)(3). See [CONTACT.md](CONTACT.md) for all contact routes.

## Cite

See [CITATION.cff](CITATION.cff). Cite the repo + the commit hash you used.
Quarterly Zenodo DOI snapshots are on the [roadmap](ROADMAP.md).

## License

[MIT](LICENSE). Fork it, remix it, publish on bioRxiv, run wet-lab assays, build
better. Attribution appreciated, not required.

Not medical advice. [docs/disclaimers.md](docs/disclaimers.md).
