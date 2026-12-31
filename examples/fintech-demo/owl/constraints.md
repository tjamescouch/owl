# Constraints

security, compliance, stack, and testing rules for the fintech demo.

## Security

- All data in transit: TLS 1.3 [not-implemented: demo servers speak plain HTTP]
- Secrets: Never hardcode; use environment variables or vault
- Authentication: JWT with RS256, short expiry [partial: demo uses HS256 with JWT_SECRET and a 15 minute expiry]
- No plain text passwords or API keys

## Compliance

- KYC/AML: Integrate with verifiable credential standards [not-implemented: no credential issuer in the demo]
- GDPR: Data minimization, right to erasure [not-implemented: demo stores in-memory balances only]
- Audit logs: Immutable, tamper-proof for all actions [partial: payments append to an in-memory log]

## Stack

- Backend: Node.js, Express, with helmet for security headers
- Frontend: React, with secure headers and input sanitization [partial: banking demo has no sanitizer beyond React defaults]
- Database: PostgreSQL with row-level security [not-implemented: demo uses in-memory state]
- ML: TensorFlow.js or scikit-learn, no external data without consent [not-implemented: fraud scoring is a handful of rules]

## Performance

- API response < 200ms
- Scalable to 1000 RPS [not-implemented: single-process demo servers]

## Testing

- 100% unit test coverage for security-critical paths [partial: payment amount, auth, and VaR paths have regression tests]
- E2E tests for user flows [not-implemented: no browser E2E suite]
