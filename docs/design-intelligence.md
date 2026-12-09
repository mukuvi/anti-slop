# Design intelligence and the anti-slop engine

AntiSlop exists to stop one failure mode: interfaces that function but could belong to any
company. The answer is not a different fixed style. It is a process that makes a specific
decision and writes it down.

## Principles

1. **Specificity before style.** A palette, typeface or background is only good if it serves
   this business, this audience and this task.
2. **One system per project.** A project keeps its tokens and rules. Follow-up work
   continues the system rather than inventing a parallel one.
3. **Restraint is contextual.** Gradients, glass, motion and three-column grids are not
   forbidden. They are findings when they are inappropriate, repetitive or contrary to the
   direction.
4. **Every rejection is explained.** A finding carries evidence, a rationale, a fix and the
   conditions under which the pattern can stay.
5. **The model is not the source of truth.** Static analysis and written rules come first.
   A model adds judgement and code, not invented facts.
6. **Never fake proof.** No testimonials, customer counts or metrics without a source.

## Intent classification

`classifyIntent` uses weighted patterns rather than a fixed menu. It recognizes:

| Intent | Example | Tooling consequence |
| --- | --- | --- |
| `advice` | "Which background fits an architecture studio?" | Direction context, no project scan required |
| `code` | "Build a fintech landing page" | Generate direction, inspect stack, produce code |
| `inspection` | "Inspect this project and suggest improvements" | Read inventory, validate system, no edits |
| `modification` | "Make this website look more premium" | Preserve structure, map changes to tokens, request approval |
| `review` | "Identify everything that looks AI-generated" | Static rules plus optional rendered review |

It returns confidence, the signals that fired, whether a project is required and whether a
browser is needed. The dashboard shows the intent on each answer; the MCP server exposes the
same classification inside `analyze_design`.

Open-ended messages are not forced into a fixed workflow. A message with no strong verb is
treated as a design question and answered with the current project context.

## Direction pipeline

### 1. Read the brief

The generator looks for industry, audience and personality signals.

- Industry keywords: fintech, portfolio, devtool, SaaS, agency, luxury, architecture,
  healthcare, education, commerce, entertainment, public sector, consulting, AI, publishing.
- Audience: an explicit `for ...` phrase, otherwise a default suited to the industry.
- Personality: bold, minimal, premium, technical, warm, editorial, cinematic, trustworthy,
  playful, calm.

### 2. Choose an archetype

Fourteen complete archetypes, each with its own palette, type pairing, layout principles,
background strategy, motion policy, imagery and copy voice:

| Id | Use |
| --- | --- |
| `editorial-ledger` | Fintech, banking, legal, enterprise trust |
| `terminal-atelier` | Developer portfolios and devtools |
| `quiet-luxury` | Luxury, fashion, hospitality, interiors |
| `product-precision` | SaaS and B2B product pages |
| `studio-brut` | Creative agencies and studios |
| `civic-institution` | Public sector, nonprofits, research |
| `clinical-clarity` | Healthcare, therapy, wellness |
| `campus-fieldnotes` | Education and courses |
| `market-stall` | Commerce, food, coffee, retail |
| `architectural-monograph` | Architecture, interiors, furniture |
| `night-shift` | Film, music, games, events |
| `botanical-apothecary` | Beauty, skincare, nutrition |
| `signal-console` | AI, infrastructure, security, data |
| `bauhaus-index` | Consulting, publishing, museums, culture |

Selection is deterministic for a given brief and seed, re-ranked by personality and keywords.
`avoidDirections` prevents a project from receiving the same direction repeatedly. If a
narrow industry has only one candidate, alternatives are drawn from the full catalogue so the
agent can still offer a genuine choice.

The point is not that every fintech must use `editorial-ledger`. The point is that a fintech
receives a considered system rather than defaulting to indigo gradients.

### 3. Apply explicit constraints

A request for a video, photograph, texture, gradient, solid, abstract or layered background
is honored, with a cost:

- **Video** always includes poster-first guidance, muted autoplay limits, a 2.5 Mbps budget,
  a 768px autoplay cutoff, Save-Data handling and reduced-motion support. Risky industries
  receive an explicit warning.
- **Gradient** is built from palette-adjacent hues, never a purple-to-blue default, and never
  applied to text.
- **Photography** includes responsive format and crop guidance.
- **Texture** is confined so tables and forms stay clean.

Colour hints are applied one at a time. If purple is explicitly requested, the result is one
purple accent on a neutral ground, not a purple atmosphere. The rationale says so.

### 4. Build tokens

A base size and modular ratio produce a seven-step hierarchy with real px values, line
heights, weights and tracking. Google Fonts are assembled only from weights the family
actually ships. The result is converted into a `DesignSystem` with semantic colours,
spacing, radii, shadows, component roles, motion, background rules and breakpoints.

## Background decision matrix

| Background | Choose when | Avoid when |
| --- | --- | --- |
| Solid | Data, reading, product UI, public services | The page needs material or place |
| Photography | Product, place, people, craft | There is no licensed, consistent image set |
| Texture | Editorial, paper, material, tactile brands | It sits behind dense forms or tables |
| Video | Entertainment, events, cinematic launches | The content is informational or low-bandwidth |
| Gradient | It encodes data or a deliberate campaign | It is used as generic atmosphere |
| Abstract | Geometry is the brand language | It is a substitute for art direction |
| Layered | One focus artifact needs a surrounding structure | Every layer is decorative |

Every decision names its performance cost. "No video" is a legitimate, common answer.

## Typography intelligence

- One display face carries the voice. One body face carries reading. Mono is for labels,
  data and code.
- A marketing page loads at most two families; three requires a stated reason.
- Display sizes use negative tracking. Body copy is never below 16px on a marketing page.
- The scale ratio is 1.2–1.333 for product UI, 1.333–1.5 for editorial work.
- The same pairing is not reused across unrelated projects; the archetype catalogue has
  distinct display and body fonts.

## The anti-slop catalogue

The rules live in `packages/core/src/rules/definitions.ts`. Each has a category, default
severity, rationale, fix and an `acceptable` clause.

**Colour and atmosphere**

- Purple or blue gradient used as the default atmosphere.
- Gradient-filled headline text.
- Decorative glassmorphism and backdrop blur.
- Random glow, blur blobs and coloured shadows.

**Layout and structure**

- Every surface is a large rounded card.
- A centered hero of badge, headline, paragraph and two equal buttons.
- A full generic SaaS sequence (logo strip, cards, testimonial, pricing).
- Repetitive three-column icon grids.
- Decorative icon density and oversized icon tiles.
- Badge and pill overload.
- Repeated section structure.

**Type and consistency**

- Default Inter-only or incoherent font pairings.
- Arbitrary spacing values mixed with a scale.
- Radius values drifting across components.

**Motion**

- Animation used as decoration, infinite loops, very slow transitions.
- No reduced-motion path.

**Copy and content**

- Generic hero and marketing language.
- Unverified statistics.
- Placeholder testimonials, fake customer names.
- Filler and lorem ipsum.
- Excessive em dashes.

**Rendered checks**

- Horizontal overflow.
- Touch targets below 24px, and form controls below 44px tall.
- Missing alt text.
- Missing form labels.
- Measured contrast below 4.5:1.
- Body text below 12px.
- Broken heading order or multiple h1s.
- Rendered glass and radius drift.

### Context, not prohibition

Examples of deliberate exceptions:

- A developer's terminal product may use a dark grid and a phosphor accent. The grid is
  functional texture and the accent is a state colour.
- A film site may use one muted hero loop with a poster fallback and no audio.
- A data product may use a gradient in a chart because it encodes a value.
- A sticky navigation may use a light blur if text still passes contrast.
- Three equal peers may appear in three columns once.

The rules encode these clauses. The dashboard shows them when a finding is expanded.

## Content quality

`auditCopy` extracts visible text and detects:

- 31 generic marketing phrases, each with a concrete replacement instruction,
- lorem ipsum and "your text here" placeholders,
- percentages and customer counts presented without a source,
- placeholder testimonial names and roles,
- em dash density above one per 150 words, with a minimum volume before the ratio applies.

A number is not automatically fabricated. It is flagged as unverified, because the fix is a
source and date, not necessarily deletion. Invented names and quotes are treated as
fabricated proof and carry critical severity.

## Review scoring

Each finding has a severity weight: critical 18, high 10, medium 5, low 2. The penalty grows
slightly with repeated occurrences, then clamps the score to 0–100.

- A: 90–100
- B: 80–89
- C: 70–79
- D: 60–69
- F: below 60

No source files means **unscored**, not an A. A clean score does not prove good design; it
only means the tracked generic patterns are absent. The UI says this explicitly.

## Design system memory

`directionFromDesignSystem` rebuilds a usable direction from stored tokens. This allows the
agent to continue a project without regenerating a new style. A new direction is produced
only when the project has none or the user explicitly asks for a redesign. Applying one is a
separate approved write.

The `history` array records applied direction ids, so `avoidDirections` can prevent repeats.

## Self-review and iteration

The system prompt requires the agent to check its own output against the anti-slop rules.
After implementation, the visible loop is:

1. Ask for a page or change.
2. Implement it in the project.
3. Run static review.
4. Run rendered review at three widths.
5. Fix findings that are real, document deliberate ones.

The agent cannot take a screenshot it did not take. If Playwright is unavailable, the
response says the rendered pass was skipped.

## Demo mode as a design statement

A demo response is built from the inspector, direction generator, rules and copy audit. It
contains real findings and real token recommendations, clearly labelled as local analysis.
This keeps the product honest and useful before a provider exists, and it keeps tests
deterministic.

## Extending the intelligence

- Add an industry map and archetype for a new vertical.
- Add a rule when a pattern is both recognizable and contextual enough to explain.
- Add a font only with its real weights and a stated character, not because it is popular.
- Add a background treatment only with a performance note and a decision rule.
- Never add a rule that cannot state when the pattern is acceptable.
