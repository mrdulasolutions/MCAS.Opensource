"""Refresh a bounded ClinicalTrials.gov fallback for the OpenMCAS registry search."""

import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen
from urllib.request import Request

FIELDS = (
    "NCTId,BriefTitle,OverallStatus,Phase,Condition,InterventionName,InterventionType,LastUpdatePostDate"
)
queries = ["mast cell activation syndrome", "systemic mastocytosis", "MRGPRX2", "EVO756", "EP262"]
rows = {}
for q in queries:
    params = urlencode({"query.term": q, "pageSize": 50, "fields": FIELDS, "format": "json"})
    with urlopen(
        Request(
            "https://clinicaltrials.gov/api/v2/studies?" + params, headers={"Accept": "application/json"}
        ),
        timeout=25,
    ) as response:
        for study in json.load(response)["studies"]:
            p = study["protocolSection"]
            rows[p["identificationModule"]["nctId"]] = study
path = Path(__file__).resolve().parents[1] / "data/mcp/registry-snapshot.json"
path.write_text(
    json.dumps(
        {
            "retrieved_at": datetime.now(timezone.utc).isoformat(),
            "queries": queries,
            "studies": list(rows.values()),
        },
        ensure_ascii=False,
        separators=(",", ":"),
    )
    + "\n"
)
print("Archived", len(rows), "registry records")
