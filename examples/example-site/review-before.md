# Design slop review

**Score:** 0/100 (F) · **Files scanned:** 2 · **Mode:** static

7 high-impact issues across 2 files. Start with: Unverified statistics, logos or testimonials; Every surface is a large rounded card; Repetitive three-column feature grid.

| Severity | Count |
| --- | --- |
| Critical | 1 |
| High | 6 |
| Medium | 3 |
| Low | 4 |

### 1. Unverified statistics, logos or testimonials (critical)

- Rule: `fabricated-social-proof`
- Location: `index.html:116` · 10 occurrences
- Evidence: `Jane Doe`
- Why it matters: Numbers without a source, generic company logos and invented testimonials are false claims. They also read as template content.
- Fix: Verify each claim. Add the source and date, use named customers with permission, or remove the section. Never invent a quote or a metric. "Jane Doe": Use a real, attributed quote with a role and permission, or omit the testimonial. "John Smith": Use a real, attributed quote with a role and permission, or omit the testimonial. "Alex Johnson": Use a real, attributed quote with a role and permission, or omit the testimonial. "CEO at Company": Use a real, attributed quote with a role and permission, or omit the testimonial.

### 2. Every surface is a large rounded card (high)

- Rule: `rounded-card-overload`
- Location: `assets/before.css:35` · 25 occurrences
- Evidence: `18px); backdrop-filter: blur(18px); border-radius: 999px; } .nav-inner { display: flex; align-items: center; gap: 16px; padding`
- Why it matters: A page built from rounded-2xl and rounded-3xl cards with soft shadows has no hierarchy: navigation, content and actions all look equally like floating boxes.
- Fix: Pick one radius token (often 0–4px for editorial systems, 8px for product UI) and use rules, spacing and type weight to create separation. Reserve full rounding for avatars and status pills. 12 of 25 uses are 2xl or 3xl, the most generic card shape.

### 3. Repetitive three-column feature grid (high)

- Rule: `three-column-feature-grid`
- Location: `assets/before.css:171` · 7 occurrences
- Evidence: `d; gap: 22px; margin-top: 36px; } .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); } .card { background: rgba(255,`
- Why it matters: Three icon cards repeated section after section produce a page with no argument and no rhythm. It is a layout chosen by default rather than by content.
- Fix: Let the content choose the shape: a two-column argument, a ruled table, a stepped workflow, a single wide screenshot, or an editorial list. Vary section structure as the argument develops.

### 4. Generic AI marketing language in the hero (high)

- Rule: `generated-hero-copy`
- Location: `index.html:32` · 7 occurrences
- Evidence: `Unlock the power of`
- Why it matters: Phrases such as 'unlock the power', 'supercharge' and 'the future of work' describe nothing a reader can verify. They make a specific product sound interchangeable.
- Fix: State what the product does, for whom, and the measurable change. Replace adjectives with a named task, a time, a constraint or a proof point. "Unlock the power of": State the specific capability the user gains. "seamlessly": Name what connects to what and what the user no longer has to do. "supercharge": Name the task and the measured improvement. "elevate your": Describe the concrete change in the user's work or experience.

### 5. Purple or blue gradient used as the default atmosphere (high)

- Rule: `purple-blue-gradient`
- Location: `assets/before.css:16` · 3 occurrences
- Evidence: `linear-gradient(120deg, #7c3aed 0%, #4f46e5 45%, #2563eb 100%)`
- Why it matters: A violet-to-blue gradient has become the visual signature of generated landing pages. It carries no meaning for the product and flattens brand differentiation.
- Fix: Replace the gradient with the project's own palette: a solid ground, a paper texture, photography, or a gradient between two adjacent palette hues. Keep gradients out of text entirely.

### 6. Placeholder and filler content left in the interface (high)

- Rule: `filler-content`
- Location: project-wide · 3 occurrences
- Evidence: `Lorem ipsum`
- Why it matters: Lorem ipsum, 'your text here' and undocumented placeholders ship as if they were content and make the product untrustworthy.
- Fix: Replace every placeholder with real copy or remove the component until the content exists. Lorem ipsum Lorem ipsum Lorem ipsum

### 7. Full generic SaaS landing structure (high)

- Rule: `generic-saas-layout`
- Location: `index.html:1` · 1 occurrence
- Evidence: `Generic SaaS pattern: signal 1, signal 2, signal 4, signal 5, signal 6, signal 7, signal 8, signal 9`
- Why it matters: Badge, centered headline, two CTAs, logo strip, three feature cards, three more cards, testimonial, pricing, footer is a template, not a design decision. It signals that no one asked what this specific product needs.
- Fix: Rebuild the page around the buying question. Show the product working, name the constraint it removes, replace logo strips with named evidence, and remove any section that exists only to fill the pattern.

### 8. Gradient-filled headline text (medium)

- Rule: `gradient-text`
- Location: `assets/before.css:84` · 3 occurrences
- Evidence: `ar-gradient(90deg, #d8b4fe, #93c5fd); -webkit-background-clip: text; background-clip: text; color: transparent; } .subtitle { max-w`
- Why it matters: Gradient text reduces contrast, breaks in forced-colours and print, and is one of the fastest ways for a page to read as machine-generated.
- Fix: Set the headline in the ink colour. If emphasis is needed, use weight, size or a single accent word in the palette's accent colour.

### 9. Centered hero with badge, headline, paragraph and two buttons (medium)

- Rule: `centered-hero-cliche`
- Location: `assets/before.css:66` · 2 occurrences
- Evidence: `-size: 12px; border-radius: 999px; } .hero { min-height: 100vh; display: flex; flex-direction: column; align-items: center; jus`
- Why it matters: This exact arrangement is the default opening of generated SaaS pages. It delays the product, gives equal weight to two actions and rarely survives contact with real content.
- Fix: Lead with a specific claim and a real artifact. Try an asymmetric split, a full-bleed image, a data table, a terminal, or the product itself. Keep one primary action.

### 10. Untreated default typeface (medium)

- Rule: `default-font`
- Location: `assets/before.css:14` · 1 occurrence
- Evidence: `Inter as the only family`
- Why it matters: A page that loads only Inter or the system stack and changes no weights, tracking or measure has no typographic decision in it.
- Fix: Choose a display face with a point of view, set a real modular scale and adjust tracking at display sizes. Families in use: Inter

### 11. Radius values drift across components (low)

- Rule: `radius-inconsistency`
- Location: `assets/before.css:35` · 4 occurrences
- Evidence: `18px); backdrop-filter: blur(18px); border-radius: 999px; } .nav-inner { display: flex; align-items: center; gap: 16px; padding`
- Why it matters: Mixing 6px, 8px, 10px, 12px and 16px radii across buttons, cards and inputs looks unintentional and undermines the system.
- Fix: Define three radius tokens at most (none/sm, md, full) and apply them by component role.

### 12. Excessive badges, pills and status chips (low)

- Rule: `badge-pill-overload`
- Location: `assets/before.css:58` · 4 occurrences
- Evidence: `color: rgba(255, 255, 255, 0.75); } .badge { display: inline-block; border: 1px solid rgba(255, 255, 255, 0.3); background: rgba(25`
- Why it matters: Multiple rounded pills compete for attention and make hierarchy unclear. A 'New' badge above the hero is decoration pretending to be information.
- Fix: Keep one status mechanism. Use plain small caps or mono labels for metadata instead of a pill for every attribute.

### 13. Glass panels and backdrop blur used decoratively (low)

- Rule: `glassmorphism`
- Location: `assets/before.css:33` · 2 occurrences
- Evidence: `tion: sticky; top: 16px; z-index: 10; margin: 16px auto; width: min(1100px, calc(100% - 32px)); background: rgba(255, 255, 255, 0.1); borde…`
- Why it matters: Blurred translucent cards lower text contrast, cost compositing performance, and are frequently applied to every surface without a functional reason.
- Fix: Use a solid surface token with a hairline border. Reserve translucency for one overlay where seeing content behind it is genuinely useful.

### 14. Excessive em dashes in interface copy (low)

- Rule: `em-dash-overuse`
- Location: project-wide · 1 occurrence
- Evidence: `Replace most em dashes with commas, colons or full stops. Keep at most one per 300 words.`
- Why it matters: Dense em-dash use is a recognizable generated-copy tic. It also interrupts reading on small screens.
- Fix: Use commas, colons or full stops. Keep at most one em dash per 300 words, and never more than one in a hero. Replace most em dashes with commas, colons or full stops. Keep at most one per 300 words.

> Static analysis is heuristic. Confirm each finding against the rendered page before changing code.
>
> Patterns are only flagged when repeated, decorative or contrary to the project direction.

