# owl

owl describes software in markdown. you write what must be true. an agent builds what is missing.

## files

```
repo/
└── owl/
    ├── product.md        # what this is. required.
    ├── components/       # the parts
    │   └── api.md
    ├── behaviors/        # flows that cross parts
    │   └── checkout.md
    └── constraints.md    # rules that apply everywhere
```

- a project's spec lives in `owl/` at the root of its repository, never in a sibling repository or parallel directory.
- only `owl/product.md` is required. a small project fits in it: any section below can live there.
- move a part into its own file when it outgrows the page.
- `product.md` links to every other file. a file nothing links to is not part of the spec.
- filenames are lowercase, with hyphens between words.

## sections

every file starts with `# name` and one sentence saying what it is. every section is optional. leave out the empty ones.

| file | section | says |
|------|---------|------|
| product | `## components` | a link and a few words for each part |
| | `## behaviors` | a link and a few words for each flow |
| | `## constraints` | a link to the rules |
| component | `## state` | what it owns |
| | `## capabilities` | what it can do |
| | `## interfaces` | what it exposes, and what it depends on |
| | `## invariants` | what is always true |
| | `## perceptions` | what a person must see, hear or feel |
| behavior | `## flow` | what happens, as numbered steps |
| | `## failure modes` | what can go wrong, and what happens then |
| constraints | any heading | rules, grouped however reads best |

## example

a whole spec, in three files.

`product.md`

```markdown
# snip

a link shortener.

## components

- [api](components/api.md) - creates and resolves short links

## constraints

see [constraints.md](constraints.md)
```

`components/api.md`

```markdown
# api

http service that stores links and redirects to them.

## state

- links: short code, target url, visit count

## capabilities

- create a short link for a url
- redirect a short code to its url
- count visits [not-implemented: waiting on the privacy review]

## interfaces

exposes:
- `POST /links` - create a link, returns its code
- `GET /:code` - redirect to the target

## invariants

- a code never changes its target
- an unknown code returns 404
```

`constraints.md`

```markdown
# constraints

## stack

- node, sqlite

## security

- reject targets that are not http or https

## codes

> short codes are exactly 7 characters, a-z and 0-9.
```

## writing

- **say what, not how.** "remembers the user between visits", not "sets a cookie". technology choices go in `constraints.md`.
- **be checkable.** a reader can tell whether each line is true. "responds within 200 ms", not "fast".
- **say it once.** link to a fact instead of repeating it.
- **keep it plain.** present tense for facts, imperative for rules, one idea per bullet.
- **quote what is exact.** a blockquote is followed to the letter. use it rarely.

## perceptual requirements

some requirements are settled only by a person: the page looks nice, the rain sounds close. a **perceptual requirement** keeps that word and says what would prove it.

```markdown
## perceptions

- the chart page looks nice. [partial: built, not yet judged]
  - judges: 40 people who read charts at work and have not seen it
  - asked: "which page looks nicer?", beside a page the author calls nice, sides shuffled, names hidden
  - passes: 26 or more choose ours
```

- **name the judges, the question, the comparison and the pass mark**, all before anyone looks. until then the line is `[unclear: question]`.
- **the tag comes off when people pass it**, with the result and its date in place of the tag. a big enough change to what they saw puts the tag back.
- **a measurement can guard it, never prove it.** contrast and spacing can be checked on every build. they do not make a page nice.
- **people are the ground truth. a vision model can stand in for them** once it has matched their answers on examples it was not tuned on. the result then says `by proxy`. before that, its opinion is a hint and the tag stays.

how to run one: [docs/perceptual-requirements.md](docs/perceptual-requirements.md).

## tags

a line without a tag is required. a tag marks a line that is not simply true yet, and always says why.

| tag | means |
|-----|-------|
| `[unclear: question]` | nobody has decided. ask, don't guess. |
| `[not-implemented: reason]` | known gap. leave it until asked. |
| `[partial: what is missing]` | some of it works. |
| `[deprecated: what replaces it]` | on its way out. don't build on it. |

## up-specifying

to **up-specify** is to raise a spec's resolution: the same requirements, said more exactly. it is the one edit to the spec an agent makes after building, and only when asked.

- **sharpen what is now exactly true.** the measured tolerance, the rule and the order it applies in, what the coverage is, what is refused by name. a fact a reader can check, in place of a word they cannot.
- **add what should be true, tagged.** a capability or invariant the system wants is `[not-implemented: reason]`. a decision that is the author's is `[unclear: question]`. this is how an agent brings an idea to an author who reads the spec and skims the code.
- **more precise, not longer.** no changelog and no account of the work: present tense, what must be true.
- **never weaken a requirement to match the code.** a gap keeps its tag and says what is missing.

## for agents

1. **synchronous spec update, asynchronous execution.** the lead agent updates `owl/` synchronously with the author to define or revise what must be true. once `owl/` is committed, worker sub-agents execute asynchronously against the specification to make the implementation, tests, and proofs match it.
2. read `product.md` and every file it links to.
3. compare the spec with the code.
4. build what is missing. fix what contradicts the spec.
5. leave tagged gaps alone unless asked. ask about anything unclear.
6. the spec wins. never edit it to match the code unless asked.

applying the same spec twice changes nothing the second time.
