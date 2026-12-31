# owl

a plain-language markdown specification format for software, paired with reference examples and a conformance linter that is specified but not yet implemented.

## components

- [spec-format](components/spec-format.md) - directory layout, section rules, implementation tags, and the idempotent agent build contract
- [examples](components/examples.md) - reference specifications and companion applications demonstrating single-page and multi-component layouts
- [linter](components/linter.md) - command-line validator checking link graphs, orphan files, tag syntax, and section conformance

## behaviors

- [apply-spec](behaviors/apply-spec.md) - reading a specification, reconciling it against repository code, and verifying idempotence

## constraints

see [constraints.md](constraints.md)
