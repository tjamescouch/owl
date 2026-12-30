# constraints

format, writing, and license rules for `owl`.

## format stability

> `SPEC.md` fits on a single page and requires zero parser, schema, or installation to author by hand.

- keep the specification format pure GitHub Flavored Markdown
- place every project's specification in `owl/` at the root of its own repository, never in a sibling repository or parallel directory

## writing discipline

- state what must be true, not implementation mechanics; keep technology choices in `constraints.md`
- write falsifiable, checkable bullets rather than subjective adjectives; a word only a person can judge becomes a perceptual requirement, as `SPEC.md` defines it
- state each fact once and link to it instead of duplicating prose across files
- use present tense for facts, imperative mood for rules, and one idea per bullet
- reserve markdown blockquotes (`>`) for exact rules that must be followed to the letter

## license

- MIT (`LICENSE`)
