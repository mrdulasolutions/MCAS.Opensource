# Mast-cell validation sources

- `assay_documents.csv` maps the 347 assay IDs in the original input to their ChEMBL documents. `documents.csv` records identifiers and titles for all 103 source documents, including records without a DOI or PMID. Retrieved 2026-12-07 using the ChEMBL 37 assay and document endpoints, with the input IDs as filters. [ChEMBL data services](https://www.ebi.ac.uk/chembl/api/data/docs)
- `external_hcmc.csv` contains all ten entries in the HCMC/tryptase column of Shichijo et al., Table 1. Concentrations are micromolar. The relation column preserves the three lower bounds. PubChem CIDs identify the named flavonoids. Chemical identity matching in the audit ignores stereochemistry. [Original paper and table](https://doi.org/10.1248/bpb.26.1685)
- The fixed activity cutoff, exclusions and test results are documented in [EXP-027](../../../experiments/EXP-027-generalization.md).
