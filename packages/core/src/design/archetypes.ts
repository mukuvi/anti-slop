import type { BackgroundDecision, DesignDirection, Palette } from "../types.js";

export interface Archetype {
  id: string;
  name: string;
  summary: string;
  industries: string[];
  personality: string[];
  keywords: string[];
  palette: Palette;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  scaleRatio: number;
  baseSize: number;
  layout: DesignDirection["layout"];
  background: BackgroundDecision;
  motion: DesignDirection["motion"];
  imagery: DesignDirection["imagery"];
  copy: DesignDirection["copy"];
  antiSlop: string[];
  avoid: string[];
}

export const ARCHETYPES: Archetype[] = [
  {
    id: "editorial-ledger",
    name: "Editorial Ledger",
    summary:
      "A financial publication more than a SaaS product: warm paper, deep green ink, tabular numbers, and rules that behave like a printed ledger.",
    industries: ["fintech", "banking", "insurance", "accounting", "legal", "enterprise"],
    personality: ["trustworthy", "precise", "calm", "informed"],
    keywords: ["trust", "clarity", "regulation", "precision", "longevity"],
    palette: {
      background: "#F4F1E8",
      surface: "#FCFAF4",
      ink: "#14201A",
      muted: "#59655D",
      accent: "#1F5A43",
      accentInk: "#F7F5EC",
      border: "#D9D4C5",
      support: ["#9A4B1E", "#3D5A73"],
      rationale:
        "Warm paper keeps a money product from feeling like every other cold blue dashboard, while deep green carries institutional steadiness. Colour is reserved for state and proof, not decoration.",
      contrastNotes: [
        "Ink on background passes AA for body text.",
        "Accent is used for links, positive deltas and one primary action per view.",
      ],
    },
    displayFont: "Newsreader",
    bodyFont: "IBM Plex Sans",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.333,
    baseSize: 17,
    layout: {
      structure: "Twelve-column editorial grid with a persistent left gutter for labels and a wide content measure.",
      grid: "12 columns, 24px gutter, asymmetric 8/4 splits for proof and product panels.",
      density: "spacious",
      cornerRadius: "2px",
      maxWidth: "1200px",
      principles: [
        "Hairline rules replace card shadows; sections are separated like columns in a broadsheet.",
        "Numerals are tabular and right aligned wherever money or percentages appear.",
        "One accent action per viewport; everything else is ink, rule and whitespace.",
      ],
      sectionRhythm: [
        "Masthead with a one-sentence claim and an audited metric",
        "Explanatory column beside a live product detail",
        "Evidence band with named sources, not logos-only",
        "Plain-language FAQ with numbered questions",
      ],
    },
    background: {
      type: "texture",
      layers: [
        "Warm paper base (#F4F1E8)",
        "1.5% fibre grain via an inline SVG noise tile",
        "Hairline rules at section edges",
      ],
      rationale:
        "A fintech audience needs calm and credibility. Paper grain adds tactility without competing with data, and avoids the default dark gradient hero.",
      performanceNotes: "One 4KB tiled SVG; no hero image download; text paints immediately.",
      avoid: ["Purple-blue gradients", "Glowing dashboard mockups", "Abstract 3D coins"],
      css: "background-color:#F4F1E8; background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.035'/%3E%3C/svg%3E\");",
    },
    motion: {
      level: "restrained",
      principles: [
        "Numbers count up once on first view, then stop.",
        "Section reveals are opacity-only over 200ms with a 40ms stagger.",
        "Respect prefers-reduced-motion by rendering final state immediately.",
      ],
      durations: ["120ms", "200ms", "320ms"],
      easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
      avoid: ["Parallax", "Marquees", "Infinite glow pulses"],
    },
    imagery: {
      strategy: "Data figures and one documentary photograph of real work, never abstract finance imagery.",
      treatment: "Desaturated warm photograph, 3:2, full-bleed within the content column.",
      rationale: "A single human image earns more trust than a wall of stock skyscrapers.",
    },
    copy: {
      voice: "Plain, specific, and accountable. Claims carry a number, a date or a source.",
      headlineExamples: [
        "Treasury operations, without the reconciliation queue",
        "Settlement in hours, not business days",
      ],
      avoid: ["Empower", "Seamless", "Unlock the power of", "The future of finance"],
    },
    antiSlop: [
      "No gradient text or purple hero glow.",
      "No three-column feature grid; use a two-column argument with evidence.",
      "No rounded-2xl card wall; sections are ruled, not boxed.",
    ],
    avoid: ["Dark neon dashboard", "Floating glass cards", "Stock handshake photography"],
  },

  {
    id: "terminal-atelier",
    name: "Terminal Atelier",
    summary:
      "A working studio for a developer: phosphor accent, tight monospace labels, real code artifacts, and an interface that looks operated rather than marketed.",
    industries: ["developer", "portfolio", "devtool", "opensource", "engineering"],
    personality: ["technical", "direct", "expressive", "crafted"],
    keywords: ["craft", "systems", "code", "clarity", "personality"],
    palette: {
      background: "#0C0D0E",
      surface: "#151718",
      ink: "#E9E7E1",
      muted: "#9B9EA0",
      accent: "#D8FF3E",
      accentInk: "#111307",
      border: "#2B2E30",
      support: ["#7BD8B0", "#E5A23C"],
      rationale:
        "Near-black rather than blue-black, with a phosphor accent borrowed from instrument panels. The accent is rare and functional: focus rings, active states and one call to action.",
      contrastNotes: [
        "Body ink on background passes AAA.",
        "Accent ink is always dark on the lime fill, never white.",
      ],
    },
    displayFont: "Space Grotesk",
    bodyFont: "IBM Plex Sans",
    monoFont: "JetBrains Mono",
    scaleRatio: 1.25,
    baseSize: 16,
    layout: {
      structure: "Asymmetric split: narrow metadata rail, wide artifact canvas, occasional full-width proof strip.",
      grid: "12 columns with a 3/9 emphasis; content is left-aligned, never centered by default.",
      density: "compact",
      cornerRadius: "0px",
      maxWidth: "1320px",
      principles: [
        "Show the work: code, commits, screenshots and benchmarks instead of adjectives.",
        "Monospace is a label system, not body copy.",
        "Borders are 1px hairlines; no card shadows.",
      ],
      sectionRhythm: [
        "Name, role and one verifiable claim",
        "Selected work with constraints and outcomes",
        "A small, honest 'now' list",
        "Contact with a direct address",
      ],
    },
    background: {
      type: "layered",
      layers: [
        "Solid #0C0D0E base",
        "Faint 32px engineering grid at 3% opacity",
        "One soft radial wash behind the primary artifact only",
      ],
      rationale:
        "A developer portfolio benefits from a workshop surface. The grid signals systems thinking; the single wash draws attention to the project that matters.",
      performanceNotes: "CSS only, no image payload. The radial wash is a gradient, not a blur filter.",
      avoid: ["Particle networks", "Purple aurora gradients", "Glass panels"],
      css: "background-color:#0C0D0E; background-image:linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px); background-size:32px 32px;",
    },
    motion: {
      level: "purposeful",
      principles: [
        "Hover states shift 2px, not 12px.",
        "One staggered entrance for the work list, 40ms apart.",
        "No looping animation except a cursor in a code sample.",
      ],
      durations: ["80ms", "160ms", "280ms"],
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      avoid: ["Typewriter loops", "Rotating 3D objects", "Scroll hijacking"],
    },
    imagery: {
      strategy: "Real project screenshots, annotated, plus one portrait with directional light.",
      treatment: "Screenshots on the grid with 1px borders; portrait desaturated by 15%.",
      rationale: "Work samples are the imagery. Decorative abstract art would weaken the evidence.",
    },
    copy: {
      voice: "First person, specific, comfortable with constraints. No third-person self-promotion.",
      headlineExamples: [
        "I build tools that make large codebases legible",
        "Frontend systems, shipped and maintained",
      ],
      avoid: ["Passionate developer", "Turning ideas into reality", "Code wizard"],
    },
    antiSlop: [
      "No purple gradient hero behind a laptop mockup.",
      "No skill-percentage bars or five-star ratings.",
      "No 'Trusted by' strip invented for a personal site.",
    ],
    avoid: ["Centered hero with two pills", "Glassmorphism", "Lottie illustrations"],
  },

  {
    id: "quiet-luxury",
    name: "Quiet Luxury",
    summary:
      "An image-led editorial system with bone paper, oxblood detail, classical serif headlines and enough silence to let the product carry the page.",
    industries: ["luxury", "fashion", "jewellery", "hospitality", "interior", "travel"],
    personality: ["assured", "sophisticated", "restrained", "sensual"],
    keywords: ["material", "heritage", "silence", "proportion", "detail"],
    palette: {
      background: "#F3EFE7",
      surface: "#FBF8F1",
      ink: "#191512",
      muted: "#6C635A",
      accent: "#7A2E1E",
      accentInk: "#FBF5EA",
      border: "#D8CFC0",
      support: ["#A67C52", "#2F3B33"],
      rationale:
        "Bone and oxblood read as material rather than interface. There are no bright primaries competing with photography, and no gradients at all.",
      contrastNotes: [
        "Ink on bone passes AAA for headlines and AA for body.",
        "Oxblood is reserved for small caps links and the single booking action.",
      ],
    },
    displayFont: "Cormorant Garamond",
    bodyFont: "Jost",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.414,
    baseSize: 16,
    layout: {
      structure: "Wide margins, full-bleed photography, text set in a narrow measure with generous leading.",
      grid: "12 columns with 10vw outer margins; content often occupies 4 columns only.",
      density: "spacious",
      cornerRadius: "0px",
      maxWidth: "1440px",
      principles: [
        "Images are the layout; type is set into the negative space they leave.",
        "No shadows on images, no rounded masks, no hover zoom beyond 1.02.",
        "Small caps and letterspacing carry hierarchy instead of size alone.",
      ],
      sectionRhythm: [
        "Full-bleed campaign image with one line of copy",
        "Material story in a narrow column",
        "Product detail at 1:1 with quiet specifications",
        "Boutique addresses and a single contact action",
      ],
    },
    background: {
      type: "photography",
      layers: [
        "Bone paper fallback (#F3EFE7)",
        "One full-bleed editorial photograph per view, art-directed",
        "A 1px oxblood rule as the only ornament",
      ],
      rationale:
        "The product is the atmosphere. Photography does the emotional work; gradients or video would read as advertising rather than craft.",
      performanceNotes:
        "Serve AVIF/WebP at responsive widths with a warm LQIP; never autoplay video on mobile data.",
      avoid: ["Autoplay loops", "Gradient overlays", "Stock smiling models"],
    },
    motion: {
      level: "restrained",
      principles: [
        "Image crossfades of 400ms on gallery navigation only.",
        "Text fades in once at 250ms; no repeated entrance animations.",
        "Hover reveals a caption, not a scale transform.",
      ],
      durations: ["250ms", "400ms", "600ms"],
      easing: "cubic-bezier(0.25, 0.1, 0.25, 1)",
      avoid: ["Parallax", "Cursor followers", "Marquee product rails"],
    },
    imagery: {
      strategy: "Commissioned or licensed editorial photography with consistent light and art direction.",
      treatment: "Warm neutral grade, 4:5 and 3:2 crops, full-bleed, no border radius.",
      rationale: "A consistent grade across images is what separates luxury from a stock-photo collage.",
    },
    copy: {
      voice: "Sparse and material. Describe origin, process and feel; never claim status.",
      headlineExamples: [
        "Cut from a single hide",
        "Made in Florence, in editions of forty",
      ],
      avoid: ["Elevate your style", "Unforgettable experience", "Luxury redefined"],
    },
    antiSlop: [
      "No gradient text; no purple.",
      "No card grid of products on rounded tiles.",
      "No autoplaying hero video with a centered white headline.",
    ],
    avoid: ["Glassmorphism", "Neon accents", "Dashboard-like statistics"],
  },

  {
    id: "product-precision",
    name: "Product Precision",
    summary:
      "A product-led system built on neutral paper, burnt-orange action, tight sans headlines and screenshots that show the actual interface.",
    industries: ["saas", "productivity", "b2b", "analytics", "operations", "startup"],
    personality: ["competent", "direct", "modern", "useful"],
    keywords: ["workflow", "evidence", "speed", "clarity", "adoption"],
    palette: {
      background: "#F5F4F0",
      surface: "#FFFFFF",
      ink: "#121417",
      muted: "#5B6068",
      accent: "#C2410C",
      accentInk: "#FFF8F4",
      border: "#DCDAD3",
      support: ["#0F766E", "#52525B"],
      rationale:
        "Neutral paper keeps the product screenshot dominant. Burnt orange is unmistakably an action colour and avoids the indigo-purple default of B2B SaaS.",
      contrastNotes: [
        "Accent on paper passes AA for large text and UI components; body links use a darker shade.",
        "Muted text is never used for essential labels.",
      ],
    },
    displayFont: "Archivo",
    bodyFont: "Instrument Sans",
    monoFont: "JetBrains Mono",
    scaleRatio: 1.25,
    baseSize: 16,
    layout: {
      structure: "Product-first: claim, real screenshot, proof, workflow detail, pricing, objection handling.",
      grid: "12 columns, 24px gutter, 7/5 hero split with the screenshot bleeding right.",
      density: "balanced",
      cornerRadius: "4px",
      maxWidth: "1240px",
      principles: [
        "Every section answers a buying question; no section exists to fill space.",
        "Screenshots are real, annotated and current, not abstract mockups.",
        "One accent action per band; secondary actions are outlined.",
      ],
      sectionRhythm: [
        "Specific claim plus live product shot",
        "One workflow told in three steps, not nine features",
        "Customer evidence with a named person and role",
        "Pricing with a clear recommendation",
      ],
    },
    background: {
      type: "solid",
      layers: [
        "Neutral paper (#F5F4F0)",
        "White product surfaces",
        "A single faint grid behind the hero screenshot",
      ],
      rationale:
        "The interface is the hero. A solid surface protects screenshot legibility and keeps the page fast; gradients would only add visual noise.",
      performanceNotes: "No hero video. One optimised screenshot per breakpoint.",
      avoid: ["Purple gradient mesh", "Floating glass cards", "Glowing orbs"],
    },
    motion: {
      level: "purposeful",
      principles: [
        "Reveal product UI with a 240ms clip-path or opacity transition.",
        "Feature tabs switch instantly with a 120ms underline move.",
        "No entrance animation on copy that is needed for comprehension.",
      ],
      durations: ["120ms", "240ms", "360ms"],
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      avoid: ["Scroll-jacked storytelling", "Floating 3D objects", "Infinite pulses"],
    },
    imagery: {
      strategy: "Current product screenshots and one real team photograph.",
      treatment: "Screenshots framed by a 1px border with a restrained 8% shadow; no fake browser chrome.",
      rationale: "Buyers discount illustration; a legible screenshot of the real workflow does the persuading.",
    },
    copy: {
      voice: "Verb-led and specific. Name the task, the time saved and the constraint.",
      headlineExamples: [
        "Close the month in an afternoon",
        "Approvals that do not stall in chat",
      ],
      avoid: ["Supercharge", "Seamlessly", "Next-generation", "All-in-one platform"],
    },
    antiSlop: [
      "No three identical feature cards repeated twice.",
      "No 'Trusted by 10,000 teams' without named customers.",
      "No badge above the headline saying 'Introducing the future of work'.",
    ],
    avoid: ["Rounded-3xl card wall", "Purple/blue gradient CTA", "Generic AI copy"],
  },

  {
    id: "studio-brut",
    name: "Studio Brut",
    summary:
      "A confident studio sheet: oversized condensed type, ink borders, one hot accent, visible grid and a deliberate absence of soft cards.",
    industries: ["agency", "creative", "design", "advertising", "production"],
    personality: ["bold", "opinionated", "playful", "precise"],
    keywords: ["attitude", "contrast", "work", "scale", "rhythm"],
    palette: {
      background: "#F2F0EB",
      surface: "#FFFFFF",
      ink: "#0D0D0D",
      muted: "#585858",
      accent: "#E8442A",
      accentInk: "#FFF7F3",
      border: "#0D0D0D",
      support: ["#1D4ED8", "#14532D"],
      rationale:
        "Paper white with true black borders and a single hot red. This is a print palette: no gradients, no soft shadows, no second accent competing for attention.",
      contrastNotes: [
        "Black on paper passes AAA.",
        "Support colours appear only in project tags and are always accompanied by text.",
      ],
    },
    displayFont: "Anton",
    bodyFont: "Archivo",
    monoFont: "Space Mono",
    scaleRatio: 1.5,
    baseSize: 16,
    layout: {
      structure: "Poster grid with hard rules, numbering, and work that breaks the column intentionally.",
      grid: "12 columns with visible 1px rules; a 7/5 split for case studies.",
      density: "balanced",
      cornerRadius: "0px",
      maxWidth: "1440px",
      principles: [
        "Type scale does the shouting; effects do not.",
        "Every section is numbered like a contents page.",
        "Accent is flat fill, never a glow or gradient.",
      ],
      sectionRhythm: [
        "Poster statement with client roster as a ticker-free list",
        "Three case studies with outcome metrics",
        "Capabilities as a ruled table",
        "Direct contact and availability",
      ],
    },
    background: {
      type: "abstract",
      layers: [
        "Paper base (#F2F0EB)",
        "One oversized geometric shape in flat accent, cropped by the viewport",
        "Hard 1px rules delineating sections",
      ],
      rationale:
        "An agency needs a point of view. A flat, cropped graphic is memorable and costs almost nothing; a gradient would soften the attitude the studio is selling.",
      performanceNotes: "Inline SVG or CSS shape, under 3KB.",
      avoid: ["Gradient meshes", "Noise overlays on every section", "Glass panels"],
      css: "background-color:#F2F0EB; background-image:radial-gradient(circle at 82% -10%, #E8442A 0 26rem, transparent 26.1rem);",
    },
    motion: {
      level: "expressive",
      principles: [
        "One page-load reveal where rules draw in over 400ms.",
        "Work thumbnails swap on hover with a hard cut, no easing.",
        "Keep total motion under 700ms from load.",
      ],
      durations: ["0ms", "180ms", "400ms"],
      easing: "steps(4, end) for cuts; cubic-bezier(0.85, 0, 0.15, 1) for reveals",
      avoid: ["Smooth scroll hijacking", "Floating stickers", "Cursor trails"],
    },
    imagery: {
      strategy: "Project work at large scale, art-directed as a contact sheet.",
      treatment: "Full-bleed or hard-cropped, no border radius, captions in mono.",
      rationale: "The work is the argument. Decorative illustration would look like a template.",
    },
    copy: {
      voice: "Short declaratives with a point of view. No agency jargon.",
      headlineExamples: [
        "We make brands that survive a screenshot",
        "Work that holds up outside the deck",
      ],
      avoid: ["We craft digital experiences", "Passionate storytellers", "Synergy"],
    },
    antiSlop: [
      "No purple gradient anywhere.",
      "No rounded cards with soft shadows.",
      "No fake client logos; use real names or leave the roster out.",
    ],
    avoid: ["Glassmorphism", "Dashboard metrics", "Three-column icon grid"],
  },

  {
    id: "civic-institution",
    name: "Civic Institution",
    summary:
      "A structured public-service system with spruce ink, accessible type, ruled sections and evidence before persuasion.",
    industries: ["government", "nonprofit", "education", "corporate", "policy", "research"],
    personality: ["authoritative", "accessible", "orderly", "human"],
    keywords: ["service", "accountability", "access", "structure", "trust"],
    palette: {
      background: "#F7F6F1",
      surface: "#FFFFFF",
      ink: "#10201B",
      muted: "#586660",
      accent: "#0F3D2E",
      accentInk: "#F3F8F5",
      border: "#D5D9D3",
      support: ["#8A5A2B", "#334E68"],
      rationale:
        "Spruce instead of navy avoids the default institutional blue while keeping authority. Warm off-white reduces glare for long reading sessions.",
      contrastNotes: [
        "All body pairs pass AA at 16px; focus rings are 3:1 against both surfaces.",
        "Support colours never carry meaning alone.",
      ],
    },
    displayFont: "Literata",
    bodyFont: "Public Sans",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.333,
    baseSize: 17,
    layout: {
      structure: "Document-led: a clear service header, in-page navigation, ruled content blocks and a persistent help panel.",
      grid: "12 columns with a 3/9 split; the left rail holds section navigation.",
      density: "balanced",
      cornerRadius: "2px",
      maxWidth: "1160px",
      principles: [
        "Wayfinding before decoration: every page states where you are and what happens next.",
        "Long-form content uses a 68ch measure and visible headings.",
        "Tables and forms are first-class, not afterthoughts.",
      ],
      sectionRhythm: [
        "Service name, eligibility and one primary action",
        "Step-by-step process with time estimates",
        "Evidence and policy source links",
        "Contact, translation and accessibility support",
      ],
    },
    background: {
      type: "solid",
      layers: ["Off-white base (#F7F6F1)", "White content panels", "Hairline rules"],
      rationale:
        "Public information should load fast and print cleanly. Texture or video would add cost without improving comprehension.",
      performanceNotes: "No media on the critical path; system-level font fallback with swap.",
      avoid: ["Full-bleed video", "Gradients behind forms", "Decorative icon fields"],
    },
    motion: {
      level: "restrained",
      principles: [
        "Accordions animate height over 180ms with no bounce.",
        "No entrance animations for core content.",
        "Focus and hover states are visible and immediate.",
      ],
      durations: ["100ms", "180ms"],
      easing: "ease-out",
      avoid: ["Parallax", "Auto-advancing carousels", "Skeleton screens on static pages"],
    },
    imagery: {
      strategy: "One documentary photograph of the people served, with consent and a caption.",
      treatment: "Natural colour, 3:2, placed beside the service explanation.",
      rationale: "A single accountable image beats a stock collage of diverse hands.",
    },
    copy: {
      voice: "Second person, plain language, no imperative that hides consequences.",
      headlineExamples: [
        "Apply for housing support in three steps",
        "What you need before you start",
      ],
      avoid: ["Empowering communities", "Innovative solutions", "World-class"],
    },
    antiSlop: [
      "No gradient hero or floating cards.",
      "No decorative icons without a functional role.",
      "No statistics without a source and date.",
    ],
    avoid: ["SaaS pricing patterns", "Glassmorphism", "Purple accents"],
  },

  {
    id: "clinical-clarity",
    name: "Clinical Clarity",
    summary:
      "A calm care system: soft white, teal signals, humanist type, generous touch targets and photography of actual care.",
    industries: ["healthcare", "medical", "wellness", "therapy", "biotech", "fitness"],
    personality: ["calm", "competent", "warm", "reassuring"],
    keywords: ["care", "safety", "clarity", "privacy", "humans"],
    palette: {
      background: "#F6F7F4",
      surface: "#FFFFFF",
      ink: "#19231F",
      muted: "#5C6A64",
      accent: "#0E6E5C",
      accentInk: "#F2FFFC",
      border: "#DCE2DD",
      support: ["#B7791F", "#486581"],
      rationale:
        "Teal reads clinical without coldness. The low-chroma ground keeps anxiety low and lets status colours (amber, red) remain meaningful.",
      contrastNotes: [
        "All interactive text meets AA; status colour is paired with an icon and label.",
        "Amber is never used for decorative emphasis.",
      ],
    },
    displayFont: "Figtree",
    bodyFont: "Source Sans 3",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.25,
    baseSize: 16,
    layout: {
      structure: "Task-first: booking or triage above the fold, reassurance beneath, details in ruled panels.",
      grid: "12 columns, 24px gutter, 6/6 split for form and reassurance.",
      density: "balanced",
      cornerRadius: "8px",
      maxWidth: "1180px",
      principles: [
        "Touch targets are at least 44px; forms are single column.",
        "Privacy and next steps are visible before the ask.",
        "Photography shows care, not equipment.",
      ],
      sectionRhythm: [
        "What this service is and who it is for",
        "Book or start in one clear action",
        "What happens at each step",
        "Credentials, privacy and cost",
      ],
    },
    background: {
      type: "photography",
      layers: [
        "Soft white base (#F6F7F4)",
        "One candid care photograph in the reassurance band",
        "White surfaces for forms",
      ],
      rationale:
        "A human face reduces anxiety more than any gradient. Photography is limited to one band so the booking path stays quiet.",
      performanceNotes: "Compress to 90KB, lazily load below the fold, never block the booking form.",
      avoid: ["Video backgrounds", "Glossy 3D organs", "Blue-white gradient clinics"],
    },
    motion: {
      level: "restrained",
      principles: [
        "Progress indicators advance with a 180ms fade.",
        "No bouncing or spring physics in a care context.",
        "Reduced motion removes all non-essential transitions.",
      ],
      durations: ["120ms", "180ms", "260ms"],
      easing: "ease-in-out",
      avoid: ["Autoplay", "Confetti", "Parallax"],
    },
    imagery: {
      strategy: "Candid, consented photography of clinicians and patients in real rooms.",
      treatment: "Natural light, warm grade, 16:9 band; no clinical blue tint.",
      rationale: "Documentary imagery signals real care; staged stock signals a template.",
    },
    copy: {
      voice: "Warm, plain and precise. Explain what happens, who is qualified and what it costs.",
      headlineExamples: [
        "Talk to a licensed therapist this week",
        "Same-day appointments, no referral needed",
      ],
      avoid: ["Revolutionary care", "Holistic journey", "Unlock your potential"],
    },
    antiSlop: [
      "No purple-blue gradient hero.",
      "No fake testimonial carousel.",
      "No decorative plus-sign pattern behind the booking form.",
    ],
    avoid: ["Glass cards over a hero photo", "Three-column icon grid", "Countdown urgency"],
  },

  {
    id: "campus-fieldnotes",
    name: "Campus Fieldnotes",
    summary:
      "A learning system that feels like a well-kept notebook: cream paper, brick and marigold, slab headlines and margin annotations.",
    industries: ["education", "learning", "course", "school", "university", "training"],
    personality: ["curious", "grounded", "encouraging", "rigorous"],
    keywords: ["study", "notes", "progress", "mentorship", "practice"],
    palette: {
      background: "#F6F1E4",
      surface: "#FFFDF7",
      ink: "#232016",
      muted: "#6A6252",
      accent: "#9A3B2E",
      accentInk: "#FFF7F2",
      border: "#DED5C2",
      support: ["#31572C", "#C08A2E"],
      rationale:
        "Paper and brick feel like study materials rather than a product demo. Marigold marks progress without becoming a second brand colour.",
      contrastNotes: [
        "Body ink passes AA on cream; marigold is used as a fill with dark ink, not as text on cream.",
      ],
    },
    displayFont: "Bitter",
    bodyFont: "Karla",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.333,
    baseSize: 17,
    layout: {
      structure: "Notebook grid with a wide reading column and a margin rail for notes, sources and progress.",
      grid: "12 columns with a 2-column margin rail at ≥1024px; single column below.",
      density: "spacious",
      cornerRadius: "2px",
      maxWidth: "1200px",
      principles: [
        "Margins carry annotations, not decoration.",
        "Lessons are chunked into 10-minute reads with visible progress.",
        "Headings use the slab serif; UI labels use the sans.",
      ],
      sectionRhythm: [
        "Course promise and weekly time commitment",
        "A sample lesson rendered as real content",
        "Instructor with credentials",
        "Enrolment with prerequisites stated up front",
      ],
    },
    background: {
      type: "texture",
      layers: [
        "Cream paper base (#F6F1E4)",
        "Faint ruled lines at 5% opacity in the reading column only",
        "Brick rule above each section",
      ],
      rationale:
        "Ruled paper supports the mental model of a course. It is confined to the reading column so forms and navigation stay clean.",
      performanceNotes: "CSS repeating-linear-gradient, no image.",
      avoid: ["Purple gradients", "Holographic accents", "Autoplay video"],
      css: "background-color:#F6F1E4;",
    },
    motion: {
      level: "restrained",
      principles: [
        "Progress bars fill once on load over 300ms.",
        "Lesson cards lift by 2px on hover, no shadow bloom.",
      ],
      durations: ["150ms", "300ms"],
      easing: "ease-out",
      avoid: ["Gamified bouncing badges", "Confetti", "Typewriter headings"],
    },
    imagery: {
      strategy: "Photographs of real classrooms, workshops and student work.",
      treatment: "Warm, slightly matte, 4:3, with handwritten-style captions in italic serif.",
      rationale: "Evidence of real learning is more credible than abstract knowledge graphics.",
    },
    copy: {
      voice: "Direct and generous. Say what you will be able to do and what it takes.",
      headlineExamples: [
        "Learn to read a balance sheet in six evenings",
        "Write the first chapter of your novel this month",
      ],
      avoid: ["Unlock your future", "Journey of discovery", "Limitless potential"],
    },
    antiSlop: [
      "No floating badges or gamified stickers.",
      "No three-column 'why choose us' section.",
      "No fabricated graduate salary statistics.",
    ],
    avoid: ["Dark neon study app", "Glassmorphism", "Purple gradients"],
  },

  {
    id: "market-stall",
    name: "Market Stall",
    summary:
      "A warm commerce system: cream ground, terracotta action, Fraunces headlines and product photography with honest specifications.",
    industries: ["ecommerce", "restaurant", "food", "retail", "market", "bakery", "coffee"],
    personality: ["warm", "appetising", "handmade", "direct"],
    keywords: ["produce", "craft", "season", "provenance", "welcome"],
    palette: {
      background: "#FBF3E9",
      surface: "#FFFFFF",
      ink: "#241A14",
      muted: "#6E5A4B",
      accent: "#B4471F",
      accentInk: "#FFF6F0",
      border: "#E4D5C4",
      support: ["#3F6C51", "#D9A441"],
      rationale:
        "Terracotta is appetising and specific; cream keeps product photography warm. Green and ochre are reserved for provenance labels.",
      contrastNotes: [
        "Ink on cream passes AAA; terracotta buttons use cream text and pass AA.",
      ],
    },
    displayFont: "Fraunces",
    bodyFont: "DM Sans",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.333,
    baseSize: 16,
    layout: {
      structure: "Menu-board commerce: large product image, short provenance note, price and basket in one reachable band.",
      grid: "12 columns, 16px gutter on mobile, 24px desktop; 7/5 product split.",
      density: "balanced",
      cornerRadius: "4px",
      maxWidth: "1280px",
      principles: [
        "Price and add-to-basket stay within 100px of the product image on mobile.",
        "Photography is cropped consistently at 4:5.",
        "No urgency countdowns; availability is stated honestly.",
      ],
      sectionRhythm: [
        "What is in season this week",
        "Three products with provenance",
        "The people or kitchen behind the counter",
        "Opening hours and location map",
      ],
    },
    background: {
      type: "photography",
      layers: [
        "Warm cream base (#FBF3E9)",
        "Full-bleed produce photography in the opening band",
        "Paper-coloured product tiles, no shadows",
      ],
      rationale:
        "Food sells on texture and colour. Real photography on a warm ground outperforms gradients or illustration and sets appetite.",
      performanceNotes: "Responsive AVIF at 4:5, lazy below the fold, explicit dimensions.",
      avoid: ["Dark moody gradients", "Steam overlays", "Stock flat-lays"],
    },
    motion: {
      level: "purposeful",
      principles: [
        "Basket confirmation slides in over 200ms and stays until dismissed.",
        "Image hover reveals provenance, not a zoom.",
      ],
      durations: ["120ms", "200ms", "320ms"],
      easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
      avoid: ["Carousel autoplay", "Parallax", "Glowing add-to-cart"],
    },
    imagery: {
      strategy: "Product photography on a consistent surface with natural daylight.",
      treatment: "4:5 crop, warm grade, no rounded corners, captions with origin and weight.",
      rationale: "Consistency across products is the difference between a shop and a stock-photo grid.",
    },
    copy: {
      voice: "Warm and concrete. Name the farm, the flour, the roast date, the price.",
      headlineExamples: [
        "Sourdough from Thursday's bake",
        "Single-origin coffee, roasted Tuesday",
      ],
      avoid: ["Taste the difference", "Crafted with love", "Elevate your table"],
    },
    antiSlop: [
      "No fake reviews or star ratings without real data.",
      "No three-column icon features; use provenance notes.",
      "No purple gradient call to action.",
    ],
    avoid: ["Glassmorphism", "Neon delivery badges", "Countdown timers"],
  },

  {
    id: "architectural-monograph",
    name: "Architectural Monograph",
    summary:
      "A white-gallery system with sharp edges, Instrument Serif headlines, measured captions and photography that is allowed to be the only ornament.",
    industries: ["architecture", "interior", "construction", "realestate", "design", "furniture"],
    personality: ["considered", "precise", "quiet", "spatial"],
    keywords: ["space", "material", "light", "structure", "proportion"],
    palette: {
      background: "#FFFFFF",
      surface: "#F6F6F3",
      ink: "#111111",
      muted: "#6A6A66",
      accent: "#111111",
      accentInk: "#FFFFFF",
      border: "#E3E3DF",
      support: ["#B08968", "#4A5A52"],
      rationale:
        "A monochrome system lets the built work carry colour. The single material tone (oak) appears in captions and section markers, never as a large fill.",
      contrastNotes: [
        "Black on white passes AAA; muted grey is reserved for captions at 14px or larger.",
      ],
    },
    displayFont: "Instrument Serif",
    bodyFont: "Figtree",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.414,
    baseSize: 16,
    layout: {
      structure: "Gallery layout: generous white margins, images at true proportion, captions in the margin.",
      grid: "12 columns with 8vw outer margins; images span 8 or 12 columns, text 4.",
      density: "spacious",
      cornerRadius: "0px",
      maxWidth: "1400px",
      principles: [
        "Never crop a project photo to fit a grid; choose a grid that fits the photo.",
        "Captions carry location, year, area and material.",
        "No shadows, no cards, no rounded edges.",
      ],
      sectionRhythm: [
        "Project title and one-line brief",
        "Full-bleed hero at 3:2",
        "Drawing or plan paired with material notes",
        "Credits and completion year",
      ],
    },
    background: {
      type: "photography",
      layers: [
        "White gallery base (#FFFFFF)",
        "Full-bleed architectural photography",
        "Captions on the paper margin",
      ],
      rationale:
        "Architecture is experienced visually. A gradient or texture would compete with the work; white space acts as the gallery wall.",
      performanceNotes: "Art-directed crops per breakpoint; AVIF; preserve aspect ratio in markup.",
      avoid: ["Gradient overlays", "Video loops of buildings", "Rounded image masks"],
    },
    motion: {
      level: "restrained",
      principles: [
        "Images fade in at 300ms when loaded, nothing else moves.",
        "Gallery navigation uses an instant cut with a 120ms opacity bridge.",
      ],
      durations: ["120ms", "300ms"],
      easing: "ease-out",
      avoid: ["Parallax", "Hover scale", "Scroll-triggered pinning"],
    },
    imagery: {
      strategy: "Professional architectural photography with consistent daylight and a plan drawing per project.",
      treatment: "True-colour, uncropped where possible, 3:2 and 4:5, no border radius.",
      rationale: "Plans and photographs together prove the work; decorative renders do not.",
    },
    copy: {
      voice: "Factual and spatial. Describe constraints, materials and decisions.",
      headlineExamples: [
        "A courtyard house on a 6-metre-wide site",
        "Concrete, oak and a single north light",
      ],
      avoid: ["Visionary spaces", "Timeless elegance", "Where dreams take shape"],
    },
    antiSlop: [
      "No rounded image cards with gradient overlays.",
      "No purple accents or glass panels.",
      "No fabricated award badges.",
    ],
    avoid: ["SaaS layout", "Three-column feature grid", "Neon accents"],
  },

  {
    id: "night-shift",
    name: "Night Shift",
    summary:
      "A cinematic dark system: near-black ground, amber light, condensed display type and one moving image used with intent.",
    industries: ["entertainment", "film", "music", "gaming", "events", "nightlife"],
    personality: ["cinematic", "magnetic", "restless", "premium"],
    keywords: ["atmosphere", "sound", "motion", "anticipation", "night"],
    palette: {
      background: "#0B0A09",
      surface: "#171412",
      ink: "#F4EFE8",
      muted: "#A79E94",
      accent: "#E8A33D",
      accentInk: "#1A1206",
      border: "#2C2723",
      support: ["#C24B36", "#6B7F6E"],
      rationale:
        "Amber reads as practical light rather than a tech glow. True near-black keeps video artefacts hidden and lets a single frame carry the page.",
      contrastNotes: [
        "Warm ink on near-black passes AAA; amber is used for actions, not long text.",
      ],
    },
    displayFont: "Bebas Neue",
    bodyFont: "Manrope",
    monoFont: "JetBrains Mono",
    scaleRatio: 1.5,
    baseSize: 16,
    layout: {
      structure: "Cinematic stack: one full-bleed frame, poster-scale title, credits, then a programme list.",
      grid: "12 columns with 5vw margins; titles may overlap the image edge.",
      density: "spacious",
      cornerRadius: "0px",
      maxWidth: "1600px",
      principles: [
        "One moving image only, muted, with a static poster fallback.",
        "Text sits on a solid scrim, never on busy footage.",
        "Sound controls are always visible when audio exists.",
      ],
      sectionRhythm: [
        "Full-bleed frame and poster title",
        "Synopsis in a narrow column",
        "Programme or track list with times",
        "Tickets with a single amber action",
      ],
    },
    background: {
      type: "video",
      layers: [
        "Near-black base (#0B0A09)",
        "One muted 8-second loop, 1600px wide, poster image first",
        "Solid amber CTA and a static scrim behind copy",
      ],
      rationale:
        "Motion sets the mood for an entertainment property, but only one loop is used and it is muted, compressed and replaceable with a poster on mobile or slow connections.",
      performanceNotes:
        "Ship a poster first, preload=none, autoplay only on ≥768px and when Save-Data is off. Never encode above 2.5 Mbps.",
      videoGuidance:
        "Use a single loop of practical light or human movement, 8 to 12 seconds, seamless, no text baked in. Provide a 16:9 poster and respect prefers-reduced-motion.",
      avoid: ["Multiple video panels", "Neon purple beams", "Glitch text effects"],
    },
    motion: {
      level: "expressive",
      principles: [
        "Titles enter once with a 500ms mask reveal.",
        "Hover on programme rows shifts a 1px amber rule, not the row.",
        "Pause the loop when the tab loses visibility.",
      ],
      durations: ["200ms", "500ms", "800ms"],
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      avoid: ["Autoplaying audio", "Infinite glitch", "Scroll hijacking"],
    },
    imagery: {
      strategy: "One hero loop plus production stills with a consistent grade.",
      treatment: "Anamorphic 2.39:1 crops, warm shadows, no rounded corners.",
      rationale: "A single well-graded image is more cinematic than a collage of effects.",
    },
    copy: {
      voice: "Evocative but concrete. Names, dates, rooms and duration.",
      headlineExamples: [
        "Four nights of low light",
        "A film about the last train",
      ],
      avoid: ["Unforgettable experience", "The ultimate night out", "Immersive journey"],
    },
    antiSlop: [
      "No purple-blue gradient hero.",
      "No glass cards floating over video.",
      "No stock applause photography.",
    ],
    avoid: ["Three-column feature grid", "SaaS pricing", "Glowing neon borders"],
  },

  {
    id: "botanical-apothecary",
    name: "Botanical Apothecary",
    summary:
      "A grounded wellness system: sage paper, clay and moss, Fraunces headline warmth, and ingredient lists that behave like evidence.",
    industries: ["wellness", "beauty", "skincare", "spa", "nutrition", "herbal"],
    personality: ["grounded", "tactile", "honest", "nurturing"],
    keywords: ["ingredient", "ritual", "plant", "skin", "rest"],
    palette: {
      background: "#F1F2E8",
      surface: "#FAFBF3",
      ink: "#20261C",
      muted: "#5E6957",
      accent: "#4F6B45",
      accentInk: "#F7FAF0",
      border: "#D8DDCB",
      support: ["#A4632F", "#3E5C55"],
      rationale:
        "Moss and sage are drawn from the product category itself rather than a trend palette. Clay adds warmth without turning the page pink.",
      contrastNotes: [
        "Ink on sage paper passes AA; accent fill with light text passes AA at 16px bold.",
      ],
    },
    displayFont: "Fraunces",
    bodyFont: "Outfit",
    monoFont: "IBM Plex Mono",
    scaleRatio: 1.333,
    baseSize: 16,
    layout: {
      structure: "Ingredient-led editorial: a tactile hero, a short ritual, then a transparent formula table.",
      grid: "12 columns, 24px gutter, 6/6 split; formula table spans full width.",
      density: "balanced",
      cornerRadius: "6px",
      maxWidth: "1200px",
      principles: [
        "Every claim is followed by an ingredient or a study.",
        "Texture is confined to the hero; product surfaces stay clean.",
        "No before/after retouching that changes skin tone.",
      ],
      sectionRhythm: [
        "What it is and what it does",
        "Full ingredient list with percentages",
        "How to use it in three steps",
        "Sourcing and refill programme",
      ],
    },
    background: {
      type: "texture",
      layers: [
        "Sage paper base (#F1F2E8)",
        "Botanical shadow photograph in the hero at 40% opacity",
        "Clean white product surfaces below the fold",
      ],
      rationale:
        "Texture signals plant material without stock leaves everywhere. Limiting it to the hero keeps the formula table legible.",
      performanceNotes: "One 1200px AVIF texture; CSS fallback colour.",
      avoid: ["Gradient meshes", "Glitter", "Floating serum bottles"],
    },
    motion: {
      level: "restrained",
      principles: [
        "Ingredient rows reveal with a 40ms stagger once.",
        "No parallax on product images.",
      ],
      durations: ["150ms", "300ms"],
      easing: "ease-out",
      avoid: ["Bubble particles", "Infinite shimmer", "Autoplay video"],
    },
    imagery: {
      strategy: "Macro ingredient photography plus one honest product still on a neutral surface.",
      treatment: "Natural light, sage grade, 1:1 for products, 3:2 for ingredients.",
      rationale: "Ingredient evidence is the brand story; abstract wellness imagery is not.",
    },
    copy: {
      voice: "Grounded and specific. State the concentration, the source and the effect.",
      headlineExamples: [
        "A nightly balm with 8% shea and no fragrance",
        "Grown in Devon, distilled in small batches",
      ],
      avoid: ["Glow from within", "Self-care ritual", "Nature's secret"],
    },
    antiSlop: [
      "No purple gradient or glass bottles floating in space.",
      "No fake dermatologist endorsement.",
      "No three-column icon benefits; use a formula table.",
    ],
    avoid: ["SaaS layout", "Neon accents", "Stock spa photography"],
  },

  {
    id: "signal-console",
    name: "Signal Console",
    summary:
      "An instrument-grade system for technical products: graphite surfaces, signal green, mono telemetry and an honest live artifact instead of a mockup.",
    industries: ["ai", "devtool", "infrastructure", "security", "data", "observability", "api"],
    personality: ["precise", "technical", "transparent", "fast"],
    keywords: ["signal", "latency", "control", "observability", "proof"],
    palette: {
      background: "#0E1112",
      surface: "#151A1C",
      ink: "#E6EDEA",
      muted: "#8B9A94",
      accent: "#34D399",
      accentInk: "#062018",
      border: "#253033",
      support: ["#F59E0B", "#7DD3FC"],
      rationale:
        "Graphite with signal green reads as instrumentation, not a marketing site. Green is tied to healthy state and primary action so colour has meaning.",
      contrastNotes: [
        "Ink on graphite passes AAA; muted is ≥4.5:1 on surface.",
        "Amber and red are reserved for warnings and errors.",
      ],
    },
    displayFont: "Sora",
    bodyFont: "IBM Plex Sans",
    monoFont: "JetBrains Mono",
    scaleRatio: 1.25,
    baseSize: 16,
    layout: {
      structure: "Console layout: a live terminal or trace beside the claim, then a capability matrix and docs entry points.",
      grid: "12 columns, 20px gutter, 6/6 split for claim and artifact.",
      density: "compact",
      cornerRadius: "2px",
      maxWidth: "1320px",
      principles: [
        "Show a real request, trace or log, not a fabricated dashboard.",
        "Mono is for data and identifiers; sans is for explanation.",
        "Status colour always carries a label, never colour alone.",
      ],
      sectionRhythm: [
        "Claim with a live copyable request",
        "Latency or cost evidence with method",
        "Capability matrix with limits stated",
        "Docs, status page and a direct support path",
      ],
    },
    background: {
      type: "layered",
      layers: [
        "Graphite base (#0E1112)",
        "Fine dot grid at 4% opacity",
        "One signal-green edge light behind the terminal artifact",
      ],
      rationale:
        "A console surface supports the product metaphor. The grid is functional texture; the single edge light focuses the live artifact without a generic glow.",
      performanceNotes: "CSS only. No animated background. Edge light is a linear gradient, not a blur.",
      avoid: ["Aurora gradients", "Purple mesh", "Particle networks"],
      css: "background-color:#0E1112; background-image:radial-gradient(#ffffff0f 1px,transparent 1px); background-size:24px 24px;",
    },
    motion: {
      level: "purposeful",
      principles: [
        "Terminal types once when it enters the viewport, then stops.",
        "Live status dot pulses at 2s only when data is streaming.",
        "Copy actions confirm in 160ms.",
      ],
      durations: ["120ms", "160ms", "300ms"],
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      avoid: ["Infinite scanning lines", "Glitch effects", "Auto-scrolling logs"],
    },
    imagery: {
      strategy: "Real terminal output, traces and architecture diagrams.",
      treatment: "Monospace on graphite, 1px borders, no glass or 3D.",
      rationale: "Technical buyers trust a real trace more than an illustrated rocket.",
    },
    copy: {
      voice: "Precise and quantitative. State limits, versions and failure modes.",
      headlineExamples: [
        "Trace every request in under 40ms",
        "A queue that tells you when it is full",
      ],
      avoid: ["Supercharge your workflow", "AI-powered everything", "Limitless scale"],
    },
    antiSlop: [
      "No purple gradient hero or glowing orbs.",
      "No invented uptime percentages.",
      "No three-column icon grid; use a capability matrix.",
    ],
    avoid: ["Glassmorphism", "Rounded-3xl cards", "Stock robot imagery"],
  },

  {
    id: "bauhaus-index",
    name: "Bauhaus Index",
    summary:
      "A disciplined modernist index: off-white stock, true black rules, primary accents used as structure, and grotesque type that means business.",
    industries: ["consulting", "design", "publishing", "museum", "culture", "industrial"],
    personality: ["systematic", "intellectual", "confident", "witty"],
    keywords: ["index", "order", "contrast", "catalogue", "geometry"],
    palette: {
      background: "#F4F1E8",
      surface: "#FFFFFF",
      ink: "#141414",
      muted: "#585858",
      accent: "#D93A22",
      accentInk: "#FFFFFF",
      border: "#141414",
      support: ["#1C4FA1", "#E8B21C"],
      rationale:
        "Primary red, blue and yellow are used as structural markers in a fixed order, not sprinkled as decoration. Paper and black do the rest.",
      contrastNotes: [
        "Black on paper passes AAA; yellow is used as a fill with black text only.",
      ],
    },
    displayFont: "Archivo Black",
    bodyFont: "Archivo",
    monoFont: "Space Mono",
    scaleRatio: 1.414,
    baseSize: 16,
    layout: {
      structure: "Catalogue index: numbered rows, hard rules, asymmetric blocks and one geometric interruption per page.",
      grid: "12 columns with visible gutters; table-like alignment across sections.",
      density: "balanced",
      cornerRadius: "0px",
      maxWidth: "1360px",
      principles: [
        "Alignment is the decoration. Everything snaps to a visible grid.",
        "Each accent colour has one job: red for action, blue for navigation, yellow for annotation.",
        "Type sizes jump; intermediate sizes are removed.",
      ],
      sectionRhythm: [
        "Index statement and contents",
        "Selected projects as numbered rows",
        "Method as a three-step ruled diagram",
        "Contact and colophon",
      ],
    },
    background: {
      type: "abstract",
      layers: [
        "Paper base (#F4F1E8)",
        "One flat geometric composition, cropped at the page edge",
        "Black 1px rules marking the grid",
      ],
      rationale:
        "Geometry is the brand language. Flat shapes cost nothing and stay coherent; gradients would undermine the system's discipline.",
      performanceNotes: "Inline SVG shapes, no images on the critical path.",
      avoid: ["Gradient meshes", "Soft shadows", "Rounded cards"],
      css: "background-color:#F4F1E8;",
    },
    motion: {
      level: "purposeful",
      principles: [
        "Grid rules draw in once over 350ms.",
        "Rows highlight with a flat colour block, no fade.",
      ],
      durations: ["0ms", "160ms", "350ms"],
      easing: "cubic-bezier(0.85, 0, 0.15, 1)",
      avoid: ["Bouncy springs", "Cursor trails", "Parallax"],
    },
    imagery: {
      strategy: "Work documentation, diagrams and archival material.",
      treatment: "Hard crops, duotone only when it clarifies, captions in mono.",
      rationale: "A catalogue is judged by its indexing, not by decorative imagery.",
    },
    copy: {
      voice: "Declarative and compact. State the method, the constraint and the result.",
      headlineExamples: [
        "An index of work, 2019 to 2026",
        "Systems for institutions that intend to last",
      ],
      avoid: ["Crafting meaningful experiences", "At the intersection of", "Disruptive"],
    },
    antiSlop: [
      "No gradient text or purple accent.",
      "No rounded cards; rows and rules instead.",
      "No decorative icons without a functional role.",
    ],
    avoid: ["Glassmorphism", "SaaS hero patterns", "Stock office photography"],
  },
];

export function getArchetype(id: string): Archetype | undefined {
  return ARCHETYPES.find((archetype) => archetype.id === id);
}

export const INDUSTRY_LABELS: Record<string, string> = {
  fintech: "fintech",
  banking: "banking",
  insurance: "insurance",
  accounting: "accounting",
  legal: "legal",
  enterprise: "enterprise software",
  developer: "developer tools",
  portfolio: "personal portfolio",
  devtool: "developer tooling",
  opensource: "open source",
  engineering: "engineering",
  luxury: "luxury",
  fashion: "fashion",
  jewellery: "jewellery",
  hospitality: "hospitality",
  interior: "interiors",
  travel: "travel",
  saas: "SaaS",
  productivity: "productivity software",
  b2b: "B2B software",
  analytics: "analytics",
  operations: "operations",
  startup: "startup",
  agency: "creative agency",
  creative: "creative studio",
  design: "design",
  advertising: "advertising",
  production: "production",
  government: "public sector",
  nonprofit: "nonprofit",
  education: "education",
  corporate: "corporate",
  policy: "policy",
  research: "research",
  healthcare: "healthcare",
  medical: "medical",
  wellness: "wellness",
  therapy: "therapy",
  biotech: "biotech",
  fitness: "fitness",
  learning: "online learning",
  course: "courses",
  school: "school",
  university: "higher education",
  training: "training",
  ecommerce: "ecommerce",
  restaurant: "restaurant",
  food: "food",
  retail: "retail",
  market: "market",
  bakery: "bakery",
  coffee: "coffee",
  architecture: "architecture",
  construction: "construction",
  realestate: "real estate",
  furniture: "furniture",
  entertainment: "entertainment",
  film: "film",
  music: "music",
  gaming: "gaming",
  events: "events",
  nightlife: "nightlife",
  beauty: "beauty",
  skincare: "skincare",
  spa: "spa",
  nutrition: "nutrition",
  herbal: "herbal",
  ai: "AI",
  infrastructure: "infrastructure",
  security: "security",
  data: "data",
  observability: "observability",
  api: "API products",
  consulting: "consulting",
  publishing: "publishing",
  museum: "museum",
  culture: "culture",
  industrial: "industrial",
};
