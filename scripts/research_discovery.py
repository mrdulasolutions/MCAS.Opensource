"""Publish the research atlas as linked HTML, Markdown and discovery documents."""

import json
from html import escape
from string import Template
from xml.etree import ElementTree as ET

from scripts.integration_reference import reference_page
from scripts.atlas_reading import additional_pages, release_manifests
from research_catalog import ROOT, SCORE_NOTE, SOURCE, record_slug

BASE = "https://openmcas.org"
REPO = SOURCE.removesuffix("/blob/main/")
SECTIONS = {
    "/": (
        "Mast cell research atlas",
        "OpenMCAS brings together computational screens, pathway annotations and published findings on mast cell disorders.",
    ),
    "/compounds/": (
        "Compound Explorer",
        "Browse the compound library, generated analogs and literature panel. Each record identifies its evidence, mechanism annotations and available model outputs.",
    ),
    "/pathways/": (
        "Pathway Explorer",
        "Explore six pathways involved in mast cell signaling, with source references and links to compounds annotated to each pathway.",
    ),
    "/evidence/": (
        "Evidence Explorer",
        "Read indexed findings by compound, study setting and design. Follow each source to see what was measured.",
    ),
    "/lab/": (
        "Discovery Laboratory",
        "Explore how research priorities change with the candidate pool, target reference set and weight placed on structural similarity.",
    ),
    "/registry/": (
        "Validation Registry",
        "Inspect the mast cell predictor’s external validation, the KEAP1 sensitivity analysis and the status of independent replication.",
    ),
    "/patients/": (
        "Patient guide",
        "Learn how to interpret mast cell research scores, distinguish study settings and find the original evidence for a compound.",
    ),
}
LIMIT = "The external ten-compound panel ranked both active compounds below all eight inactives. Individual prediction intervals have yet to be calibrated."
VALIDATION = SOURCE + "experiments/EXP-027-generalization.md"
ABLATION = SOURCE + "experiments/EXP-026-keap1-ablation.md"


def write_json(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")


class Page:
    """Keep the HTML, Markdown and summaries on the same underlying facts."""

    def __init__(self, path, title, summary):
        self.path, self.title, self.summary = path, title, summary
        self.html = [f"<h1>{escape(title)}</h1>", f'<p class="intro">{escape(summary)}</p>']
        self.md = [f"# {title}", summary]

    def heading(self, text):
        self.html.append(f"<h2>{escape(text)}</h2>")
        self.md.append("## " + text)

    def paragraph(self, text):
        self.html.append(f"<p>{escape(text)}</p>")
        self.md.append(text)

    def links(self, items):
        items = list(items)
        if items:
            self.html.append(
                "<ul>"
                + "".join(f'<li><a href="{escape(url)}">{escape(label)}</a></li>' for label, url in items)
                + "</ul>"
            )
            self.md.append(
                "\n".join(
                    f"- [{label}]({BASE + url if url.startswith('/') else url})" for label, url in items
                )
            )


def add_studies(page, studies):
    for s in studies:
        page.heading(f"{s['compound']} · {s['type']}")
        page.paragraph(s["finding"])
        page.links([(s["design"], s["url"])])


def make_pages(data):
    pages = {path: Page(path, *details) for path, details in SECTIONS.items()}
    records, studies = data["compounds"], data["studies"]
    home = pages["/"]
    home.heading("What does OpenMCAS cover?")
    home.paragraph(
        f"The atlas contains {len(records)} compound records, {len(data['pathways'])} pathway maps and {len(studies)} indexed findings."
    )
    home.links([(p.title, p.path) for p in list(pages.values())[1:]])
    home.heading("What does a composite score measure?")
    home.paragraph(SCORE_NOTE)
    home.links([("Review the validation results", "/registry/"), ("Source data and experiments", REPO)])
    for r in records:
        path = r["path"]
        if path in pages:
            raise ValueError(f"Duplicate compound path: {path}")
        summary = (
            f"{r['name']} is indexed in the OpenMCAS {r['source'].lower()}. Evidence setting: {r['types']}."
        )
        page = pages[path] = Page(path, r["name"], r["plainSummary"])
        page.paragraph(summary)
        page.links([("Compound Explorer", "/compounds/")])
        page.heading("Research record")
        for key, label in [
            ("target", "Target annotation"),
            ("mechanism", "Mechanism annotation"),
            ("category", "Research category"),
            ("identity", "Identity review"),
            ("correction", "Data correction"),
        ]:
            if r[key]:
                page.paragraph(f"{label}: {r[key]}")
        page.heading("How should the model outputs be read?")
        page.paragraph(SCORE_NOTE)
        for key, label in [
            ("composite", "Composite research score"),
            ("mast", "Mixed mast-cell assay model score"),
            ("herg", "Predicted hERG blockade"),
            ("ames", "Predicted Ames mutagenicity"),
        ]:
            page.paragraph(f"{label}: {r[key] if r[key] is not None else 'Unavailable'}")
        page.paragraph(f"Model applicability: {r['domain']}. {LIMIT}")
        if r["nearest"] is not None:
            page.paragraph(f"Nearest training similarity: {r['nearest']}")
        if r["similarities"]:
            page.paragraph(
                "Fingerprint similarity to reference ligands: "
                + ", ".join(
                    f"{target} {value}" for target, value in r["similarities"].items() if value is not None
                )
                + ". Receptor activity requires experimental evidence."
            )
        page.paragraph(
            "The toxicity models estimate individual endpoints. Clinical safety requires evidence about exposure and outcomes in people."
        )
        page.heading("What would challenge the proposed mechanism?")
        for criterion in r["criteria"]:
            page.paragraph(criterion)
        add_studies(page, (s for s in studies if s["compound"] == r["name"]))
        page.links(
            [
                ("Model validation report", VALIDATION),
                ("Machine-readable research records", "/research.json"),
            ]
        )
    pages["/compounds/"].links((r["name"], r["path"]) for r in records)
    for name, (start, receptor, end, context, url, target) in data["pathways"].items():
        path = "/pathways/" + ("fceri" if name == "FcεRI" else record_slug(name)) + "/"
        page = pages[path] = Page(path, name + " pathway", context)
        page.paragraph(" → ".join([start, receptor, end]))
        page.links([("Pathway source", url), ("Pathway Explorer", "/pathways/")])
        page.heading("Compounds with a pathway annotation")
        page.links((r["name"], r["path"]) for r in records if target in r["target"].upper())
        pages["/pathways/"].links([(name, path)])
    hub = pages["/pathways/"]
    hub.html = hub.html[:2] + [
        '<div class="directory-links">'
        + "".join(
            f'<a href="{path}" aria-label="{escape(page.title.removesuffix(" pathway"))}"><div><h2>{escape(page.title.removesuffix(" pathway"))}</h2><p>{escape(page.summary)}</p></div><span aria-hidden="true">→</span></a>'
            for path, page in pages.items()
            if path.startswith("/pathways/") and path != "/pathways/"
        )
        + "</div>"
    ]
    add_studies(pages["/evidence/"], studies)
    lab = pages["/lab/"]
    lab.heading("How does the screen work?")
    lab.paragraph(
        "The screen combines structural similarity to reference ligands with a mixed mast-cell assay score. The selected weight determines each term’s contribution. Receptor activity and direction require experimental evidence."
    )
    lab.links([("Compound records", "/compounds/"), ("Published data", "/research.json")])
    reg = pages["/registry/"]
    reg.heading("How did the predictor perform on external data?")
    reg.paragraph(LIMIT)
    reg.links(
        [
            ("Generalization report", VALIDATION),
            ("External measurements", "https://doi.org/10.1248/bpb.26.1685"),
        ]
    )
    reg.heading("How sensitive are ranks to the KEAP1 prior?")
    reg.paragraph(
        f"The same-pool sensitivity analysis compares ranks for {len(data['ablation'])} candidates after removing KEAP1 and seed-related terms."
    )
    for r in data["ablation"]:
        if r["name"] in {"Midostaurin", "Sulforaphane"}:
            reg.paragraph(
                f"{r['name']}: published rank {r['baseline_rank']}, rank after removal {r['ablated_rank']}."
            )
    reg.links([("Sensitivity analysis", ABLATION)])
    reg.heading("Has the pilot been replicated?")
    reg.paragraph("The preregistered pilot has no deposited results or completed independent replication.")
    reg.links([("Pilot registration", SOURCE + "docs/wet-lab-preregistration-v1.md")])
    guide = pages["/patients/"]
    guide.heading("Can a score tell me whether a treatment will help?")
    guide.paragraph(
        "A high score gives researchers a reason to investigate. A study in people is needed to measure clinical outcomes. OpenMCAS has no clinical remission endpoint."
    )
    guide.heading("Why does the study setting matter?")
    guide.paragraph(
        "A change in a cell assay, symptom relief in a human study and a lasting change in the course of disease are different outcomes. Each indexed finding links to its source and identifies the setting in which it was measured."
    )
    guide.links([("Read the evidence", "/evidence/"), ("Read the validation results", "/registry/")])
    additional_pages(pages, Page, data)
    return pages


def home_content(data):
    example = next(r for r in data["compounds"] if r["name"] == "Avapritinib")
    audit = next(r for r in data["ablation"] if r["name"] == example["name"])
    inventory = [
        ("compounds", "Compound records", len(data["compounds"])),
        ("pathways", "Pathway maps", len(data["pathways"])),
        ("evidence", "Indexed findings", len(data["studies"])),
    ]
    template = Template((ROOT / "site/templates/home.html").read_text())
    return template.substitute(
        quick="".join(
            f'<a href="/pathways/{record_slug(name)}/">{name}</a>' for name in ("MRGPRX2", "KIT", "KEAP1")
        ),
        inventory="".join(
            f'<a href="/{key}/"><strong>{count}</strong><span>{label}</span><i aria-hidden="true">↗</i></a>'
            for key, label, count in inventory
        ),
        tools="".join(
            f'<a href="{path}"><div><h3>{title}</h3><p class="technical-intro">{desc}</p><p class="plain-summary">{escape(data["reading"]["sections"][path.strip("/")])}</p></div><span aria-hidden="true">→</span></a>'
            for path, (title, desc) in SECTIONS.items()
            if path not in {"/", "/patients/"}
        ),
        rank=escape(audit["baseline_rank"]),
        pool=len(data["ablation"]),
        assay=f"{example['mast']:.3f}",
        domain=escape(example["domain"]),
        record=example["path"],
        report=SOURCE + "experiments/avapritinib-correction.md",
        score=escape(SCORE_NOTE),
    )


def publish(dest, data):
    publish_agent_manifest(dest)
    pages = make_pages(data)
    pages["/integrations/"] = reference_page(Page, json.loads((dest / "openapi.json").read_text()))
    template = (ROOT / "site/assets/index.html").read_text()
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    releases = {m["url"]: m for m in release_manifests()}
    full = []
    for path, page in pages.items():
        url = BASE + path
        title = page.title + " · OpenMCAS"
        image = BASE + "/social-card.png"
        alt = "OpenMCAS mast cell research atlas, with a Wright-stained mast cell."
        schema = {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "url": url,
            "name": page.title,
            "description": page.summary,
            "inLanguage": "en",
            "isPartOf": {
                "@type": "WebSite",
                "@id": BASE + "/#website",
                "name": "OpenMCAS",
                "url": BASE + "/",
            },
        }
        if path == "/compounds/":
            schema["mainEntity"] = {
                "@type": "Dataset",
                "name": "OpenMCAS research catalog",
                "description": page.summary,
                "url": url,
                "isAccessibleForFree": True,
                "distribution": {
                    "@type": "DataDownload",
                    "encodingFormat": "application/json",
                    "contentUrl": BASE + "/research.json",
                },
            }
        if url in releases:
            m = releases[url]
            schema["mainEntity"] = {
                "@type": "Dataset",
                "name": m["title"],
                "identifier": ("https://doi.org/" + m["doi"]) if m["doi"] else url,
                "version": m["version"],
                "datePublished": m["date"],
                "description": page.summary,
                "url": url,
                "distribution": {
                    "@type": "DataDownload",
                    "encodingFormat": "application/json",
                    "contentUrl": m["download"],
                },
            }
        head = [
            f"<title>{escape(title)}</title>",
            f'<meta name="description" content="{escape(page.summary)}">',
            f'<link rel="canonical" href="{url}">',
            f'<link rel="alternate" type="text/markdown" href="{url}index.md">',
            '<link rel="describedby" href="/llms.txt">',
        ]
        og = {
            "type": "website",
            "site_name": "OpenMCAS",
            "url": url,
            "title": title,
            "description": page.summary,
            "image": image,
            "image:type": "image/png",
            "image:width": "1200",
            "image:height": "630",
            "image:alt": alt,
        }
        for key, value in og.items():
            head.append(f'<meta property="og:{key}" content="{escape(value)}">')
        for key, value in {
            "card": "summary_large_image",
            "title": title,
            "description": page.summary,
            "image": image,
            "image:alt": alt,
        }.items():
            head.append(f'<meta name="twitter:{key}" content="{escape(value)}">')
        head.append(
            '<script type="application/ld+json">'
            + json.dumps(schema, ensure_ascii=False).replace("<", r"\u003c")
            + "</script>"
        )
        directory = dest / path.strip("/")
        directory.mkdir(parents=True, exist_ok=True)
        content = home_content(data) if path == "/" else "\n".join(page.html)
        html = template.replace("<!-- page metadata -->", "\n    ".join(head)).replace(
            "<!-- page content -->", content
        )
        (directory / "index.html").write_text(html)
        markdown = "\n\n".join(page.md) + "\n"
        (directory / "index.md").write_text(markdown)
        full.append(f"{markdown}\nCanonical page: {url}")
        ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = url
    ET.ElementTree(sitemap).write(dest / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    (dest / "llms-full.txt").write_text("# OpenMCAS research atlas\n\n" + "\n\n---\n\n".join(full) + "\n")
    guide = [
        "# OpenMCAS",
        "> Open-source research atlas for mast cell disorders. The catalog distinguishes model outputs from measured evidence.",
        SCORE_NOTE,
        "## Research collections",
    ]
    guide.append(
        "\n".join(
            f"- [{title}]({BASE}{path}index.md): {summary}" for path, (title, summary) in SECTIONS.items()
        )
    )
    guide.extend(
        [
            "## Downloads",
            f"- [Full research atlas]({BASE}/llms-full.txt): Every compound record, pathway summary, indexed finding and research module.\n- [Research catalog]({BASE}/research.json): Structured records, raw model outputs and the same-pool ablation results.\n- [Agent manifest]({BASE}/.well-known/agents.json): Read-only catalog access.",
        ]
    )
    guide.extend(
        [
            "## Data access",
            f"- [Public API, MCP and A2A]({BASE}/integrations/index.md): Connection details for software clients.\n- [Dataset releases]({BASE}/datasets/index.md): Version-specific citations and downloads.\n- [Glossary]({BASE}/glossary/index.md): Definitions used throughout the atlas.",
        ]
    )
    (dest / "llms.txt").write_text("\n\n".join(guide) + "\n")
    # Drop retired records when rebuilding a previous atlas in place.
    for section in ("compounds", "pathways"):
        for index in (dest / section).glob("*/index.html"):
            path = "/" + index.parent.relative_to(dest).as_posix() + "/"
            if path not in pages and f'<link rel="canonical" href="{BASE}{path}">' in index.read_text():
                index.unlink()
                index.with_name("index.md").unlink(missing_ok=True)
                if not any(index.parent.iterdir()):
                    index.parent.rmdir()


def publish_agent_manifest(dest):
    catalog = {
        "type": "object",
        "required": ["compounds", "studies", "ablation", "pathways"],
        "properties": {},
    }
    for key, detail in (
        ("compounds", "Compound records, evidence types, applicability and model outputs"),
        ("studies", "Indexed findings with study setting, design and original source URL"),
        ("ablation", "Paired research ranks before and after removing KEAP1 and seed-related terms"),
    ):
        catalog["properties"][key] = {"type": "array", "description": detail, "items": {"type": "object"}}
    catalog["properties"]["pathways"] = {
        "type": "object",
        "description": "Labeled pathway maps and source links",
    }
    info = {
        "title": "OpenMCAS research catalog",
        "version": "1.0.0",
        "description": "Read the published mast cell research catalog and its evidence sources.",
    }
    operation = {
        "operationId": "get_research_catalog",
        "summary": info["description"],
        "responses": {
            "200": {
                "description": "Published research snapshot",
                "content": {"application/json": {"schema": catalog}},
            }
        },
    }
    paths = {"/research.json": {"get": operation}}
    for suffix, op, description, parameters, schema in [
        ("", "getApi", "Discover the versioned catalog API", [], {"type": "object"}),
        (
            "/mcp-response-schema",
            "getMcpSchema",
            "Read the MCP tool response JSON Schema",
            [],
            {"type": "object"},
        ),
        (
            "/compounds",
            "searchCompounds",
            "Search compounds by name, target or mechanism",
            ["q", "limit", "offset"],
            {"$ref": "#/components/schemas/Page"},
        ),
        (
            "/compounds/{slug}",
            "getCompound",
            "Read one compound and its indexed studies",
            ["slug"],
            {"type": "object"},
        ),
        (
            "/evidence",
            "getEvidence",
            "Read published findings and source links",
            ["compound", "limit", "offset"],
            {"$ref": "#/components/schemas/Page"},
        ),
        (
            "/pathways",
            "getPathways",
            "Read the annotated pathway maps",
            [],
            {"type": "array", "items": {"type": "object"}},
        ),
        (
            "/datasets",
            "getDatasetVersions",
            "List frozen releases and citations",
            [],
            {"type": "array", "items": {"type": "object"}},
        ),
    ]:
        params = []
        for key in parameters:
            field = (
                {"type": "integer", "minimum": 0}
                if key == "offset"
                else {"type": "integer", "minimum": 1, "maximum": 100}
                if key == "limit"
                else {"type": "string"}
            )
            params.append(
                {
                    "name": key,
                    "in": "path" if key == "slug" else "query",
                    "required": key == "slug",
                    "schema": field,
                }
            )
        paths["/api/v1" + suffix] = {
            "get": {
                "operationId": op,
                "summary": description,
                "parameters": params,
                "responses": {
                    "200": {
                        "description": "Catalog response",
                        "content": {"application/json": {"schema": schema}},
                    }
                },
            }
        }
    write_json(
        dest / "openapi.json",
        {
            "openapi": "3.0.3",
            "info": info,
            "servers": [{"url": BASE}],
            "paths": paths,
            "components": {
                "schemas": {
                    "Page": {
                        "type": "object",
                        "required": ["items", "offset", "limit", "total"],
                        "properties": {
                            "items": {"type": "array", "items": {"type": "object"}},
                            "offset": {"type": "integer"},
                            "limit": {"type": "integer"},
                            "total": {"type": "integer"},
                        },
                    }
                }
            },
        },
    )
    flow = {
        "id": "read_catalog",
        "title": "Read the research catalog",
        "description": info["description"],
        "actions": [
            {"id": "fetch_catalog", "sourceId": "openmcas", "operationId": operation["operationId"]}
        ],
        "links": [],
        "fields": {"parameters": [], "responses": {"success": catalog}},
    }
    manifest = {
        "agentsJson": "0.1.0",
        "info": info,
        "sources": [{"id": "openmcas", "path": BASE + "/openapi.json"}],
        "overrides": [],
        "flows": [flow],
    }
    (dest / ".well-known").mkdir(exist_ok=True)
    write_json(dest / ".well-known/agents.json", manifest)
    write_json(dest / "agents.json", manifest)
    for name in [".well-known/agent-card.json", ".well-known/agent.json", "a2a.json"]:
        (dest / name).write_bytes((ROOT / name).read_bytes())
