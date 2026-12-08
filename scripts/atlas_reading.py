"""Reader-facing catalog context and reproducible release metadata."""

import gzip
import hashlib
import json
from html import escape

from research_catalog import ROOT, record_slug

PLAIN_SECTIONS = {
    "home": "Explore what researchers know about mast cells, the immune cells that can release histamine. Look up a compound to see what was tested and where the evidence comes from.",
    "compounds": "Compare compounds and see which findings come from people, cells or computer models.",
    "pathways": "Follow a signal through a cell. Choose a pathway, then select a step to learn what happens there.",
    "evidence": "Read each finding with its study design, results and a link to the original source.",
    "lab": "Adjust a computer screen to see how the weight given to structural similarity changes the ranking.",
    "registry": "Review validation studies, corrections and negative results before interpreting a prediction.",
    "patients": "Use this guide to read a research finding. Start with what was tested, who or what took part, and what the study found.",
}


def plain_summary(r, studies):
    name = r["name"]
    findings = [s for s in studies if s["compound"] == name]
    specific = {
        "Cetirizine": "Cetirizine blocks one way the body senses histamine. In a study of people with long-lasting hives, it helped reduce itching and hives.",
        "EVO756": "Researchers are testing whether EVO756 can block MRGPRX2. Its sponsor reported an effect in human mast cells grown in the lab. The atlas lacks a verified structure for scoring it.",
        "Avapritinib": "Avapritinib targets KIT, a protein that helps cells grow. The atlas corrected the compound’s structure and ran the models again. Its structure falls outside the usual range for the mast cell model.",
        "PSB-172656": "PSB-172656 reduced the release of stored chemicals in tests on human skin mast cells. Researchers also tested it in mice, whose receptor differs from the one in people.",
        "QWF": "QWF is a short chain of amino acids that researchers changed for testing. In cell studies, its effect on the receptor depended on the signal used.",
        "Curcumin": "Curcumin has computer estimates for several effects. One model flags possible effects on a protein that helps control heart rhythm. These estimates alone cannot tell us whether it is safe in people.",
    }
    if name in specific:
        return specific[name]
    if r["source"] == "Generated analog":
        scores = {target: score for target, score in r["similarities"].items() if score is not None}
        match = ""
        if scores:
            target = max(scores, key=scores.get)
            reference = r["raw"].get("ref_" + target, "").split(" (CID")[0]
            if reference:
                match = f" Of the reference molecules in the screen, {reference} was a closest structural match."
        return f"{name} is a computer-designed molecule.{match} A similar structure cannot tell us whether it has the same effect in a person."
    target = r["target"]
    if "MRGPRX2" in target:
        opening = f"Researchers are studying {name} in connection with MRGPRX2. This receptor can make mast cells release stored chemicals."
    elif "HRH1" in target:
        opening = f"The atlas links {name} to the H1 receptor, one way cells sense histamine."
    elif "KEAP1" in target or "NRF2" in target.upper():
        opening = f"The atlas links {name} to the way cells defend themselves against chemical stress."
    elif target and target != "—":
        opening = f"Researchers are studying {name}. The record lists {target} as a possible link to how it works."
    else:
        opening = f"The atlas includes {name} so researchers can compare it with other compounds."
    settings = {s["type"] for s in findings}
    if "Human clinical" in settings:
        return (
            opening
            + " This record includes evidence from people or medicine labeling. Check the source for the condition it covers."
        )
    if "In vitro" in settings:
        return (
            opening
            + " This record includes tests in the lab. These results alone cannot show whether it helps people with MCAS."
        )
    return opening + " This record has no indexed study showing a benefit in people with MCAS."


def reading_data():
    def read(name):
        return json.loads((ROOT / "site" / name).read_text())

    terms = read("glossary.json")
    return {
        "glossary": terms,
        "termIds": {term: record_slug(term) for term in terms},
        "pathwaySteps": read("pathway-reading.json"),
        "sections": PLAIN_SECTIONS,
    }


def release_manifests():
    return [
        json.loads(path.read_text())
        for path in sorted((ROOT / "data/releases").glob("*/manifest.json"), reverse=True)
    ]


def export_releases(dest):
    manifests = release_manifests()
    for m in manifests:
        raw = gzip.decompress((ROOT / "data/releases" / m["version"] / "research.json.gz").read_bytes())
        if hashlib.sha256(raw).hexdigest() != m["sha256"] or len(raw) != m["bytes"]:
            raise ValueError(f"Release checksum mismatch for {m['version']}")
        directory = dest / "datasets" / m["version"]
        directory.mkdir(parents=True, exist_ok=True)
        (directory / "research.json").write_bytes(raw)
        (directory / "manifest.json").write_text(json.dumps(m, indent=2) + "\n")
    (dest / "datasets/releases.json").write_text(json.dumps(manifests, indent=2) + "\n")


def additional_pages(pages, Page, data):
    reading = data["reading"]
    glossary = pages["/glossary/"] = Page(
        "/glossary/", "Glossary", "Look up the words used in mast cell research."
    )
    for term, definition in sorted(reading["glossary"].items(), key=lambda x: x[0].casefold()):
        glossary.html.append(
            f'<section id="{record_slug(term)}"><h2>{escape(term)}</h2><p>{escape(definition)}</p></section>'
        )
        glossary.md.extend(["## " + term, definition])
    glossary.links(
        [
            (
                "National Cancer Institute dictionary",
                "https://www.cancer.gov/publications/dictionaries/cancer-terms",
            ),
            ("Pathway references", "/pathways/"),
        ]
    )
    index = pages["/datasets/"] = Page(
        "/datasets/",
        "Dataset releases",
        "Download a fixed version of the atlas and cite the exact data used in your analysis.",
    )
    for m in release_manifests():
        v = m["version"]
        path = f"/datasets/{v}/"
        page = pages[path] = Page(
            path,
            "Research catalog " + v,
            "A frozen copy of the compound records, pathway annotations, findings and model sensitivity analysis.",
        )
        index.links([(page.title, path)])
        page.heading("Cite this version")
        page.paragraph(
            ", ".join(m["creators"])
            + f". ({m['date']}). {m['title']} (version {v}). "
            + (f"https://doi.org/{m['doi']}" if m["doi"] else m["url"])
        )
        page.paragraph(
            "Version DOI: "
            + (m["doi"] or "Awaiting Zenodo registration. Use the version URL to cite this release.")
        )
        page.links(
            [
                ("Download research.json", path + "research.json"),
                ("Release manifest", path + "manifest.json"),
                (
                    "Source commit",
                    "https://github.com/mrdulasolutions/MCAS.Opensource/tree/" + m["sourceCommit"],
                ),
            ]
        )
        page.paragraph("SHA-256 of research.json: " + m["sha256"])
        if m["doi"]:
            page.links([("Zenodo dataset DOI", "https://doi.org/" + m["doi"])])
    hub = pages["/integrations/"] = Page(
        "/integrations/",
        "Public API and agent access",
        "Read published OpenMCAS records from software. All three interfaces are public and read-only.",
    )
    hub.heading("Public API v1")
    hub.paragraph(
        "Search compounds with GET /api/v1/compounds?q=KIT. Use limit (1–100) and offset for paging. Fetch the full record by slug, or filter the evidence collection by compound name."
    )
    hub.links(
        [
            ("Search KIT", "/api/v1/compounds?q=KIT"),
            ("EVO756 record", "/api/v1/compounds/evo756"),
            ("Indexed studies", "/api/v1/evidence"),
            ("Pathways", "/api/v1/pathways"),
            ("OpenAPI specification", "/openapi.json"),
            ("Dataset versions", "/datasets/"),
        ]
    )
    hub.heading("Model Context Protocol")
    hub.paragraph(
        "Connect a Streamable HTTP MCP client to https://openmcas.org/mcp. The server provides 20 research tools. Each returns data, citations, evidence settings, limitations, applicability and provenance in a common response."
    )
    hub.links(
        [
            (
                "All 20 tools and response fields",
                "https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/docs/public-interfaces.md#mcp",
            ),
            ("MCP response JSON Schema", "/api/v1/mcp-response-schema"),
        ]
    )
    hub.heading("Agent2Agent")
    hub.paragraph(
        "Send a JSON-RPC SendMessage request to https://openmcas.org/a2a with A2A-Version: 1.0. Supply a ROLE_USER text message with a messageId and a compound name or target. The agent returns a direct text reply."
    )
    hub.links(
        [
            ("Agent card", "/.well-known/agent-card.json"),
            (
                "Client examples",
                "https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/docs/public-interfaces.md",
            ),
        ]
    )
