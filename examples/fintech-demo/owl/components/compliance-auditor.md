# Compliance Auditor

Automated tool to check code and processes against financial regulations.

## State

- Repository of regulatory specs (KYC, AML, GDPR)
- Audit reports and findings
- Compliance score

## Capabilities

- Parse OWL specs for compliance requirements [partial: reads product, components, and constraints]
- Scan codebase for violations (e.g., unencrypted data) [partial: flags hardcoded secrets]
- Generate remediation plans [not-implemented: report lists findings only]
- Schedule recurring audits [not-implemented: CLI runs once]

## Interfaces

Exposes:
- CLI command: `node index.js <spec-dir> [code-dir]`
- API endpoint: POST /audit with spec and code payloads [not-implemented: CLI only]
- Report viewer: Web dashboard for findings [not-implemented: JSON on stdout]

Depends on:
- Code parser (e.g., ESLint plugins for security)
- Regulatory database (mock or integrated)

## Invariants

- Audits are reproducible: Same input = same output
- No false positives > 5%
- Reports include evidence citations