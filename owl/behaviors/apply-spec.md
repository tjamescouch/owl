# apply-spec

how an agent reads an `owl/` specification, reconciles it with the codebase, and converges in one pass.

## flow

1. agent reads `owl/product.md` and follows every relative markdown link across `components/`, `behaviors/`, and `constraints.md`.
2. agent compares every untagged requirement, interface, invariant, and constraint against the repository's source files and tests.
3. if any `[unclear: question]` tag blocks a decision on the requested work, agent stops and asks the user instead of guessing.
4. agent implements missing required capabilities and fixes code that contradicts untagged statements or blockquoted rules, leaving `[not-implemented: ...]` and `[deprecated: ...]` items untouched unless explicitly asked.
5. agent verifies every checkable invariant and test suite passes without editing `owl/` to match pre-existing code defects.

## failure modes

- `owl/product.md` is missing or links to a non-existent relative path: agent reports the missing spec file before changing code.
- an untagged requirement conflicts with existing code: the spec wins; agent updates the code rather than weakening `owl/`.
- a requirement carries `[unclear: question]`: agent asks the user to resolve the question before building that part.
- applying the same unchanged `owl/` specification a second time produces a diff: violates the idempotence rule in `SPEC.md` ("applying the same spec twice changes nothing the second time").
