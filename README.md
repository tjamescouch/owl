# owl

<img width="200" height="250" alt="Screenshot 2026-02-22 at 6 07 40 AM" src="https://github.com/user-attachments/assets/5841df51-db6c-42a0-b426-559f1ca406fb" />

**A plain-language spec format for software.**

"Draw two circles, then draw the rest of the owl."

To write a spec is to *speckify*. Owls wear spectacles.

You write what must be true, in markdown. An agent reads it, compares it with your code, and builds what is missing.

## Start

Create `owl/product.md` inside your repository:

```markdown
# snip

a link shortener.

## capabilities

- create a short link for a url
- redirect a short code to its url

## invariants

- a code never changes its target
- an unknown code returns 404
```

Then tell your agent: *read SPEC.md, then build owl/product.md.*

When a part outgrows the page, give it its own file inside `owl/`:

```
repo/
└── owl/
    ├── product.md        # what this is. required.
    ├── components/       # the parts
    ├── behaviors/        # flows that cross parts
    └── constraints.md    # rules that apply everywhere
```

That is all of it. There is no parser, no schema and nothing to install. The full format is one page: [SPEC.md](SPEC.md). For words like "nice", see [perceptual requirements](docs/perceptual-requirements.md).

## Examples

| Spec | Built from it |
|------|---------------|
| [todo](examples/todo/owl/product.md) | [React and GraphQL app](examples/todo) |
| [poll](examples/poll/owl/product.md) | [React and REST app](examples/poll) |

Larger ones: [fintech-demo](examples/fintech-demo/owl/product.md) and [multi-agent-build](examples/multi-agent-build/owl/product.md).

To run the todo example: start `examples/todo/backend` with `npm ci && npm start`, then `examples/todo/frontend` with `npm ci && npm run dev`. Backend tests need the API on port 4005. The poll API needs `ws` from its lockfile (`npm ci` in `examples/poll/backend`).

## License

[MIT](LICENSE)
