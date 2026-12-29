# examples

reference specifications and working applications under `examples/` showing `owl` applied from two-component web apps to multi-agent build protocols.

## state

- small full-stack examples with working code: `examples/todo/` (GraphQL + React) and `examples/poll/` (REST + React)
- multi-component architecture and coordination specs: `examples/fintech-demo/` and `examples/multi-agent-build/`

## capabilities

- demonstrate minimal `owl/` trees (`product.md`, `components/`, `constraints.md`) paired with runnable backend and frontend implementations in `examples/todo/` and `examples/poll/`
- demonstrate multi-component and `behaviors/` decomposition on larger systems in `examples/fintech-demo/` and `examples/multi-agent-build/`
- verify the `examples/todo/` backend and frontend test suites on every push and pull request in CI

## interfaces

exposes:
- `examples/<name>/owl/product.md` - entrypoint specification for each reference example

depends on:
- [spec-format](spec-format.md)

## invariants

- every example places its specification inside its own `owl/` directory with `product.md` at the root
- every relative markdown link inside `examples/*/owl/` resolves to an existing file with zero orphan `.md` files
