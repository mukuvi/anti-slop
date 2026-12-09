# AntiSlop rules for Ridgeway Coffee Roasters

> Generated and maintained by AntiSlop. Read this before changing any UI in this
> project. Last updated 2026-12-09T00:00:00.000Z.

## 1. Design direction

- **Direction:** Market Stall
- **Industry:** ecommerce
- **Audience:** shoppers deciding whether the product is right
- **Personality:** warm
- **Framework:** html

A warm commerce system: cream ground, terracotta action, Fraunces headlines and product photography with honest specifications.

### Principles

- Price and add-to-basket stay within 100px of the product image on mobile.
- Photography is cropped consistently at 4:5.
- No urgency countdowns; availability is stated honestly.

## 2. Tokens are the only source of values

### Colour

| Token | Value |
| --- | --- |
| `background` | `#FBF3E9` |
| `surface` | `#FFFFFF` |
| `ink` | `#241A14` |
| `muted` | `#6E5A4B` |
| `accent` | `#B4471F` |
| `accentInk` | `#FFF6F0` |
| `border` | `#E4D5C4` |
| `support1` | `#3F6C51` |
| `support2` | `#D9A441` |

- Use semantic tokens, never raw hex, in components.
- The accent is for primary actions and state. Do not use it as decoration.
- Do not introduce a new colour without updating this file and `.antislop/config.json`.

### Typography

- Display: **Fraunces**
- Body: **DM Sans**
- Mono: **IBM Plex Mono** (labels, data, code only)
- Scale ratio: 1.333

| Step | Size |
| --- | --- |
| `display` | `67px` |
| `h1` | `51px` |
| `h2` | `38px` |
| `h3` | `28px` |
| `body` | `16px` |
| `small` | `12px` |
| `label` | `11px` |

- Body copy is never smaller than 16px.
- No gradient text. No more than two families on a marketing page.
- Headlines use the display face and negative tracking at large sizes.

### Spacing

Scale: 0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 px. Use only these steps. Arbitrary values such as `p-[13px]` are rejected.

### Radii

| Token | Value |
| --- | --- |
| `none` | `0px` |
| `sm` | `4px` |
| `md` | `8px` |
| `lg` | `12px` |
| `full` | `9999px` |

One radius per component role. Do not mix 6, 8, 10 and 12px on sibling elements.

### Breakpoints

| Name | Width |
| --- | --- |
| `sm` | 640px |
| `md` | 768px |
| `lg` | 1024px |
| `xl` | 1280px |
| `2xl` | 1536px |

## 3. Background rules

- Default: **texture**
- Allowed: texture, solid, photography

- Cream paper ground with a 3% grain tile. Photography is not licensed for the example, so texture carries the material feel.
- When product photography exists, use a consistent 4:5 crop on a neutral surface and remove the grain from product sections.
- Avoid gradient overlays, stock flat-lays, dark moody steam and full-bleed video.

Do not add a video, gradient or texture that is not listed here without asking.

## 4. Motion

- instant: 0ms
- fast: 120ms
- base: 200ms
- slow: 320ms

- Easing: `cubic-bezier(0.2, 0.7, 0.3, 1)`
- Render the final state; keep opacity-only transitions under 120ms.
- Animate state and orientation, never ambience behind body copy.

## 5. Copy

- Write about this specific business. No filler and no generic claims.
- Never invent testimonials, customer counts, awards or metrics. Every number needs a source and date.
- Use at most one em dash per 300 words. Prefer commas, colons and full stops.
- Do not add a badge above a headline unless it carries real release information.

## 6. Anti-slop rules (all severities are contextual)

Reject by default, explain every rejection:

- Purple or blue gradients used as atmosphere; gradient-filled text.
- Glassmorphism and `backdrop-blur` on content cards.
- Random glow blobs, coloured shadows and blur orbs behind copy.
- A centered hero made of badge + headline + paragraph + two buttons.
- Repeated three-column icon-card feature grids.
- Every surface as `rounded-2xl` or `rounded-3xl` with a soft shadow.
- Decorative icons and emoji with no informational role.
- Infinite or attention-seeking animation, and `transition-all`.
- Default Inter-only typography with no display hierarchy.
- Mixed arbitrary spacing and radius values.
- Generic marketing language ("unlock", "supercharge", "seamless", "the future of").
- Placeholder or fabricated content.
- More than one em dash per 300 words.

A pattern is only a finding when it is inappropriate, repetitive or contrary to
this direction. If a pattern is deliberate, document the reason in the change.

## 7. Change policy

- Preserve existing functionality, architecture and information architecture unless explicitly asked.
- Read the existing components before writing new ones. Reuse tokens and primitives.
- Ask for approval before modifying project files.
- Do not run shell commands or install packages without authorization.
- Do not commit secrets, API keys or provider credentials.

## 8. Review checklist

- [ ] Does the page show the product or the work, not a claim about it?
- [ ] Is there one clear primary action per viewport?
- [ ] Are all colours, sizes, spaces and radii from the tokens above?
- [ ] Does it work at 360px, 768px, 1280px?
- [ ] Are focus states visible and contrast measured?
- [ ] Is there any text that could describe any company? Replace it.
- [ ] Is every motion purposeful and reduced-motion safe?
