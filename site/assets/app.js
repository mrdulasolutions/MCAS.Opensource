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
const table = (heads, body) =>
  `<div class="tablewrap"><table><thead><tr>${heads.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${body.map((row) => `<tr>${row.map((col) => `<td>${col}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const get = (id) => document.getElementById(id);
const compoundLink = (n) =>
  `<a href="#compounds?name=${encodeURIComponent(n)}">${esc(n)}</a>`;
const evidenceLink = (n) =>
  `<a href="#evidence?q=${encodeURIComponent(n)}">View indexed studies →</a>`;
let data, byName;
function intro(title, copy) {
  return `<p class="kicker"><a href="#home">OpenMCAS</a> / Research platform</p><h1>${title}</h1><p class="intro">${copy}</p>`;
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
function home() {
  const picks = ["Sulforaphane", "Midostaurin"].map((n) =>
    data.ablation.find((r) => r.name === n),
  );
  main.innerHTML = `<section class="hero"><div><p class="kicker">OpenMCAS / Mast cell research</p><h1>Open science.<br>Transparent discovery.<br><em>Better answers for mast cell disease.</em></h1><p>An independent, open-source computational research platform dedicated to understanding mast cell disorders and discovering potential therapeutic pathways.</p><div class="actions"><a class="btn" href="#compounds">Explore compounds →</a><a class="btn-alt" href="#patients">Patient guide</a></div></div>
  <figure class="figure"><p class="kicker">Research figure · EXP-026</p><h2>How assumptions change a ranking</h2><div class="slopes"><div class="ranks"><strong>${picks[0].baseline_rank} · Sulforaphane</strong><span>${picks[1].baseline_rank} · Midostaurin</span></div><canvas id="slopes" aria-hidden="true"></canvas><div class="ranks"><span>${picks[1].ablated_rank} · Midostaurin</span><strong>${picks[0].ablated_rank} · Sulforaphane</strong></div></div><figcaption>Selected ranks before and after removing KEAP1 and sulforaphane-related terms from the same pool of ${data.ablation.length} candidates. ${link(repo + "experiments/EXP-026-keap1-ablation.md", "Read the experiment")}</figcaption></figure></section><section class="section-head"><h2>Explore the research</h2><div class="modules">${Object.entries(
    modules,
  )
    .map(
      ([k, [n, d]]) =>
        `<a class="module" href="#${k}"><span class="entry" aria-hidden="true">↗</span><h3>${n}</h3><p>${d}</p></a>`,
    )
    .join("")}</div></section>`;
  const cv = get("slopes"),
    ctx = cv.getContext("2d");
  cv.width = 400;
  cv.height = 180;
  for (const [i, color] of ["#bde995", "#a9c7e0"].entries()) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, i ? 140 : 40);
    ctx.lineTo(400, i ? 40 : 140);
    ctx.stroke();
  }
}
function compounds(params) {
  const names = data.compounds.map((r) => r.name),
    first = byName.has(params.get("name")) ? params.get("name") : "Cetirizine";
  main.innerHTML =
    intro(modules.compounds[0], modules.compounds[1]) +
    `<p class="note">${scoreNote}</p><div class="toolbar"><label>Search compounds<input type="search" id="search" placeholder="Name, mechanism or target"></label>${field("Research category", "category", ["All categories", ...new Set(data.compounds.map((r) => r.category).filter(Boolean))])}</div><div id="matches"></div><h2 class="section-head">Compare compounds</h2><div class="toolbar">${field("First compound", "left", names, first)}${field("Second compound", "right", names, byName.has(params.get("other")) ? params.get("other") : first === "Curcumin" ? "Cetirizine" : "Curcumin")}</div><section id="comparison"></section>`;
  function list() {
    const q = get("search").value.toLowerCase(),
      cat = get("category").value;
    const list = data.compounds.filter(
      (r) =>
        (cat === "All categories" || r.category === cat) &&
        [r.name, r.target, r.mechanism].join(" ").toLowerCase().includes(q),
    );
    get("matches").innerHTML =
      `<details ${q ? "open" : ""}><summary>${list.length} matching compounds · browse names</summary><p>${list.map((r) => compoundLink(r.name)).join(" · ") || "No matches."}</p></details>`;
  }
  function compare() {
    const selected = [...new Set([get("left").value, get("right").value])].map(
      (n) => byName.get(n),
    );
    const row = (label, fn) => [label, ...selected.map(fn)];
    const all = [
      row("Research category", (r) => esc(r.category) || "Unclassified"),
      row(
        "Library mechanism or proposed target",
        (r) => esc(r.mechanism || r.target) || "Unassigned",
      ),
      row(
        "Indexed evidence",
        (r) => `${esc(r.types)}<br>${evidenceLink(r.name)}`,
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
      table(["Measure", ...selected.map((r) => esc(r.name))], all) +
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
  get("search").oninput = list;
  get("category").onchange = list;
  get("left").onchange = compare;
  get("right").onchange = compare;
  list();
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
    `<div class="actions">${Object.keys(pathways)
      .map(
        (n) =>
          `<a class="${n === name ? "btn" : "btn-alt"}" href="#pathways?target=${encodeURIComponent(n)}">${n}</a>`,
      )
      .join(
        "",
      )}</div><section class="panel"><h2>${name}</h2><div class="flow">${p
      .slice(0, 3)
      .map(esc)
      .map((x) => `<span>${x}</span>`)
      .join(
        " → ",
      )}</div><p>${p[3]}</p><p>${link(p[4], "Pathway source")}${name === "FcεRI" ? ' · <a href="#pathways?target=SYK">Follow SYK signaling →</a>' : ""}</p><h3>Compounds with a pathway annotation</h3><p>${candidates.map(compoundLink).join(" · ") || "No matching annotation in this catalog."}</p><p class="meta">Library and literature annotations vary in evidence quality. ${evidenceLink(name)}</p></section>`;
}
function evidence(params) {
  main.innerHTML =
    intro(
      modules.evidence[0],
      "Search the indexed findings by compound or mechanism. Each record identifies the setting, study design, measured endpoint and source.",
    ) +
    `<div class="toolbar"><label>Compound or mechanism<input type="search" id="query"></label>${field("Evidence setting", "setting", ["All settings", "Human clinical", "Animal", "In vitro", "Computational"])}</div><div id="studies"></div>`;
  get("query").value = params.get("q") || "";
  function show() {
    const q = get("query").value.toLowerCase(),
      t = get("setting").value;
    const rs = data.studies.filter(
      (r) =>
        [r.compound, r.mechanism, r.finding]
          .join(" ")
          .toLowerCase()
          .includes(q) &&
        (t === "All settings" || t === r.type),
    );
    get("studies").innerHTML =
      `<p class="meta">${rs.length} indexed findings. A paper may contribute multiple findings. Human-derived cells are classified as in vitro.</p>` +
      rs
        .map(
          (r) =>
            `<article class="card"><span class="pill">${esc(r.type)}</span><h3>${compoundLink(r.compound)} · ${esc(r.mechanism)}</h3><p><b>${esc(r.design)}</b></p><p>${esc(r.finding)}</p>${link(r.url, "Read source")}</article>`,
        )
        .join("");
    get("studies").append(downloads(rs, "evidence"));
  }
  get("query").oninput = show;
  get("setting").onchange = show;
  show();
}
function laboratory() {
  const targets = Object.keys(byName.get("Cetirizine").similarities);
  main.innerHTML =
    intro(
      modules.lab[0],
      "Rank recorded structures by resemblance to a target’s reference ligands and activity patterns in mixed mast-cell assays. Changing the weights changes the question.",
    ) +
    `<form class="panel" id="labform"><div class="toolbar">${field("Target reference set", "target", targets, "MRGPRX2")}${field("Candidate pool", "pool", ["Compound library", "Generated analog", "All scored structures"])}${field("Similarity domain", "scope", ["Any domain", "Inside similarity domain"])}<label>Weight on structural similarity <output id="weightVal">75%</output><input id="weight" type="range" min="0" max="100" step="5" value="75"></label><button>Run screen →</button></div><p class="meta">Weighted score = target similarity × selected weight + mixed-assay score × remaining weight. Only entries with values for each weighted term are eligible. This screen reuses published predictions.</p></form><section id="labresults" aria-live="polite"></section>`;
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
  main.innerHTML =
    intro(
      modules.registry[0],
      "Track what was proposed, what was tested, and where an independent replication is still needed.",
    ) +
    `<section class="card"><span class="pill">Protocol · preregistered</span><h3>Human mast-cell mediator-release pilot</h3><p>The planned LAD2 pilot has no deposited experimental results. The protocol specifies its readout, comparators and decision criteria.</p>${link(repo + "docs/wet-lab-preregistration-v1.md", "Read dated protocol")}</section>
  <section class="card"><span class="pill">Negative result · external panel</span><h3>The predictor missed both active compounds</h3><p>After removing overlapping training parents, the model ranked apigenin and luteolin below eight inactives in a published human cultured mast-cell panel. Two positives limit precision. The OpenMCAS analysis used measurements from an external laboratory.</p>${link(repo + "experiments/EXP-027-generalization.md", "Validation report")} · ${link("https://doi.org/10.1248/bpb.26.1685", "Source measurements")}</section>
  <section class="card"><span class="pill">Sensitivity analysis · computational</span><h3>Testing the sulforaphane prior</h3><p>Sulforaphane moved from first to sixth when KEAP1 and seed-related terms were removed in the same candidate pool.</p>${link(repo + "experiments/EXP-026-keap1-ablation.md", "Experiment and data")}</section>
  <section class="card"><span class="pill">Independent replication</span><h3>No completed replication registered</h3><p>An independent laboratory can register its protocol, original research question, controls, results and deviations, including null findings.</p>${link("https://github.com/mrdulasolutions/MCAS.Opensource/issues/new/choose", "Contribute a record")}</section>`;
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
  main.append(guide);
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
  (Object.hasOwn(views, page) ? views[page] : home)(params);
  document.title =
    (modules[page]?.[0] ||
      { home: "Mast cell research", patients: "Patient guide" }[page] ||
      "Research") + " · OpenMCAS";
  document.querySelectorAll("header a").forEach((a) => {
    if (a.hash.slice(1) === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}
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
