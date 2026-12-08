"""Refresh the portable structure fingerprint cache with the project's RDKit environment."""

import hashlib
import json
from build_research_site import ROOT, build, rows
from rdkit import Chem, rdBase
from rdkit.Chem import rdFingerprintGenerator

if __name__ == "__main__":
    library = {
        r["name"]: r["canonical_smiles"] for r in rows("data/compounds/MCAS_Compound_Library_v1.csv")
    }
    generator = rdFingerprintGenerator.GetMorganGenerator(radius=2, fpSize=2048)
    bits = {}
    for r in build()["compounds"]:
        smiles = r["raw"].get("smiles") or library.get(r["name"])
        if not smiles or r["identity"] or r["raw"].get("biologic_flag", "").lower() == "true":
            continue
        mol = Chem.MolFromSmiles(smiles)
        if mol is not None:
            bits[hashlib.sha256(smiles.encode()).hexdigest()] = list(
                generator.GetFingerprint(mol).GetOnBits()
            )
    result = dict(rdkit=rdBase.rdkitVersion, fingerprints=bits)
    (ROOT / "data/mcp/fingerprints.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
