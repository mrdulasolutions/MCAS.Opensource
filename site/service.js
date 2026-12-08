import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";

const base = "https://openmcas.org";
const context =
  "The composite score ranks research hypotheses. Individual scores do not establish benefit or safety in people.";
const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers });
const rpcError = (id, code, message) =>
  json({ jsonrpc: "2.0", id, error: { code, message } });
const fail = (message, status) => json({ error: message }, status);
const slug = (r) => r.path.split("/")[2];
let cachedCatalog;
async function catalog(env) {
  if (cachedCatalog) return cachedCatalog;
  const response = await env.ASSETS.fetch(base + "/research.json");
  if (!response.ok) throw Error("Missing research catalog");
  cachedCatalog = await response.json();
  return cachedCatalog;
}
function summary(r) {
  return {
    name: r.name,
    slug: slug(r),
    url: base + r.path,
    target: r.target,
    evidence: r.types,
    source: r.source,
    plainSummary: r.plainSummary,
  };
}
function matches(data, query) {
  const q = query.trim().toLowerCase();
  return data.compounds.filter((r) =>
    [r.name, slug(r), r.target, r.mechanism].some((v) =>
      v.toLowerCase().includes(q),
    ),
  );
}
function record(data, key) {
  const q = key.trim().toLowerCase();
  const r = data.compounds.find(
    (r) => slug(r) === q || r.name.toLowerCase() === q,
  );
  return r
    ? {
        ...r,
        url: base + r.path,
        studies: data.studies.filter((s) => s.compound === r.name),
        interpretation: context,
      }
    : null;
}
function page(values, url) {
  const number = (key, fallback, max) => {
    const v = url.searchParams.get(key);
    return v === null
      ? fallback
      : /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) && Number(v) <= max
        ? Number(v)
        : NaN;
  };
  const offset = number("offset", 0, Number.MAX_SAFE_INTEGER),
    limit = number("limit", 25, 100);
  if (!Number.isInteger(offset) || !Number.isInteger(limit) || limit < 1)
    return fail("Use a nonnegative offset and a limit from 1 to 100.", 400);
  return json({
    total: values.length,
    offset,
    limit,
    items: values.slice(offset, offset + limit),
  });
}
async function api(url, env) {
  const path = url.pathname.replace(/\/$/, "");
  if (path === "/api/v1")
    return json({
      version: "v1",
      documentation: base + "/integrations/",
      openapi: base + "/openapi.json",
      resources: ["compounds", "evidence", "pathways", "datasets"],
    });
  if (path === "/api/v1/datasets")
    return env.ASSETS.fetch(base + "/datasets/releases.json");
  const data = await catalog(env);
  if (path === "/api/v1/compounds")
    return page(
      matches(data, url.searchParams.get("q") || "").map(summary),
      url,
    );
  if (path.startsWith("/api/v1/compounds/")) {
    const r = record(data, path.slice("/api/v1/compounds/".length));
    return r ? json(r) : fail("Unknown compound.", 404);
  }
  if (path === "/api/v1/evidence") {
    const key = url.searchParams.get("compound");
    return page(
      data.studies.filter(
        (s) => !key || s.compound.toLowerCase() === key.toLowerCase(),
      ),
      url,
    );
  }
  if (path === "/api/v1/pathways")
    return json(
      Object.entries(data.pathways).map(([name, p]) => ({
        name,
        steps: p.slice(0, 3),
        context: p[3],
        source: p[4],
        url:
          base +
          "/pathways/" +
          (name === "FcεRI" ? "fceri" : name.toLowerCase()) +
          "/",
      })),
    );
  return fail("Unknown API route.", 404);
}
async function mcp(request, env) {
  const server = new McpServer(
    { name: "openmcas-catalog", version: "1.0.0" },
    { instructions: context },
  );
  const annotations = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  };
  server.registerTool(
    "search_compounds",
    {
      description:
        "Search published names, targets or mechanisms. Results include canonical records and evidence settings.",
      inputSchema: {
        query: z.string().trim().min(1).max(160),
        limit: z.number().int().min(1).max(50).default(10),
      },
      annotations,
    },
    async ({ query, limit }) => {
      const rows = matches(await catalog(env), query);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              total: rows.length,
              items: rows.slice(0, limit).map(summary),
            }),
          },
        ],
      };
    },
  );
  server.registerTool(
    "get_compound",
    {
      description:
        "Retrieve a published compound record with source-linked findings and model limitations.",
      inputSchema: { name: z.string().trim().min(1).max(200) },
      annotations,
    },
    async ({ name }) => {
      const r = record(await catalog(env), name);
      return {
        isError: !r,
        content: [
          { type: "text", text: r ? JSON.stringify(r) : "Unknown compound." },
        ],
      };
    },
  );
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
async function a2a(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, "Invalid JSON.");
  }
  if (
    !body ||
    body.jsonrpc !== "2.0" ||
    !["string", "number"].includes(typeof body.id) ||
    typeof body.method !== "string"
  )
    return rpcError(null, -32600, "Invalid request.");
  const { id, method, params = {} } = body;
  const result = (value) => json({ jsonrpc: "2.0", id, result: value });
  const version =
    request.headers.get("A2A-Version") ||
    new URL(request.url).searchParams.get("A2A-Version");
  if (version !== "1.0") return rpcError(id, -32009, "Use A2A-Version: 1.0.");
  if (method === "ListTasks")
    return result({ tasks: [], totalSize: 0, pageSize: 0, nextPageToken: "" });
  if (["GetTask", "CancelTask"].includes(method))
    return rpcError(id, -32001, "Task not found.");
  if (
    [
      "SendStreamingMessage",
      "SubscribeToTask",
      "GetExtendedAgentCard",
    ].includes(method)
  )
    return rpcError(id, -32004, "Operation unavailable.");
  if (method.includes("PushNotification"))
    return rpcError(id, -32003, "Push notifications are unavailable.");
  if (method !== "SendMessage")
    return rpcError(id, -32601, "Method not found.");
  const msg = params?.message;
  if (
    !msg ||
    msg.role !== "ROLE_USER" ||
    typeof msg.messageId !== "string" ||
    !msg.messageId ||
    !Array.isArray(msg.parts) ||
    !msg.parts.length
  )
    return rpcError(
      id,
      -32602,
      "Supply a user message with a messageId and text parts.",
    );
  if (msg.taskId) return rpcError(id, -32001, "Task not found.");
  if (
    msg.parts.some(
      (p) =>
        typeof p?.text !== "string" ||
        p.data !== undefined ||
        p.url !== undefined ||
        p.raw !== undefined,
    )
  )
    return rpcError(id, -32005, "Send text parts.");
  if (msg.contextId !== undefined && typeof msg.contextId !== "string")
    return rpcError(id, -32602, "Invalid contextId.");
  const modes = params.configuration?.acceptedOutputModes;
  if (
    modes !== undefined &&
    (!Array.isArray(modes) || modes.some((v) => typeof v !== "string"))
  )
    return rpcError(id, -32602, "Invalid acceptedOutputModes.");
  if (modes?.length && !modes.includes("text/plain"))
    return rpcError(id, -32005, "This skill returns text/plain.");
  const q = msg.parts
    .map((p) => p.text)
    .join(" ")
    .trim();
  if (!q || q.length > 200)
    return rpcError(
      id,
      -32602,
      "Send a compound name or target of up to 200 characters.",
    );
  const data = await catalog(env),
    r = record(data, q);
  const text = r
    ? [
        r.name,
        r.plainSummary,
        r.url,
        ...r.studies.map((s) => s.type + " — " + s.finding + " " + s.url),
        context,
      ].join("\n")
    : matches(data, q)
        .slice(0, 10)
        .map((r) => r.name + " — " + base + r.path)
        .join("\n") || "No catalog matches. Search by compound name or target.";
  return result({
    message: {
      messageId: crypto.randomUUID(),
      contextId: msg.contextId || crypto.randomUUID(),
      role: "ROLE_AGENT",
      parts: [{ text }],
    },
  });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      path = url.pathname;
    const isApi = path === "/api/v1" || path.startsWith("/api/v1/");
    if (!isApi && path !== "/mcp" && path !== "/a2a")
      return env.ASSETS.fetch(request);
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": isApi
            ? "GET, HEAD, OPTIONS"
            : "POST, OPTIONS",
          "Access-Control-Allow-Headers":
            "Accept, Content-Type, A2A-Version, MCP-Protocol-Version, MCP-Session-Id",
        },
      });
    if (isApi) {
      if (!["GET", "HEAD"].includes(request.method))
        return new Response(null, {
          status: 405,
          headers: { Allow: "GET, HEAD, OPTIONS" },
        });
      const res = await api(url, env),
        headers = new Headers(res.headers);
      headers.set("Access-Control-Allow-Origin", "*");
      return new Response(request.method === "HEAD" ? null : res.body, {
        status: res.status,
        headers,
      });
    }
    if (request.method !== "POST")
      return new Response(null, {
        status: 405,
        headers: { Allow: "POST, OPTIONS" },
      });
    if (
      !(request.headers.get("content-type") || "")
        .toLowerCase()
        .startsWith("application/json")
    )
      return fail("Expected application/json.", 415);
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin)
      return fail("Origin is not permitted.", 403);
    const reader = request.body?.getReader();
    if (!reader) return fail("A request body is required.", 400);
    const chunks = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        return fail("Request exceeds 64 KiB.", 413);
      }
      chunks.push(value);
    }
    request = new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: new Blob(chunks),
    });
    return path === "/mcp" ? mcp(request, env) : a2a(request, env);
  },
};
