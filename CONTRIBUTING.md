# Contributing to OpenMCAS

Patients, clinicians, chemists, ML researchers, and skeptics are welcome.
Contributions are licensed under the MIT License in [LICENSE](LICENSE).

This file is the short map. The full guide — role-specific routes, the PR
flow, and style notes — is [docs/how_to_contribute.md](docs/how_to_contribute.md).

## Ways in

- **Compounds, triggers, hypotheses, wet-lab pre-registration, academic and nonprofit partnerships** — the issue templates under [`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE/).
- **Anonymous response observations** (compound, route, onset, what did not work; no PHI) — the [response observation template](.github/ISSUE_TEMPLATE/response_observation.md). The canonical filled-in example is [issue #1](https://github.com/mrdulasolutions/MCAS.Opensource/issues/1) (buccal diphenhydramine, ~10 minute onset). Match that shape.
- **Code and data** — fork, branch off `main`, and if you touch `data/` run `python scripts/build_compound_library.py` and `python scripts/validate_smiles.py` before opening a pull request. See [docs/how_to_contribute.md](docs/how_to_contribute.md).

## Conduct and safety

- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — how we treat patients, contributors, and criticism. No medical advice in issues, pull requests, or commit messages. No PHI.
- [SECURITY.md](SECURITY.md) — two reporting paths. A patient-safety concern is a public issue tagged `safety`. A software vulnerability is a private GitHub Security Advisory, not a public issue.
- [docs/disclaimers.md](docs/disclaimers.md) — hypothesis-generation only. Do not self-diagnose or self-treat.
