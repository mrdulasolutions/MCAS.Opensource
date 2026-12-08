"""Shared research context for the Streamlit demo and the public site."""
import csv
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CATEGORIES = {"remission": "Disease Modification Hypotheses", "rescue": "Rescue", "maintenance": "Maintenance"}
SCORE_NOTE = "The composite score ranks research hypotheses. It is not a probability of effectiveness."
IDENTITY_HOLD: dict[str, str] = {}
STRUCTURE_CORRECTIONS = {
    "Avapritinib": "Verified against PubChem CID 118023034 and ChEMBL4204794. The corrected structure appears in the KIT model's training data."
}

SOURCE = "https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/"


def record_slug(name):
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub("[^a-z0-9]+", "-", ascii_name.lower()).strip("-")


def rows(path):
    with (ROOT / path).open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def study_records():
    studies = json.loads((ROOT / "data/research/studies.json").read_text())
    for r in rows("data/benchmarks/mast_cell_validation/external_hcmc.csv"):
        studies.append(dict(compound=r["compound"], mechanism="Degranulation", type="In vitro",
                            design="Human cultured mast cells, Table 1",
                            plainFinding=(f"In this cell test, {r['ic50_uM']} micromoles per liter cut the release of tryptase in half."
                                          if r["relation"] == "=" else f"The test needed more than {r['ic50_uM']} micromoles per liter to cut tryptase release in half."),
                            finding=f"Tryptase-release inhibition IC50 {r['relation']} {r['ic50_uM']} µM.",
                            url="https://doi.org/" + r["doi"]))
    return studies


def evidence_types(name, studies, scored):
    types = {s["type"] for s in studies if s["compound"] == name}
    if scored:
        types.add("Computational")
    return ", ".join(sorted(types)) or "Evidence type not yet indexed"


def falsification(name, target, mechanism):
    """Match a proposed mechanism to its own readout, independent of rank."""
    t = str(target).upper()
    m = str(mechanism).lower()
    criteria = []
    if t.startswith("HRH1") and ("antagon" in m or "antihist" in m):
        criteria.append("H1 antagonism would be challenged if histamine-evoked H1 signaling remained intact despite verified exposure and a working reference antagonist.")
    if t.startswith("HRH2"):
        criteria.append("H2 antagonism would be challenged if histamine-evoked H2 signaling persisted in a controlled H2 functional assay.")
    if t.startswith("CYSLTR1"):
        criteria.append("The antagonist hypothesis predicts reduced leukotriene D4–evoked CysLT1 signaling. An unchanged response with working controls challenges it.")
    if t.startswith("KIT"):
        criteria.append("The KIT inhibition hypothesis predicts reduced KIT phosphorylation in the specified KIT genotype. Persistent signaling with verified exposure challenges it.")
    if "KEAP1" in t or "NRF2" in t or "sulforaphane-class hypothesis" in m:
        criteria.append("The NRF2 hypothesis predicts induction of NRF2-responsive genes. An unchanged response at confirmed, non-cytotoxic exposure with a working positive control challenges this pathway claim.")
    if t == "MRGPRX2" and name != "Lomitapide":
        criteria.append("The MRGPRX2 antagonist hypothesis predicts reduced agonist-evoked receptor signaling. An unchanged response with a working antagonist control challenges this hypothesis for that agonist.")
    if "SYK" in t:
        criteria.append("The SYK pathway hypothesis predicts reduced signaling through SYK substrates after receptor stimulation. Preserved signaling challenges that pathway claim.")
    if name in {"Cromolyn sodium", "Ketotifen", "Luteolin", "Apigenin"}:
        criteria.append("The proposed stabilization effect predicts reduced stimulus-evoked mediator release in viable mast cells. Unchanged release challenges that effect for the tested stimulus.")
    if name == "Omalizumab":
        criteria.append("The anti-IgE mechanism predicts binding of free IgE and reduced availability for FcεRI. Failure to bind under controlled conditions challenges that mechanism.")
    return criteria or ["A directional, compound-specific test has yet to be curated for this entry."]
