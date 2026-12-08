const controls = document.querySelector("#reading-controls");
const dialog = document.querySelector("#term-definition");
const article = document.querySelector("main");
let mode = "plain";
try {
  if (localStorage.getItem("openmcas-reading") === "scientific")
    mode = "scientific";
} catch {}
function applyMode(updateDetails = true) {
  document.documentElement.dataset.reading = mode;
  for (const b of controls.querySelectorAll("button"))
    b.setAttribute("aria-pressed", String(b.value === mode));
  if (updateDetails)
    for (const d of article.querySelectorAll("[data-advanced]"))
      d.open = mode === "scientific";
}
controls.hidden = false;
applyMode();
controls.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  mode = b.value;
  try {
    localStorage.setItem("openmcas-reading", mode);
  } catch {}
  applyMode();
};
export function activateReading(reading, page) {
  applyMode();
  controls.hidden = ["glossary", "datasets", "integrations"].includes(page);
  if (
    article.querySelector(".intro") &&
    reading.sections[page] &&
    page !== "home" &&
    !article.querySelector(".intro.plain-summary")
  ) {
    const intro = article.querySelector(".intro");
    intro.classList.add("technical-intro");
    const plain = document.createElement("p");
    plain.className = "intro plain-summary";
    plain.textContent = reading.sections[page];
    intro.after(plain);
  }
  const terms = new Map(
    Object.keys(reading.glossary).map((t) => [t.toLowerCase(), t]),
  );
  const escaped = [...terms.keys()]
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(
    "(?<![\\p{L}\\p{N}])(" + escaped.join("|") + ")(?![\\p{L}\\p{N}])",
    "giu",
  );
  const skip =
    "a,button,select,option,label,summary,script,style,h1,h2,h3,h4,code,pre,th,output,nav";
  function annotate(root) {
    if (root.nodeType !== 1 || root.closest(skip)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (node.parentElement.closest(skip)) continue;
      const text = node.nodeValue,
        matches = [...text.matchAll(pattern)];
      if (!matches.length) continue;
      const fragment = document.createDocumentFragment();
      let last = 0;
      for (const match of matches) {
        fragment.append(text.slice(last, match.index));
        const term = terms.get(match[0].toLowerCase()),
          a = document.createElement("a");
        a.className = "term";
        a.dataset.term = term;
        a.textContent = match[0];
        a.href = "/glossary/#" + reading.termIds[term];
        fragment.append(a);
        last = match.index + match[0].length;
      }
      fragment.append(text.slice(last));
      node.replaceWith(fragment);
    }
  }
  if (page !== "glossary") {
    annotate(article);
    new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes)
          if (n.nodeType === 1 && n.isConnected) annotate(n);
    }).observe(article, { childList: true, subtree: true });
  }
  article.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-term]");
    if (
      !a ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.altKey ||
      typeof dialog.showModal !== "function"
    )
      return;
    e.preventDefault();
    dialog.querySelector("h2").textContent = a.dataset.term;
    dialog.querySelector("p").textContent = reading.glossary[a.dataset.term];
    dialog.querySelector("a").href = a.href;
    dialog.showModal();
  });
}
