const el = (id) => document.getElementById(id);
const spec = JSON.parse(el("api-config").textContent);
const doc = el("workbench").closest(".api-doc");
const operation = el("operation");
const fields = el("api-fields");
const responseCopy = doc.querySelector('[data-copy="response-json"]');
const protocolNames = ["rest", "mcp", "a2a"];
const examples = {
  q: "KIT",
  compound: "EVO756",
  slug: "evo756",
  limit: "3",
  offset: "0",
};
const labels = {
  q: "Search query",
  compound: "Compound name",
  slug: "Compound slug",
  limit: "Limit",
  offset: "Offset",
};
let protocol = "rest",
  currentRequest,
  responseText = "",
  pending;

function field(name, label, value, { multiline = false, ...attrs } = {}) {
  const wrapper = document.createElement("label");
  wrapper.textContent = label;
  const input = document.createElement(multiline ? "textarea" : "input");
  input.name = name;
  Object.assign(input, attrs);
  input.value = value;
  wrapper.append(input);
  fields.append(wrapper);
}
function selectProtocol(next, selected) {
  protocol = next;
  for (const button of doc.querySelectorAll(".protocols button"))
    button.setAttribute("aria-pressed", String(button.value === next));
  const choices =
    next === "rest"
      ? Object.entries(spec.rest).map(([id, e]) => [id, "GET " + e.path])
      : next === "mcp"
        ? [
            ["list", "List available tools"],
            ...Object.keys(spec.tools).map((k) => [k, k]),
          ]
        : [["SendMessage", "SendMessage"]];
  operation.replaceChildren(
    ...choices.map(([id, text]) => new Option(text, id)),
  );
  operation.value = choices.some(([id]) => id === selected)
    ? selected
    : { rest: "getCompound", mcp: "get_compound", a2a: "SendMessage" }[next];
  configure();
}
function configure() {
  const id = operation.value;
  fields.replaceChildren();
  if (protocol === "rest") {
    const endpoint = spec.rest[id];
    el("op-help").textContent = endpoint.summary + ".";
    for (const p of endpoint.parameters) {
      const attrs =
        p.schema.type === "integer"
          ? { type: "number", min: p.schema.minimum, step: 1 }
          : { type: "text" };
      if (p.schema.maximum !== undefined) attrs.max = p.schema.maximum;
      if (p.name === "slug") attrs.pattern = "[a-z0-9]+(-[a-z0-9]+)*";
      field(p.name, labels[p.name] || p.name, examples[p.name] || "", {
        ...attrs,
        required: p.required,
      });
    }
  } else if (protocol === "mcp") {
    el("op-help").textContent =
      id === "list"
        ? "Initialize the connection and retrieve the server’s tool schemas."
        : "Initialize the connection and call this tool with JSON arguments.";
    if (id !== "list")
      field(
        "arguments",
        "Tool arguments (JSON)",
        JSON.stringify(spec.tools[id], null, 2),
        { multiline: true, rows: 5, spellcheck: false, required: true },
      );
  } else {
    el("op-help").textContent =
      "Send a compound name or target to the catalog agent.";
    field("message", "Message", "EVO756", { required: true, maxLength: 200 });
  }
  refresh();
}
function requests() {
  const values = Object.fromEntries(new FormData(el("request-form"))),
    id = operation.value;
  if (!el("request-form").checkValidity())
    throw Error("Check the required fields and parameter ranges.");
  if (protocol === "rest") {
    let path = spec.rest[id].path;
    const params = new URLSearchParams();
    for (const p of spec.rest[id].parameters) {
      const value = values[p.name].trim();
      if (p.in === "path")
        path = path.replace("{" + p.name + "}", encodeURIComponent(value));
      else if (value !== "") params.set(p.name, value);
    }
    return [{ path: path + (params.size ? "?" + params : ""), method: "GET" }];
  }
  const post = (path, headers, body) => ({
    path,
    method: "POST",
    headers,
    body,
  });
  if (protocol === "a2a") {
    const text = values.message.trim();
    if (!text) throw Error("Enter a compound name or target.");
    return [
      post("/a2a", spec.a2aHeaders, {
        jsonrpc: "2.0",
        id: 1,
        method: "SendMessage",
        params: {
          message: {
            messageId: crypto.randomUUID(),
            role: "ROLE_USER",
            parts: [{ text }],
          },
        },
      }),
    ];
  }
  let params = {};
  if (id !== "list") {
    let args;
    try {
      args = JSON.parse(values.arguments);
    } catch {
      throw Error("Enter valid JSON for the tool arguments.");
    }
    if (!args || typeof args !== "object" || Array.isArray(args))
      throw Error("Tool arguments must be a JSON object.");
    params = { name: id, arguments: args };
  }
  const headers = { ...spec.mcpHeaders, "MCP-Protocol-Version": spec.protocol };
  return [
    post("/mcp", spec.mcpHeaders, spec.initialize),
    post("/mcp", headers, spec.ready),
    post("/mcp", headers, {
      jsonrpc: "2.0",
      id: 2,
      method: id === "list" ? "tools/list" : "tools/call",
      params,
    }),
  ];
}
const quote = (s) => "'" + s.replaceAll("'", "'\"'\"'") + "'";
function command(req) {
  const lines = ["curl -sS " + quote(spec.base + req.path)];
  for (const [key, value] of Object.entries(req.headers || {}))
    lines.push("  -H " + quote(key + ": " + value));
  if (req.body)
    lines.push("  --data-binary " + quote(JSON.stringify(req.body)));
  return lines.join(" \\\n");
}
function refresh() {
  pending?.abort();
  pending = null;
  currentRequest = null;
  responseText = "";
  el("response-json").textContent = "";
  el("response-view").hidden = true;
  responseCopy.disabled = true;
  const copy = doc.querySelector('[data-copy="request-command"]');
  const agentCopy = doc.querySelector('[data-copy="agent-request"]');
  const handoff = el("agent-request");
  handoff.hidden = true;
  handoff.textContent = "";
  try {
    currentRequest = requests();
    el("request-command").textContent = currentRequest
      .map(command)
      .join("\n\n");
    const interpret = {
      rest: "Read the JSON response. For a paginated result, distinguish the returned items from the total number of matches.",
      mcp:
        operation.value === "list"
          ? "Report the available tool names from result.tools."
          : "Check result.isError, then read result.structuredContent. Include citations, evidence settings and limitations from that envelope.",
      a2a: "Read the agent reply in result.message.parts and retain its source links.",
    };
    handoff.textContent = [
      "Run this OpenMCAS " +
        protocol.toUpperCase() +
        " request in a POSIX shell. No API key is required.",
      el("request-command").textContent,
      interpret[protocol] +
        " If the request fails, report the returned error. Treat model predictions as research hypotheses.",
    ].join("\n\n");
    el("response-status").textContent =
      "Send a request to see the live response.";
  } catch (e) {
    el("request-command").textContent = "";
    el("response-status").textContent = e.message;
  }
  agentCopy.disabled = !currentRequest;
  copy.disabled = !currentRequest;
  el("run-request").disabled = !currentRequest;
}
async function send(event) {
  event.preventDefault();
  if (!currentRequest) return;
  const controller = new AbortController();
  pending = controller;
  const timer = setTimeout(() => controller.abort(), 25000);
  const start = performance.now();
  el("run-request").disabled = true;
  responseCopy.disabled = true;
  el("response-view").hidden = true;
  el("response-status").textContent = "Sending request…";
  try {
    for (const [i, req] of currentRequest.entries()) {
      const response = await fetch(req.path, {
        method: req.method,
        headers: req.headers,
        body: req.body ? JSON.stringify(req.body) : undefined,
        signal: controller.signal,
      });
      const raw = await response.text();
      if (pending !== controller) return;
      let body;
      try {
        body = JSON.parse(raw);
      } catch {}
      const failed = !response.ok || body?.error || body?.result?.isError;
      if (i !== currentRequest.length - 1 && !failed) continue;
      responseText = body === undefined ? raw : JSON.stringify(body, null, 2);
      const max = 16000;
      el("response-json").textContent = responseText.slice(0, max);
      el("response-view").hidden = !responseText;
      responseCopy.disabled = !responseText;
      const detail =
        body?.error?.message || body?.result?.structuredContent?.data?.error;
      el("response-status").textContent =
        "HTTP " +
        response.status +
        " · " +
        Math.round(performance.now() - start) +
        " ms" +
        (failed ? " · Request failed" + (detail ? " · " + detail : "") : "") +
        (responseText.length > max
          ? " · Preview shortened. Copy JSON for the full response."
          : "");
      break;
    }
  } catch (e) {
    if (pending === controller)
      el("response-status").textContent =
        e.name === "AbortError"
          ? "Request timed out. You can retry."
          : "Could not reach the service. You can retry.";
  } finally {
    clearTimeout(timer);
    if (pending === controller) {
      pending = null;
      el("run-request").disabled = false;
    }
  }
}
async function copy(button) {
  const target = el(button.dataset.copy);
  const text =
    target.id === "response-json" ? responseText : target.textContent;
  try {
    if (navigator.clipboard?.writeText)
      await navigator.clipboard.writeText(text);
    else {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      let success;
      try {
        success = document.execCommand("copy");
      } finally {
        area.remove();
        button.focus();
      }
      if (!success) throw Error();
    }
    button.dataset.original ??= button.textContent;
    button.textContent = "Copied";
    el("copy-status").textContent = "Copied to clipboard.";
    clearTimeout(button.restoreTimer);
    button.restoreTimer = setTimeout(
      () => (button.textContent = button.dataset.original),
      1600,
    );
  } catch {
    if (target.id === "agent-request") target.hidden = false;
    if (target.id === "response-json") target.textContent = responseText;
    const range = document.createRange();
    range.selectNodeContents(target);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    el("copy-status").textContent =
      "Clipboard unavailable. Select and copy the text manually.";
    button.textContent = "Copy manually";
    setTimeout(
      () => (button.textContent = button.dataset.original || "Copy"),
      1800,
    );
  }
}
function readHash() {
  const hash = location.hash.slice(1);
  const next = protocolNames.find(
    (p) => hash === p || hash.startsWith(p + "-"),
  );
  if (next) {
    selectProtocol(next, hash.slice(next.length + 1));
    el("explorer").scrollIntoView();
  }
}
doc.addEventListener("click", (event) => {
  const b = event.target.closest("[data-copy]");
  if (b) {
    copy(b);
    return;
  }
  const protocolButton = event.target.closest(".protocols button");
  if (protocolButton) {
    selectProtocol(protocolButton.value);
    history.replaceState(null, "", "#" + protocolButton.value);
    return;
  }
  const endpoint = event.target.closest('a[href^="#rest-"]');
  if (endpoint && location.hash === endpoint.hash) {
    readHash();
  }
});
operation.onchange = () => {
  configure();
  history.replaceState(null, "", "#" + protocol + "-" + operation.value);
};
fields.oninput = refresh;
el("request-form").onsubmit = send;
el("workbench").hidden = false;
doc.classList.add("interactive");
selectProtocol("rest");
readHash();
window.addEventListener("hashchange", readHash);
