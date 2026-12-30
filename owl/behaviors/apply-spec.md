# apply-spec

two-phase synchronous specification and asynchronous convergence workflow by which a lead agent updates `owl/` and worker sub-agents reconcile repository code against it.

## flow

1. **phase 1 — synchronous specification update (lead agent)**: in live dialogue with the author, the lead agent edits `owl/product.md` and linked `components/`, `behaviors/`, and `constraints.md` files to record exact declarative requirements or clear `[not-implemented: ...]` tags on items selected for work, writing zero implementation code during this synchronous turn.
2. **phase 2 — asynchronous implementation convergence (sub-agents)**: once the `owl/` update lands, delegated sub-agents read `owl/product.md` and follow every relative markdown link across `components/`, `behaviors/`, and `constraints.md`.
3. sub-agents compare every untagged requirement, interface, invariant, and constraint against the repository's source files and tests.
4. if any `[unclear: question]` tag blocks a decision on the requested work, the sub-agent stops and surfaces the question to the lead agent and author instead of guessing.
5. sub-agents implement missing required capabilities and fix code that contradicts untagged statements or blockquoted rules, leaving `[not-implemented: ...]` and `[deprecated: ...]` items untouched unless explicitly unwrapped in phase 1.
6. sub-agents verify every checkable invariant, differential referee, and test suite passes without editing `owl/` to match pre-existing code defects.

## failure modes

- `owl/product.md` is missing or links to a non-existent relative path: agent reports the missing spec file before changing code.
- an untagged requirement conflicts with existing code: the spec wins; agent updates the code rather than weakening `owl/`.
- a requirement carries `[unclear: question]`: agent asks the user to resolve the question before building that part.
- applying the same unchanged `owl/` specification a second time produces a diff: violates the idempotence rule in `SPEC.md` ("applying the same spec twice changes nothing the second time").
