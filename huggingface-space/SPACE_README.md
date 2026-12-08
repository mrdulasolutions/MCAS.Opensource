---
title: OpenMCAS Hypothesis Browser
emoji: 🧬
colorFrom: green
colorTo: blue
sdk: streamlit
sdk_version: 1.50.0
app_file: app.py
pinned: false
license: mit
short_description: "Open MCAS/MCAD hypothesis browser with audits + why."
hf_oauth: false
preload_from_hub: []
tags:
  - mcas
  - mcad
  - mast-cell-activation-syndrome
  - drug-discovery
  - cheminformatics
  - sulforaphane
  - keap1
  - open-science
---

# OpenMCAS — Hypothesis Browser (v0.2)

> ⚠️ **Not medical advice.** Research / hypothesis-generation only. Not a substitute for clinical care. Do not self-treat. Full disclaimer: [docs/disclaimers.md](https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/docs/disclaimers.md).

[Standalone research platform](https://openmcas.org) · [Compare compounds](https://openmcas.org/compounds/) · [Patient guide](https://openmcas.org/patients/)

For programmatic access, the atlas publishes a [full Markdown catalog](https://openmcas.org/llms-full.txt), [versioned datasets](https://openmcas.org/datasets/), [a live API explorer with copyable REST, MCP and A2A commands](https://openmcas.org/integrations/) and a [read-only agent manifest](https://openmcas.org/.well-known/agents.json).

The composite score ranks research hypotheses. It is not a probability of effectiveness.

This Space is a read-only browser for the [**OpenMCAS** open hypothesis engine](https://github.com/mrdulasolutions/MCAS.Opensource) — an MIT-licensed pipeline that ranks compounds (pharma + herbs + supplements + AI-generated analogs) for MCAS / MCAD **rescue**, **maintenance**, and **Disease Modification Hypotheses** research categories.

## MRGPRX2 and peptides

Open the **MRGPRX2 & peptides** tab for the PSB-172656, QWF and lomitapide scores, the EVO756 structure status, six additional antagonists, and the peptide guide. [Screen report and data](https://huggingface.co/spaces/MRDula/openmcas-browser/tree/main/outputs/three_candidate_screen) · [Peptide guide](https://huggingface.co/spaces/MRDula/openmcas-browser/blob/main/data/compounds/README.md#peptides-and-mrgprx2)

## What you can do here (v0.2)

- Browse **top-candidate cards** with a one-line “why this ranked”.
- Open **Drivers + Falsify me** on any compound (plain English, not just JSON).
- Filter by source (library vs AI-generated), evidence level, warhead, or name/mechanism.
- Read the **honest recovery curve** (@5 / @10 / @20 / @50) — coarse recovery@20 is strong; strict @5/@10 are weak and we show that.
- Inspect **negative-control precision@10** (unrelated drugs should stay out of every top-10).
- Deep-dive ADMET, ChEMBL pIC50, mast-cell assay activity scores and similarity-domain flags, KEAP1 Vina, C151 adduct scores.
- Browse targets, triggers, and injury-mechanism tables.

## Current headline numbers (committed artifacts)

- Library anchors: **118**
- Known-actives set: **52** → recovery@20 **84.6%** · @10 **25%** · @5 **7.7%** (EXP-024)
- Negative controls: **117** → precision@10 **100%**
- In the Disease Modification Hypotheses ranking, removing KEAP1 and seed-dependent terms moved sulforaphane from first to sixth. [Ablation](https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/experiments/EXP-026-keap1-ablation.md)
- Mean mast-cell ROC AUC was 0.916 on random folds and 0.653 on publication holdouts. The ten-compound external panel failed. [Validation](https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/experiments/EXP-027-generalization.md)
- Also: BTB Cys-151 docking (EXP-023), novelty/Enamine tags (EXP-025)

## What this Space is NOT

- Not a hosted compute endpoint. It serves **pre-computed** predictions only.
  Re-running the pipeline happens in the [GitHub repo](https://github.com/mrdulasolutions/MCAS.Opensource); the Space refreshes whenever new outputs are pushed.
- Not a clinical decision tool. Every value is a research hypothesis, not a recommendation.
- Not wet-lab validation. In-silico only until a partner runs the preregistered assays.

## Provider

**MR Dula Medical** (a DBA of MR Dula Enterprise, LLC), Raleigh, NC, USA.
Independent open-research project. MIT license. No pharma affiliation, no patents, no paywalls.

## Source

- Code + data: https://github.com/mrdulasolutions/MCAS.Opensource
- Documentation: https://github.com/mrdulasolutions/MCAS.Opensource#readme
- Agent Card (Agent2Agent protocol): https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/AGENT_CARD.md
- Contribute: https://github.com/mrdulasolutions/MCAS.Opensource/issues/new/choose
