# Example site: a generated SaaS page, then a deliberate coffee roaster

This example exists to show the loop AntiSlop is built for: review a real page,
name the generic patterns, choose a direction from the business rather than a
template, implement inside the project, then review the rendered result.

The business is fictional: **Ridgeway Coffee Roasters**, a small-batch roaster in
Vermont. The content is specific so the design decisions have something real to
serve. There are no invented customers, testimonials or statistics in the
improved page.

## Structure

```
example-site/
  before/
    index.html          # deliberately generic SaaS landing page
    assets/before.css
  after/
    index.html          # improved, responsive page
    assets/site.css
    assets/site.js
    .antislop/
      config.json       # palette, type scale, spacing, radii, motion, background rules
      rules.md          # generated rules, adjusted for the missing photography
  review-before.md      # CLI output for before/
  review-after.md       # CLI output for after/
```

Open `before/index.html` and `after/index.html` in a browser, or serve the
improved page:

```sh
cd examples/example-site/after
python3 -m http.server 8099

# from the repository root
node packages/cli/dist/index.js review examples/example-site/after \
  --url http://127.0.0.1:8099/
```

## What the review catches in `before/`

The page is intentionally built from the default generated pattern:

- A purple-to-blue gradient across the whole viewport and gradient-filled text.
- A glass navigation pill, a badge above the headline, and two equal CTAs.
- A centered hero followed by three feature cards, then three more cards.
- Fake customer names, a "Trusted by 10,000+ companies" strip, a 99.9% uptime
  claim, and lorem ipsum left in the page.
- Rounded-3xl cards with large coloured shadows, glow on the primary card, and
  emoji used as feature icons.
- Generic copy: unlock, supercharge, seamless, elevate, the future of.
- Inter as the only family, with no display hierarchy.

Static review: **0/100 (F)**, with 1 critical, 6 high, and multiple medium and
low findings. The full output is in `review-before.md`. These are not universal
bans; each one is a finding because it is unsupported by the business and
repeated as a default.

## The direction for `after/`

`antislop init` was run with this brief:

> Ridgeway Coffee Roasters, a small-batch coffee roaster in Vermont selling three
> weekly lots to home brewers. Warm, handmade, direct, not corporate.

It selected **Market Stall**:

| Token | Value |
| --- | --- |
| Background | `#FBF3E9` |
| Surface | `#FFFFFF` |
| Ink | `#241A14` |
| Accent | `#B4471F` |
| Border | `#E4D5C4` |
| Type | Fraunces display, DM Sans body, IBM Plex Mono labels |
| Radius | 4px |
| Motion | Purposeful, 160ms state changes only |

The generator proposed photography. No product photography is licensed for this
example, so `.antislop/config.json` records a deliberate override to a 3% paper
texture and explains when to replace it. That is the intended workflow: the
system is written down and can be revised on purpose, not reinvented on every
prompt.

## What changed in the design

- **Hierarchy from type and rules.** One display face, a real scale and hairline
  rules replace card shadows. The hero is a two-column argument, not a centered
  badge-headline-two-buttons stack.
- **A specific hero.** "Coffee roasted on Tuesdays, ground for your kitchen"
  states a schedule and a task. The supporting copy explains batch size, cupping
  and collection.
- **One working artifact.** A typographic coffee bag and a lot card show what is
  on the shelf. The bag is CSS, not stock imagery.
- **Commerce as a list, not three identical cards.** Three lots appear as ruled
  rows with origin, process, altitude, tasting notes and price. The row shape
  follows the content.
- **Honest content.** No testimonials, no user counts, no awards, no lorem ipsum.
  The only proof is operational: roast day, batch size, collection window.
- **Background with a reason.** Cream paper with a faint grain because the
  product is tactile and there is no licensed photograph. No gradient, no video,
  no glass.
- **Accessibility.** Visible labels, a skip link, 44px controls, visible focus
  rings, semantic headings and tables, a reduced-motion block, and contrast
  measured by the rendered review.
- **Responsive behaviour.** The layout is checked at 1440, 834 and 390px with no
  horizontal overflow. The lot rows reflow, the bag card becomes a single column,
  and the newsletter stacks.
- **Small functionality preserved.** The basket count and newsletter confirmation
  work in `assets/site.js` without a framework.

## Result

Static review: **100/100 (A)**, no findings in 2 files. Rendered review at
1440px, 834px and 390px: no overflow, no contrast failures, no undersized
controls, no console errors.

A clean score is not proof of good design. It only means the tracked generic
patterns are absent. The value is the direction, the written system and the
rendered evidence, not the number.

## Regenerate the reports

```sh
node packages/cli/dist/index.js review examples/example-site/before --markdown \
  > examples/example-site/review-before.md

node packages/cli/dist/index.js review examples/example-site/after --markdown \
  > examples/example-site/review-after.md
```

To see the full rendered report with screenshots:

```sh
cd examples/example-site/after
python3 -m http.server 8099
# in another terminal, from the repository root
node packages/cli/dist/index.js review examples/example-site/after \
  --url http://127.0.0.1:8099/ --all
```

Screenshots are written under `after/.antislop/screenshots/` and are ignored by
git.
