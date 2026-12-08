# Read the OpenMCAS catalog

The Cloudflare service provides public, read-only access to the research atlas. The live catalog can change after a correction. Use a [dataset release](https://openmcas.org/datasets/) when an analysis needs to be reproducible.

## HTTP API v1

```sh
curl 'https://openmcas.org/api/v1/compounds?q=MRGPRX2&limit=5'
curl https://openmcas.org/api/v1/compounds/evo756
curl 'https://openmcas.org/api/v1/evidence?compound=EVO756'
curl https://openmcas.org/api/v1/pathways
curl https://openmcas.org/api/v1/datasets
```

Lists of compounds and findings return `items`, `total`, `limit` and `offset`. A compound detail response includes the evidence settings, original source URLs, model applicability and interpretation. [OpenAPI specification](https://openmcas.org/openapi.json)

## MCP

Use a Streamable HTTP client with the URL `https://openmcas.org/mcp`. List tools, then call `search_compounds` with `{"query":"KIT","limit":5}` or `get_compound` with `{"name":"EVO756"}`. Requests are stateless. An application can bring its own language model.

## A2A

Discover the [A2A 1.0 agent card](https://openmcas.org/.well-known/agent-card.json). Send a compound name for a record or a target for matching records. Each request receives a direct reply.

```sh
curl https://openmcas.org/a2a \
  -H 'Content-Type: application/json' -H 'A2A-Version: 1.0' \
  -d '{"jsonrpc":"2.0","id":1,"method":"SendMessage","params":{"message":{"messageId":"example-001","role":"ROLE_USER","parts":[{"text":"EVO756"}]}}'
```

## Archive a version

The [first archived catalog](https://doi.org/10.5281/zenodo.24961013) contains the numerical research snapshot before the atlas added its reading aids.

From a committed revision, run `python3 scripts/freeze_dataset.py YYYY-MM-DD.N` with a new release number. The files in `data/releases/<version>/` identify one frozen JSON export. Decompress `research.json.gz` and compare its SHA-256 with `manifest.json`. The version page displays the same hash, source revision and citation. Each new snapshot uses a new directory.

Run `python3 scripts/publish_dataset.py <version> --interactive` to stage and verify the file on Zenodo. It prompts for a Zenodo credential through hidden input or accepts `ZENODO_TOKEN`. Publication records the version DOI in the manifest. Commit that manifest and rebuild the site to publish the DOI. Keep a released snapshot’s contents fixed.

## Reading levels

The Plain English view targets US grades 7–9 for the homepage, 6–8 for patient education and 8–10 for compound summaries. Scientific evidence is written for readers around grades 12–16. Linked methods reports retain graduate-level detail, including model assumptions, validation results and equations. Check the plain text in context with its study setting, keep symbols and reported concentrations in the scientific view, and define specialized terms in the glossary. Readability scores are editorial checks. Understanding the material also depends on a reader’s familiarity with the topic.
