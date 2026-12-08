const main = document.querySelector("main");
const repo = "https://github.com/mrdulasolutions/MCAS.Opensource/blob/main/";
const scoreNote =
  "The composite score ranks research hypotheses. It is not a probability of effectiveness.";
const uncertainty =
  "Individual uncertainty intervals have not been calibrated. On the independent ten-compound panel, both actives ranked below all eight inactives.";
const modules = {
  compounds: [
    "Compound Explorer",
    "Compare mechanisms, model scores and evidence side by side.",
  ],
  pathways: [
    "Pathway Explorer",
    "Trace the receptors and signaling events involved in mast cell responses.",
  ],
  evidence: [
    "Evidence Explorer",
    "Read studies in context, from cell assays to human trials.",
  ],
  lab: [
    "Discovery Laboratory",
    "Run a configurable screen using published model outputs.",
  ],
  registry: [
    "Validation Registry",
    "Inspect protocols, independent replications and negative results.",
  ],
};
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const val = (x) => (x == null ? "Unavailable" : Number(x).toFixed(3));
const link = (url, label) => `<a href="${esc(url)}">${esc(label)} ↗</a>`;
const field = (label, id, items, selected = "") =>
  `<label>${label}<select aria-label="${label}" id="${id}">${items.map((i) => `<option ${i === selected ? "selected" : ""}>${esc(i)}</option>`).join("")}</select></label>`;
function table(heads, body, rowHeaders = false) {
  const cell = (value, i) =>
    rowHeaders && i === 0
      ? `<th scope="row">${value}</th>`
      : `<td>${value}</td>`;
  return `<div class="tablewrap"><table${rowHeaders ? ' class="measurements"' : ""}><thead><tr>${heads.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${body.map((row) => `<tr>${row.map(cell).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const get = (id) => document.getElementById(id);
const compoundLink = (n) =>
  `<a href="#compounds?name=${encodeURIComponent(n)}">${esc(n)}</a>`;
const evidenceLink = (n) =>
  `<a href="#evidence?q=${encodeURIComponent(n)}">View indexed studies →</a>`;
let data, byName;
function intro(title, copy) {
  return `<p class="crumb"><a href="#home">Overview</a><span>/</span>Research atlas</p><h1>${title}</h1><p class="intro">${copy}</p>`;
}
function downloads(records, stem) {
  const holder = document.createElement("div");
  holder.className = "actions";
  for (const format of ["JSON", "CSV"]) {
    const b = document.createElement("button");
    b.className = "secondary";
    b.textContent = `Download ${format}`;
    b.disabled = !records.length;
    b.onclick = () => {
      const keys = [...new Set(records.flatMap(Object.keys))];
      const quote = (x) =>
        `"${String(typeof x === "object" && x !== null ? JSON.stringify(x) : (x ?? "")).replaceAll('"', '""')}"`;
      const value =
        format === "JSON"
          ? JSON.stringify(records, null, 2)
          : [
              keys.map(quote).join(","),
              ...records.map((r) => keys.map((k) => quote(r[k])).join(",")),
            ].join("\r\n");
      const url = URL.createObjectURL(
        new Blob([value], {
          type:
            format === "JSON" ? "application/json" : "text/csv;charset=utf-8",
        }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `openmcas-${stem}.${format.toLowerCase()}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    };
    holder.append(b);
  }
  return holder;
}
const route = (page, fields = {}) => {
  const params = new URLSearchParams(
    Object.entries(fields).filter(([, v]) => v),
  );
  return "#" + page + (params.size ? "?" + params : "");
};
function home() {
  const example = byName.get("Avapritinib");
  const audit = data.ablation.find((r) => r.name === example.name);
  main.innerHTML = `<div class="masthead">
    <section class="welcome"><h1>Mast cell <br>research atlas</h1>
    <p>An independent, open-source platform for investigating mast cell disorders and potential therapeutic pathways.</p>
    <form id="atlas-search" role="search"><label class="sr" for="lookup">Search compounds, targets or mechanisms</label><div class="searchline"><span class="lens" aria-hidden="true"></span><input type="search" id="lookup" placeholder="Compound or target"><button>Search</button></div></form>
    <div class="quick"><span>Browse by target</span>${["MRGPRX2", "KIT", "KEAP1"].map((n) => `<a href="${route("pathways", { target: n })}">${n}</a>`).join("")}</div></section>
    <figure class="micrograph"><img width="723" height="482" src="/mast-cell-wright.jpg" alt="Wright-stained bone marrow aspirate with a dark purple mast cell near the center."><figcaption><div><b>Mast cell, bone marrow aspirate</b><span>Wright stain · detail</span></div><small>${link("https://commons.wikimedia.org/wiki/File:Mast_Cell,_Bone_Marrow_Aspirate,_Wright_Stain_(5916735712).jpg", "Ed Uthman")} · <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a></small></figcaption></figure></div>
    <div class="inventory" aria-label="Research collections">${[
      [data.compounds.length, "Compound records", "compounds"],
      [Object.keys(pathways).length, "Pathway maps", "pathways"],
      [data.studies.length, "Indexed findings", "evidence"],
    ]
      .map(
        ([count, label, page]) =>
          `<a href="#${page}"><strong>${count}</strong><span>${label}</span><i aria-hidden="true">↗</i></a>`,
      )
      .join("")}</div>
    <div class="overview-grid"><section><h2>Research tools</h2><div class="directory-links">${Object.entries(
      modules,
    )
      .map(
        ([k, [title, description]]) =>
          `<a href="#${k}"><div><h3>${title}</h3><p>${description}</p></div><span aria-hidden="true">→</span></a>`,
      )
      .join("")}</div></section>
    <aside class="research-note"><div class="note-label">Data correction</div><h2>Avapritinib structure review</h2><p>The library entry and KIT reference were corrected and the affected compounds rescored.</p>
    <dl><div><dt>Published-weight rank</dt><dd>${esc(audit.baseline_rank)} <small>/ ${data.ablation.length}</small></dd></div><div><dt>Mast-cell assay score</dt><dd>${val(example.mast)}</dd></div><div><dt>Applicability</dt><dd>${esc(example.domain)}</dd></div></dl>
    <a class="text-link" href="${route("compounds", { name: example.name })}">View corrected record →</a><div class="note-source">${link(repo + "experiments/avapritinib-correction.md", "Correction report")}</div></aside></div>`;
  get("atlas-search").onsubmit = (e) => {
    e.preventDefault();
    const q = get("lookup").value.trim();
    const exact = data.compounds.find(
      (r) => r.name.toLowerCase() === q.toLowerCase(),
    );
    location.hash = route("compounds", exact ? { name: exact.name } : { q });
  };
}
function compoundDirectory(params) {
  const categories = [
    "All categories",
    ...new Set(data.compounds.map((r) => r.category).filter(Boolean)),
  ];
  const batches = 12;
  main.innerHTML =
    intro(
      modules.compounds[0],
      "Find a compound by name, target or proposed mechanism. Open its record to inspect evidence or compare predictions.",
    ) +
    `<div class="toolbar filterbar"><label>Search compounds<input type="search" id="search" placeholder="Name, target or mechanism"></label>${field("Research category", "category", categories, params.get("category"))}</div><div id="matches"></div>`;
  get("search").value = params.get("q") || "";
  let page = Number(params.get("p")) || 1;
  function list() {
    const q = get("search").value.trim().toLowerCase(),
      category = get("category").value;
    const rs = data.compounds.filter(
      (r) =>
        (category === categories[0] || category === r.category) &&
        [r.name, r.target, r.mechanism].join(" ").toLowerCase().includes(q),
    );
    const pages = Math.max(1, Math.ceil(rs.length / batches));
    page = Math.max(1, Math.min(Math.floor(page), pages));
    history.replaceState(
      null,
      "",
      route("compounds", {
        q: get("search").value.trim(),
        category: category === categories[0] ? "" : category,
        p: page > 1 ? page : "",
      }),
    );
    const start = (page - 1) * batches;
    get("matches").innerHTML =
      `<div class="list-meta"><span role="status">${rs.length} ${rs.length === 1 ? "record" : "records"}</span>${rs.length ? `<span>${start + 1}–${Math.min(start + batches, rs.length)} of ${rs.length}</span>` : ""}</div>` +
      (rs.length
        ? table(
            ["Compound", "Target annotation", "Research category", "Source"],
            rs
              .slice(start, start + batches)
              .map((r) => [
                compoundLink(r.name) +
                  (r.target
                    ? `<small class="compact-target">${esc(r.target)}</small>`
                    : ""),
                esc(r.target) || "Unassigned",
                esc(r.category) || "Unclassified",
                esc(r.source),
              ]),
          )
        : `<p class="empty">No compounds match these filters. Try a shorter name or a different category.</p>`) +
      (pages > 1
        ? `<div class="pager"><button id="prev" class="secondary" ${page === 1 ? "disabled" : ""}>Previous</button><span>Page ${page} of ${pages}</span><button id="next" class="secondary" ${page === pages ? "disabled" : ""}>Next</button></div>`
        : "");
    for (const [id, step] of [
      ["prev", -1],
      ["next", 1],
    ]) {
      if (get(id))
        get(id).onclick = () => {
          page += step;
          list();
          const first = get("matches").querySelector("tbody a");
          first?.focus();
        };
    }
  }
  get("search").oninput = get("category").onchange = () => {
    page = 1;
    list();
  };
  list();
}
function compounds(params) {
  const name = params.get("name");
  if (!byName.has(name)) {
    compoundDirectory(params);
    return;
  }
  const names = data.compounds.map((r) => r.name),
    other = params.get("other");
  main.innerHTML = `<p class="crumb"><a href="#compounds">Compound Explorer</a><span>/</span>Record</p>
    <h1>${esc(name)}</h1><p class="intro">${esc(byName.get(name).mechanism || byName.get(name).target || "Research compound record")}</p>
    <div class="toolbar filterbar">${field("First compound", "left", names, name)}${field("Compare with", "right", ["Choose a compound", ...names.filter((n) => n !== name)], other)}</div>
    <p class="note">${scoreNote}</p><section id="comparison" aria-label="Compound measurements"></section>`;
  function compare() {
    const selected = [...new Set([get("left").value, get("right").value])]
      .map((n) => byName.get(n))
      .filter(Boolean);
    const row = (label, fn) => [label, ...selected.map(fn)];
    const all = [
      row("Research category", (r) => esc(r.category) || "Unclassified"),
      row(
        "Library mechanism or proposed target",
        (r) => esc(r.mechanism || r.target) || "Unassigned",
      ),
      row("Indexed evidence", (r) =>
        data.studies.some((s) => s.compound === r.name)
          ? `${esc(r.types)}<br>${evidenceLink(r.name)}`
          : esc(r.types),
      ),
      row("Composite", (r) => val(r.composite)),
      row("Mixed mast-cell assay score", (r) => val(r.mast)),
      row(
        "Applicability domain",
        (r) =>
          `${r.domain}. Nearest training similarity: ${val(r.nearest)}.${r.trainingMatch === "True" ? " Parent represented in training." : ""}`,
      ),
      row("Predicted hERG blockade", (r) => val(r.herg)),
      row("Predicted Ames mutagenicity", (r) => val(r.ames)),
      row(
        "Clinical safety",
        (r) =>
          data.studies
            .filter(
              (s) => s.compound === r.name && s.mechanism === "Clinical safety",
            )
            .map((s) => esc(s.finding) + " " + link(s.url, "Label"))
            .join(" ") || "No clinical safety source indexed for this entry.",
      ),
      row("Falsification criteria", (r) => r.criteria.map(esc).join("<br>")),
      row(
        "Structure review",
        (r) =>
          esc(r.identity) ||
          (r.correction
            ? esc(r.correction) +
              " " +
              link(
                repo + "experiments/avapritinib-correction.md",
                "Correction record",
              )
            : "No specific identity hold recorded."),
      ),
    ];
    get("comparison").innerHTML =
      table(["Measure", ...selected.map((r) => esc(r.name))], all, true) +
      `<p class="note">${uncertainty} hERG and Ames are separate toxicity model endpoints. Human safety depends on clinical observations and exposure.</p><details><summary>Structural similarity to reference ligands</summary><p>Fingerprint similarity measures structural resemblance. Receptor activity and direction require experimental evidence.</p>${table(
        ["Target", ...selected.map((r) => esc(r.name))],
        [...new Set(selected.flatMap((r) => Object.keys(r.similarities)))].map(
          (t) =>
            row(
              t,
              (r) =>
                `${val(r.similarities[t])} ${esc(r.raw["ref_" + t] || "")}`,
            ),
        ),
      )}</details>`;
    get("comparison").append(
      downloads(
        selected.map((r) => ({
          ...r,
          scoreInterpretation: scoreNote,
          uncertainty,
        })),
        "comparison",
      ),
    );
  }
  function changeRecord() {
    const primary = get("left").value,
      secondary = get("right").value;
    location.hash = route("compounds", {
      name: primary,
      other: byName.has(secondary) && secondary !== primary ? secondary : "",
    });
  }
  get("left").onchange = get("right").onchange = changeRecord;
  compare();
}
const pathways = {
  MRGPRX2: [
    "Substance P and other ligands",
    "MRGPRX2",
    "Mediator release",
    "Different ligands can produce different responses. Published antagonist assays specify both the stimulus and cell preparation.",
    "https://pmc.ncbi.nlm.nih.gov/articles/PMC12010006/",
    "MRGPRX2",
  ],
  KIT: [
    "Stem cell factor",
    "KIT",
    "Survival and proliferation",
    "Ligand-driven and mutation-driven KIT signaling are distinct research settings. Interpretation depends on the KIT genotype.",
    "https://www.uniprot.org/uniprotkb/P10721/entry",
    "KIT",
  ],
  FcεRI: [
    "IgE receptor cross-linking",
    "FcεRI",
    "SYK-dependent signaling",
    "IgE-mediated activation engages a kinase cascade. FCER1A encodes the receptor’s alpha chain.",
    "https://www.uniprot.org/uniprotkb/P12319/entry",
    "FCER1A",
  ],
  SYK: [
    "Activated immunoreceptor",
    "SYK",
    "Downstream phosphorylation",
    "SYK transmits signals downstream of immunoreceptors including FcεRI.",
    "https://www.uniprot.org/uniprotkb/P43405/entry",
    "SYK",
  ],
  KEAP1: [
    "Electrophile sensing",
    "KEAP1",
    "NRF2 regulation",
    "KEAP1 promotes NRF2 turnover under basal conditions. Altered regulation can increase NRF2-responsive transcription.",
    "https://www.uniprot.org/uniprotkb/Q14145/entry",
    "KEAP1",
  ],
  H1: [
    "Histamine",
    "H1 receptor",
    "Target-cell response",
    "H1 antagonism addresses responses to released histamine. Direct stabilization of the mast cell is a separate hypothesis.",
    "https://www.uniprot.org/uniprotkb/P35367/entry",
    "HRH1",
  ],
};
function pathwaysView(params) {
  const name = Object.hasOwn(pathways, params.get("target"))
      ? params.get("target")
      : "MRGPRX2",
    p = pathways[name];
  const candidates = data.compounds
    .filter((r) => r.target.toUpperCase().includes(p[5]))
    .map((r) => r.name);
  main.innerHTML =
    intro(modules.pathways[0], modules.pathways[1]) +
    `<div class="path-layout"><nav aria-label="Select pathway" class="path-list">${Object.keys(
      pathways,
    )
      .map(
        (n) =>
          `<a ${n === name ? 'aria-current="true"' : ""} href="#pathways?target=${encodeURIComponent(n)}">${n}</a>`,
      )
      .join(
        "",
      )}</nav><section class="panel"><h2>${name}</h2><div class="flow">${p
      .slice(0, 3)
      .map(esc)
      .map((x) => `<span>${x}</span>`)
      .join(
        " → ",
      )}</div><p>${p[3]}</p><p>${link(p[4], "Pathway source")}${name === "FcεRI" ? ' · <a href="#pathways?target=SYK">Follow SYK signaling →</a>' : ""}</p><h3>Compounds with a pathway annotation</h3><p>${candidates.map(compoundLink).join(" · ") || "No matching annotation in this catalog."}</p><p class="meta">Library and literature annotations vary in evidence quality. ${evidenceLink(name)}</p></section></div>`;
}
function evidence(params) {
  const settings = [
    "All settings",
    "Human clinical",
    "Animal",
    "In vitro",
    "Computational",
  ];
  main.innerHTML =
    intro(
      modules.evidence[0],
      "Find the study setting, measured outcome and primary source behind an indexed finding.",
    ) +
    `<div class="toolbar filterbar"><label>Compound or mechanism<input type="search" id="query" placeholder="Search findings"></label>${field("Evidence setting", "setting", settings, params.get("setting"))}</div><div id="studies"></div>`;
  get("query").value = params.get("q") || "";
  function show() {
    const q = get("query").value.trim().toLowerCase(),
      setting = get("setting").value;
    const rs = data.studies.filter(
      (r) =>
        [r.compound, r.mechanism, r.finding]
          .join(" ")
          .toLowerCase()
          .includes(q) &&
        (setting === settings[0] || setting === r.type),
    );
    history.replaceState(
      null,
      "",
      route("evidence", {
        q: get("query").value.trim(),
        setting: setting === settings[0] ? "" : setting,
      }),
    );
    get("studies").innerHTML =
      `<div class="list-meta"><span role="status">${rs.length} indexed ${rs.length === 1 ? "finding" : "findings"}</span></div>` +
      rs
        .map(
          (r) =>
            `<article class="study"><div class="study-context"><strong>${esc(r.type)}</strong><span>${esc(r.design)}</span></div><div><h2>${compoundLink(r.compound)} <span> / ${esc(r.mechanism)}</span></h2><p>${esc(r.finding)}</p></div><div class="source">${link(r.url, "Source")}</div></article>`,
        )
        .join("") +
      (rs.length
        ? `<p class="meta">A paper can contribute several findings. Studies using human-derived cells are indexed as in vitro.</p>`
        : `<p class="empty">No findings match these filters.</p>`);
    get("studies").append(downloads(rs, "evidence"));
  }
  get("query").oninput = get("setting").onchange = show;
  show();
}
function laboratory() {
  const targets = Object.keys(byName.get("Cetirizine").similarities);
  main.innerHTML =
    intro(
      modules.lab[0],
      "Rank recorded structures by resemblance to a target’s reference ligands and activity patterns in mixed mast-cell assays. Changing the weights changes the question.",
    ) +
    `<form class="panel" id="labform"><h2>Screen configuration</h2><div class="toolbar">${field("Target reference set", "target", targets, "MRGPRX2")}${field("Candidate pool", "pool", ["Compound library", "Generated analog", "All scored structures"])}${field("Similarity domain", "scope", ["Any domain", "Inside similarity domain"])}<label class="weight-field">Weight on structural similarity <output id="weightVal">75%</output><input id="weight" type="range" min="0" max="100" step="5" value="75"></label><button>Run screen →</button></div><p class="meta">Weighted score = target similarity × selected weight + mixed-assay score × remaining weight. Only entries with values for each weighted term are eligible. This screen reuses published predictions.</p></form><section id="labresults" aria-live="polite"></section>`;
  const results = get("labresults");
  get("labform").oninput = () => {
    get("weightVal").value = get("weight").value + "%";
    results.replaceChildren();
  };
  get("labform").onsubmit = (e) => {
    e.preventDefault();
    const target = get("target").value,
      pool = get("pool").value,
      w = Number(get("weight").value) / 100,
      scope = get("scope").value;
    const rs = data.compounds
      .filter(
        (r) =>
          !r.identity &&
          (pool === "All scored structures" || pool === r.source) &&
          (scope === "Any domain" || r.domain === scope) &&
          (w === 0 || r.similarities[target] != null) &&
          (w === 1 || r.mast != null),
      )
      .map((r) => ({
        name: r.name,
        target,
        pool,
        scope,
        similarityWeight: w,
        score: w * (r.similarities[target] ?? 0) + (1 - w) * (r.mast ?? 0),
        similarity: r.similarities[target] ?? null,
        assayScore: r.mast,
        domain: r.domain,
      }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    results.innerHTML = `<h2>Screen results</h2><p>${rs.length} eligible compounds. ${rs.length ? "Showing the first " + Math.min(25, rs.length) + ". The reports contain every result." : ""}</p>${rs.length ? `<p class="note">Exploratory hypothesis: ${esc(rs[0].name)} warrants a target-specific functional comparison for ${esc(target)}. Binding, direction of activity and clinical benefit remain unestablished by this screen.</p>` : ""}${table(
      [
        "Compound",
        "Weighted score",
        "Target similarity",
        "Mixed assay",
        "Domain",
      ],
      rs
        .slice(0, 25)
        .map((r) => [
          compoundLink(r.name),
          val(r.score),
          val(r.similarity),
          val(r.assayScore),
          r.domain,
        ]),
    )}`;
    results.append(downloads(rs, "screen"));
  };
}
function registry() {
  const pairedRanks = ["Sulforaphane", "Midostaurin"].map((name) => {
    const r = data.ablation.find((x) => x.name === name);
    return [compoundLink(name), esc(r.baseline_rank), esc(r.ablated_rank)];
  });
  main.innerHTML =
    intro(
      modules.registry[0],
      "Track what was proposed, what was tested, and where an independent replication is still needed.",
    ) +
    `<section class="card"><span class="pill">Protocol · preregistered</span><h2>Human mast-cell mediator-release pilot</h2><p>The planned LAD2 pilot has no deposited experimental results. The protocol specifies its readout, comparators and decision criteria.</p>${link(repo + "docs/wet-lab-preregistration-v1.md", "Read dated protocol")}</section>
  <section class="card"><span class="pill">Negative result · external panel</span><h2>The predictor missed both active compounds</h2><p>After removing overlapping training parents, the model ranked apigenin and luteolin below eight inactives in a published human cultured mast-cell panel. Two positives limit precision. The OpenMCAS analysis used measurements from an external laboratory.</p>${link(repo + "experiments/EXP-027-generalization.md", "Validation report")} · ${link("https://doi.org/10.1248/bpb.26.1685", "Source measurements")}</section>
  <section class="card"><span class="pill">Sensitivity analysis · computational</span><h2>Testing the sulforaphane prior</h2><p>Selected ranks in the same pool of ${data.ablation.length} compounds, before and after removing KEAP1 and seed-related terms.</p>${table(["Compound", "Original rank", "Rank after removal"], pairedRanks)}${link(repo + "experiments/EXP-026-keap1-ablation.md", "Experiment and data")}</section>
  <section class="card"><span class="pill">Independent replication</span><h2>No completed replication registered</h2><p>An independent laboratory can register its protocol, original research question, controls, results and deviations, including null findings.</p>${link("https://github.com/mrdulasolutions/MCAS.Opensource/issues/new/choose", "Contribute a record")}</section>`;
}
function patients() {
  main.innerHTML =
    intro(
      "Patient guide",
      "A starting point for people living with mast cell disorders and those who care for them.",
    ) +
    `<section class="panel"><h2>What can a score tell me?</h2><p>A high score gives researchers a reason to investigate. It cannot tell you how likely a treatment is to help you or whether it is safe for you. A computer estimate and a study in people answer different questions.</p><h3>Five outcomes you may see</h3><ul><li><b>Symptom control.</b> Symptoms such as itching improve.</li><li><b>Mast cell stabilization.</b> Cells release fewer chemical messengers under a particular test condition.</li><li><b>Pathway modulation.</b> A measurable signal inside a cell changes.</li><li><b>Disease modification.</b> Evidence shows the underlying course of disease changes over time.</li><li><b>Sustained clinical remission.</b> A human study documents lasting improvement that meets a defined remission endpoint.</li></ul><p>OpenMCAS has no clinical remission endpoint. The disease modification category collects hypotheses for future research.</p></section><section class="panel"><h2>Read a study in context</h2><p>Start with who or what was studied. A laboratory can use human cells without enrolling patients in a treatment trial. Check the condition, comparison group, outcome and length of follow-up before drawing conclusions.</p><p>For example, the cetirizine trial indexed here measured itching and hives in people with chronic urticaria. That is a different question from whether a compound changes the course of MCAS.</p>${evidenceLink("Cetirizine")}</section><p>For personal care decisions, discuss the original evidence and your circumstances with your clinician.</p>`;
  const guide = document.createElement("section");
  guide.className = "panel";
  const indexed = [...new Set(data.studies.map((s) => s.compound))].sort();
  guide.innerHTML = `<h2>Look up a compound in plain language</h2><div class="toolbar">${field("Choose a compound", "patientCompound", indexed, "Cetirizine")}</div><div id="patientRecord" aria-live="polite"></div>`;
  main.querySelector(".panel").before(guide);
  function patientRecord() {
    const name = get("patientCompound").value,
      rs = data.studies.filter((s) => s.compound === name);
    const language = {
      "Human clinical": "Evidence from people or medicine labeling",
      Animal: "Research in animals",
      "In vitro": "Research on cells outside the body",
      Computational: "A computer-based analysis",
    };
    get("patientRecord").innerHTML =
      rs
        .map(
          (s) =>
            `<p><b>${language[s.type]}</b><br>${esc(s.finding)} ${link(s.url, "Source")}</p>`,
        )
        .join("") +
      `<p class="meta">These findings apply to the setting studied. The project has no clinical trial showing that ${esc(name)} produces lasting remission in MCAS.</p>`;
  }
  get("patientCompound").onchange = patientRecord;
  patientRecord();
}
function render() {
  const [page, query] = (location.hash.slice(1) || "home").split("?"),
    params = new URLSearchParams(query);
  const views = {
    home,
    compounds,
    pathways: pathwaysView,
    evidence,
    lab: laboratory,
    registry,
    patients,
  };
  main.dataset.page = Object.hasOwn(views, page) ? page : "home";
  document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
  (Object.hasOwn(views, page) ? views[page] : home)(params);
  document.title =
    ((page === "compounds" &&
      byName.has(params.get("name")) &&
      params.get("name")) ||
      modules[page]?.[0] ||
      { home: "Mast cell research", patients: "Patient guide" }[page] ||
      "Research") + " · OpenMCAS";
  document.querySelectorAll("header a").forEach((a) => {
    if (a.hash.slice(1) === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}
const menu = document.querySelector(".menu-toggle");
menu.onclick = () =>
  menu.setAttribute(
    "aria-expanded",
    String(menu.getAttribute("aria-expanded") !== "true"),
  );
document.querySelector("header").onkeydown = (e) => {
  if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    menu.setAttribute("aria-expanded", "false");
    menu.focus();
  }
};
document.querySelector("#primary").onclick = (e) => {
  if (e.target.closest("a")) menu.setAttribute("aria-expanded", "false");
};
document.querySelector(".skip").onclick = (e) => {
  e.preventDefault();
  main.focus();
  main.scrollIntoView();
};
try {
  const response = await fetch("/research.json");
  if (!response.ok) throw Error(response.status);
  data = await response.json();
  byName = new Map(data.compounds.map((r) => [r.name, r]));
  render();
  window.addEventListener("hashchange", () => {
    if (location.hash === "#main") {
      main.focus();
      return;
    }
    render();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
} catch {
  main.innerHTML =
    '<h1>Research data unavailable</h1><p>Reload this page or visit the <a href="https://huggingface.co/spaces/MRDula/openmcas-browser">Hugging Face viewer</a>.</p>';
}
