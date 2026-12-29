# linter

command-line auditor that checks any repository's `owl/` tree for structural, link, tag, and section conformance against [spec-format](spec-format.md).

## state

- target `owl/` directory path and discovered `.md` file graph rooted at `owl/product.md`
- collected diagnostics: missing entrypoint, orphan files, broken relative links, malformed tags, filename violations, and invalid section headings

## capabilities

- verify `owl/product.md` exists, starts with `# <name>` and a one-sentence summary, and reaches every `.md` file under `owl/` with zero orphans and zero broken relative links [not-implemented: zero-dependency owl lint CLI checking orphan files, broken links, untagged gaps, and SPEC.md section conformance]
- enforce lowercase hyphenated filenames, allowed section headings per file role (`product`, `component`, `behavior`, `constraints`), and non-empty reasons on all four bracketed tags [not-implemented: zero-dependency owl lint CLI checking orphan files, broken links, untagged gaps, and SPEC.md section conformance]
- audit `owl/` against repository code or test manifests to flag untagged implementation gaps [not-implemented: zero-dependency owl lint CLI checking orphan files, broken links, untagged gaps, and SPEC.md section conformance]

## interfaces

exposes:
- `owl lint [path]` - exits `0` when the target `owl/` specification conforms to `SPEC.md`, or `1` with file-and-line diagnostics [not-implemented: zero-dependency owl lint CLI checking orphan files, broken links, untagged gaps, and SPEC.md section conformance]

depends on:
- [spec-format](spec-format.md)

## invariants

- running the linter never mutates any file in `owl/` or the target repository
- any orphan `.md` file under `owl/`, unresolved relative link, bare tag without `: <reason>`, or non-lowercase filename causes a non-zero exit status
