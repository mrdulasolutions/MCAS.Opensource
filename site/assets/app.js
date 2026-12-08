import { activateReading } from "/reading.js";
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
  `<a href="${route("compounds", { name: n })}">${esc(n)}</a>`;
const evidenceLink = (n) =>
  `<a href="/evidence/?q=${encodeURIComponent(n)}">View indexed studies →</a>`;
let data, byName, pathways;
function intro(title, copy) {
  return `<p class="crumb"><a href="/">Overview</a><span>/</span>Research atlas</p><h1>${title}</h1><p class="intro">${copy}</p>`;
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
const pathwaySlug = (name) => (name === "FcεRI" ? "fceri" : name.toLowerCase());
const route = (page, fields = {}) => {
  const params = new URLSearchParams(
    Object.entries(fields).filter(([, v]) => v),
  );
  let path = page === "home" ? "/" : "/" + page + "/";
  if (page === "compounds" && byName.has(params.get("name"))) {
    path = byName.get(params.get("name")).path;
    params.delete("name");
  }
  if (page === "pathways" && Object.hasOwn(pathways, params.get("target"))) {
    path += pathwaySlug(params.get("target")) + "/";
    params.delete("target");
  }
  return path + (params.size ? "?" + params : "");
};
function lookupRoute(value) {
  const q = value.trim();
  const exact = data.compounds.find(
    (r) => r.name.toLowerCase() === q.toLowerCase(),
  );
  return route("compounds", exact ? { name: exact.name } : { q });
}
function home() {
  get("atlas-search").onsubmit = (e) => {
    e.preventDefault();
    location.href = lookupRoute(get("lookup").value);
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
  main.innerHTML = `<p class="crumb"><a href="/compounds/">Compound Explorer</a><span>/</span>Record</p>
    <h1>${esc(name)}</h1><p class="intro plain-summary">${esc(byName.get(name).plainSummary)}</p><p class="intro technical-intro">${esc(byName.get(name).mechanism || byName.get(name).target || "Research compound record")}</p>
    <section class="plain-summary">${data.studies
      .filter((s) => s.compound === name)
      .map(
        (s) => `<p>${esc(s.plainFinding)} ${link(s.url, "Study source")}</p>`,
      )
      .join("")}</section>
    <div class="toolbar filterbar">${field("First compound", "left", names, name)}${field("Compare with", "right", ["Choose a compound", ...names.filter((n) => n !== name)], other)}</div>
    <p class="note">${scoreNote}</p><details data-advanced><summary>Scores, evidence and scientific details</summary><section id="comparison" aria-label="Compound measurements"></section></details>`;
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
    location.href = route("compounds", {
      name: primary,
      other: byName.has(secondary) && secondary !== primary ? secondary : "",
    });
  }
  get("left").onchange = get("right").onchange = changeRecord;
  compare();
}

function pathwaysView(params) {
  if (!Object.hasOwn(pathways, params.get("target"))) {
    return;
  }
  const name = params.get("target"),
    p = pathways[name];
  const steps = data.reading.pathwaySteps[name];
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
          `<a ${n === name ? 'aria-current="true"' : ""} href="${route("pathways", { target: n })}">${n}</a>`,
      )
      .join(
        "",
      )}</nav><section class="panel"><h2>${name}</h2><div class="path-diagram" role="group" aria-label="Pathway steps">${steps.map(([role], i) => `<button type="button" data-step="${i}" aria-pressed="${i === 1}" aria-controls="step-note"><small>${esc(role)}</small><strong><span class="plain-summary">${esc(steps[i][2])}</span><span class="technical-intro">${esc(p[i])}</span></strong></button>`).join('<span class="arrow" aria-hidden="true">→</span>')}</div><p id="step-note" class="step-explainer" aria-live="polite">${esc(steps[1][1])}</p><p class="technical-intro">${p[3]}</p><p>${link(p[4], "Pathway source")}${name === "FcεRI" ? ' · <a href="/pathways/syk/">Follow SYK signaling →</a>' : ""}</p><h3>Compounds with a pathway annotation</h3><p>${candidates.map(compoundLink).join(" · ") || "No matching annotation in this catalog."}</p><p class="meta">Library and literature annotations vary in evidence quality. ${evidenceLink(name)}</p></section></div>`;
  main.querySelector(".path-diagram").onclick = (event) => {
    const selected = event.target.closest("button[data-step]");
    if (!selected) return;
    for (const button of main.querySelectorAll("[data-step]"))
      button.setAttribute("aria-pressed", String(button === selected));
    get("step-note").replaceChildren(
      Object.assign(document.createElement("span"), {
        textContent: steps[Number(selected.dataset.step)][1],
      }),
    );
  };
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
            `<article class="study"><div class="study-context"><strong>${esc(r.type)}</strong><span>${esc(r.design)}</span></div><div><h2>${compoundLink(r.compound)} <span> / ${esc(r.mechanism)}</span></h2><p class="plain-summary">${esc(r.plainFinding)}</p><p class="technical-intro">${esc(r.finding)}</p></div><div class="source">${link(r.url, "Source")}</div></article>`,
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
    `<section class="panel"><h2>What can a score tell me?</h2><p>A high score gives researchers a reason to study a compound. It cannot tell you how likely a treatment is to help you or whether it is safe for you. A computer estimate and a study in people answer different questions.</p><h3>Five outcomes you may see</h3><ul><li><b>Symptom control.</b> Symptoms such as itching improve.</li><li><b>Mast cell stabilization.</b> In a test, cells release less of a chemical such as histamine.</li><li><b>Pathway modulation.</b> A test shows that a signal inside a cell changes.</li><li><b>Disease modification.</b> A study shows that the course of the disease changes over time.</li><li><b>Sustained clinical remission.</b> People stay well for a set time and meet the study’s rules for remission.</li></ul><p>OpenMCAS has no trial that measures remission. Its disease modification records are ideas for future studies.</p></section><section class="panel"><h2>Read a study in context</h2><p>Start with who or what was studied. A lab can test human cells in a dish. A trial can test a treatment in people. Check who took part, what the team measured and how long the study lasted.</p><p>For example, one trial of cetirizine measured itching in people with hives. It tells us about those symptoms. It did not track the course of MCAS.</p>${evidenceLink("Cetirizine")}</section><p>If a study raises questions about your care, talk it over with your care team.</p>`;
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
            `<p><b>${language[s.type]}</b><br><span class="plain-summary">${esc(s.plainFinding)}</span><span class="technical-intro">${esc(s.finding)}</span> ${link(s.url, "Source")}</p>`,
        )
        .join("") +
      `<p class="meta">These results apply to the group or cells studied. The atlas has no trial showing that ${esc(name)} leads to lasting remission in MCAS.</p>`;
  }
  get("patientCompound").onchange = patientRecord;
  patientRecord();
}
function render() {
  const [page = "home", slug] = location.pathname.split("/").filter(Boolean);
  const params = new URLSearchParams(location.search);
  const views = {
    home,
    compounds,
    pathways: pathwaysView,
    evidence,
    lab: laboratory,
    registry,
    patients,
    glossary: () => {},
    datasets: () => {},
    integrations: () => {},
  };
  const [legacy, ...query] = location.hash.slice(1).split("?");
  if (Object.hasOwn(views, legacy)) {
    location.replace(
      route(legacy, Object.fromEntries(new URLSearchParams(query.join("?")))),
    );
    return;
  }
  if (page === "compounds" && !slug && params.has("lookup")) {
    location.replace(lookupRoute(params.get("lookup")));
    return;
  }
  if (page === "compounds" && slug) {
    const record = data.compounds.find((r) => r.path === location.pathname);
    if (record) params.set("name", record.name);
  }
  if (page === "pathways" && slug) {
    const target = Object.keys(pathways).find(
      (name) => pathwaySlug(name) === slug,
    );
    if (target) params.set("target", target);
  }
  main.dataset.page = Object.hasOwn(views, page) ? page : "home";
  document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
  (Object.hasOwn(views, page) ? views[page] : home)(params);
  document.querySelectorAll("header a").forEach((a) => {
    if (a.pathname === (page === "home" ? "/" : "/" + page + "/"))
      a.setAttribute("aria-current", "page");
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
  pathways = data.pathways;
  byName = new Map(data.compounds.map((r) => [r.name, r]));
  render();
  activateReading(data.reading, main.dataset.page);
  if (
    new URLSearchParams(location.search).has("other") &&
    main.querySelector("[data-advanced]")
  )
    main.querySelector("[data-advanced]").open = true;
  window.addEventListener("hashchange", () => {
    if (location.hash === "#main") {
      main.focus();
      return;
    }
    if (
      !Object.hasOwn(modules, location.hash.slice(1).split("?")[0]) &&
      !["home", "patients"].includes(location.hash.slice(1))
    )
      return;
    render();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
} catch {
  main.insertAdjacentHTML(
    "beforeend",
    '<p role="status">Interactive tools could not load. Reload to retry.</p>',
  );
}
