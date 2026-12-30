# spec-format

the one-page markdown specification grammar (`SPEC.md`) defining how repositories state what must be true.

## state

- root specification entrypoint (`owl/product.md`) inside the target repository
- optional split files: `owl/components/*.md`, `owl/behaviors/*.md`, and `owl/constraints.md`
- four explicit exception tags: `[unclear: question]`, `[not-implemented: reason]`, `[partial: what is missing]`, and `[deprecated: what replaces it]`

## capabilities

- fit an entire small project inside `owl/product.md` without requiring subdirectories or a separate constraints file
- split growing parts into `components/`, cross-cutting flows into `behaviors/`, and global rules into `constraints.md`, all reachable via relative markdown links from `owl/product.md`
- distinguish required behavior (untagged bullets) from undecided questions, deferred work, partial implementations, and deprecated surfaces via explicit colon-reason tags
- state what only a person can judge as a perceptual requirement, with its judges, question, comparison and pass mark
- mark verbatim requirements with markdown blockquotes (`>`) that implementations must obey to the letter

## interfaces

exposes:
- `SPEC.md` - normative format definition at repository root

## invariants

- every spec file starts with `# <name>` followed by a single-sentence summary
- every `.md` file inside `owl/` is either `owl/product.md` or reachable from `owl/product.md` via relative markdown links
- filenames inside `owl/` use lowercase ASCII letters, digits, and hyphens (`^[a-z0-9-]+\.md$`)
- every `[unclear: ...]`, `[not-implemented: ...]`, `[partial: ...]`, and `[deprecated: ...]` tag carries a non-empty explanation after the colon
