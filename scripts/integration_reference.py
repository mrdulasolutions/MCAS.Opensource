"""Build the browsable and Markdown API reference from the published REST contract."""

import json
from html import escape
from string import Template

from research_catalog import ROOT

BASE = "https://openmcas.org"
PROTOCOL = "2025-11-25"
AGENT = """Connect to OpenMCAS at https://openmcas.org/mcp using Streamable HTTP. No API key is required.
List tools, then call get_compound with {"name":"EVO756"}. Read structuredContent.data and cite the returned sources. Report evidence settings, conflicting evidence and limitations alongside the finding. Treat model predictions as research hypotheses.
If MCP is unavailable, run:
curl -sS 'https://openmcas.org/api/v1/compounds/evo756'
For another task, inspect tool schemas before choosing the tool and its arguments."""
CLIENTS = {
    "Codex": "codex mcp add openmcas --url https://openmcas.org/mcp",
    "Claude Code": "claude mcp add --transport http openmcas https://openmcas.org/mcp",
}
REST_START = "curl -sS 'https://openmcas.org/api/v1/compounds/evo756'"
MCP_HEADERS = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"}
A2A_HEADERS = {"Content-Type": "application/json", "A2A-Version": "1.0"}


def rpc(method, params, request_id=1):
    return {"jsonrpc": "2.0", "id": request_id, "method": method, "params": params}


def curl_post(path, headers, payload):
    lines = [
        f"curl -sS '{BASE}{path}'",
        *(f"  -H '{k}: {v}'" for k, v in headers.items()),
        "  --data-binary '"
        + json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("'", "'\"'\"'")
        + "'",
    ]
    return " \\\n".join(lines)


def reference_page(Page, openapi):
    page = Page(
        "/integrations/",
        "API & MCP reference",
        "Query the mast cell research catalog from your browser, terminal or agent. No API key is required.",
    )
    examples = json.loads((ROOT / "site/mcp-examples.json").read_text())
    endpoints = {
        v["get"]["operationId"]: {
            "path": p,
            "summary": v["get"]["summary"],
            "parameters": v["get"].get("parameters", []),
        }
        for p, v in openapi["paths"].items()
    }
    init = rpc(
        "initialize",
        {
            "protocolVersion": PROTOCOL,
            "capabilities": {},
            "clientInfo": {"name": "openmcas-reference", "version": "1.0"},
        },
    )
    ready = {"jsonrpc": "2.0", "method": "notifications/initialized"}
    call = rpc("tools/call", {"name": "get_compound", "arguments": examples["get_compound"]}, 2)
    message = rpc(
        "SendMessage",
        {"message": {"messageId": "example-1", "role": "ROLE_USER", "parts": [{"text": "EVO756"}]}},
    )
    commands = [curl_post("/mcp", MCP_HEADERS, init)] + [
        curl_post("/mcp", {**MCP_HEADERS, "MCP-Protocol-Version": PROTOCOL}, p) for p in [ready, call]
    ]
    a2a_command = curl_post("/a2a", A2A_HEADERS, message)
    config = {
        "base": BASE,
        "rest": endpoints,
        "tools": examples,
        "protocol": PROTOCOL,
        "initialize": init,
        "ready": ready,
        "mcpHeaders": MCP_HEADERS,
        "a2aHeaders": A2A_HEADERS,
    }
    rows = []
    for key, e in endpoints.items():
        params = ", ".join(p["name"] for p in e["parameters"]) or "None"
        rows.append(
            f'<tr><th scope="row"><a href="#rest-{escape(key)}"><code>{escape(e["path"])}</code></a></th><td>{escape(e["summary"])}</td><td>{escape(params)}</td></tr>'
        )

    def client_block(label, command, ident):
        return f'<section><div class="code-heading"><h3>{label}</h3><button class="copy-action" data-copy="{ident}" aria-label="Copy {label} command">Copy</button></div><pre><code id="{ident}">{escape(command)}</code></pre></section>'

    template = Template((ROOT / "site/templates/integrations.html").read_text())
    page.html = [
        template.substitute(
            title=escape(page.title),
            description=escape(page.summary),
            prompt=escape(AGENT),
            clients="".join(
                client_block(k, v, "install-" + str(i)) for i, (k, v) in enumerate(CLIENTS.items())
            ),
            endpoint_rows="".join(rows),
            rest_command=escape(REST_START),
            mcp_command=escape("\n\n".join(commands)),
            a2a_command=escape(a2a_command),
            config=json.dumps(config, ensure_ascii=False).replace("<", "\\u003c"),
        )
    ]
    page.md.extend(
        [
            "## Connect an agent",
            AGENT,
            *(f"### {k}\n\n```sh\n{v}\n```" for k, v in CLIENTS.items()),
            "## REST endpoints",
            *(f"- GET `{e['path']}` — {e['summary']}" for e in endpoints.values()),
            f"```sh\n{REST_START}\n```",
            "## MCP smoke test",
            "Initialize, acknowledge initialization, then retrieve EVO756.",
            "```sh\n" + "\n\n".join(commands) + "\n```",
            "## A2A smoke test",
            f"```sh\n{a2a_command}\n```",
            "## MCP tool examples",
            *(f"- `{k}` with `{json.dumps(v, ensure_ascii=False)}`" for k, v in examples.items()),
            f"[OpenAPI]({BASE}/openapi.json) · [MCP response schema]({BASE}/api/v1/mcp-response-schema) · [A2A agent card]({BASE}/.well-known/agent-card.json)",
        ]
    )
    return page
