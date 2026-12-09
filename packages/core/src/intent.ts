import type { Intent, IntentResult } from "./types.js";

interface Signal {
  intent: Intent;
  weight: number;
  pattern: RegExp;
  label: string;
}

const SIGNALS: Signal[] = [
  // review / critique
  { intent: "review", weight: 4, pattern: /\b(review|audit|critique|evaluate|assess)\b/i, label: "review verb" },
  { intent: "review", weight: 5, pattern: /\b(looks?|feels?|seems?)\s+(so\s+)?(ai|generic|slop|template|cheap|amateur)/i, label: "generic-looking complaint" },
  { intent: "review", weight: 5, pattern: /\b(detect|find|flag|identify|spot)\b[^.!?]{0,40}\b(slop|generic|ai[- ]generated|problems?|issues?)\b/i, label: "detection request" },
  { intent: "review", weight: 5, pattern: /\bwhat('s| is) wrong\b/i, label: "diagnosis question" },
  { intent: "review", weight: 3, pattern: /\bquality\s+(check|review|audit)\b/i, label: "quality check" },
  { intent: "review", weight: 2, pattern: /\b(score|grade|rating)\b/i, label: "score request" },

  // inspection
  { intent: "inspection", weight: 4, pattern: /\b(inspect|scan|examine|explore|survey)\b/i, label: "inspection verb" },
  { intent: "inspection", weight: 4, pattern: /\b(current|existing|this|my)\s+(project|codebase|repo|repository|app|application)\b/i, label: "project reference" },
  { intent: "inspection", weight: 3, pattern: /\bwhat\s+(framework|stack|components?|styles?|design system|tokens?)\b/i, label: "stack question" },
  { intent: "inspection", weight: 3, pattern: /\b(analyse|analyze)\s+(the\s+)?(project|codebase|repo|design)\b/i, label: "analyze project" },
  { intent: "inspection", weight: 2, pattern: /\b(suggest|recommend)\b[^.!?]{0,30}\bimprovements?\b/i, label: "improvement suggestions" },

  // modification
  { intent: "modification", weight: 5, pattern: /\b(redesign|rework|overhaul|refactor|revamp|moderni[sz]e)\b/i, label: "redesign verb" },
  { intent: "modification", weight: 4, pattern: /\b(improve|fix|change|update|adjust|polish|tune|rewrite|replace|remove)\b/i, label: "change verb" },
  { intent: "modification", weight: 4, pattern: /\bmake\s+(this|it|the|my)\b/i, label: "make it better" },
  { intent: "modification", weight: 4, pattern: /\bmore\s+(premium|professional|modern|distinctive|editorial|cinematic|minimal|bold|trustworthy)\b/i, label: "quality adjective" },
  { intent: "modification", weight: 2, pattern: /\bwithout\s+changing\b/i, label: "preserve functionality" },

  // code generation
  { intent: "code", weight: 5, pattern: /\b(build|create|generate|implement|scaffold|write|code)\b/i, label: "build verb" },
  { intent: "code", weight: 4, pattern: /\b(landing|hero|pricing|dashboard|portfolio|website|web app|component|section|layout)\b/i, label: "UI artifact" },
  { intent: "code", weight: 3, pattern: /\b(design direction|visual direction|design system|mood ?board|palette|typography)\b/i, label: "design artifact" },
  { intent: "code", weight: 2, pattern: /\bfrom\s+scratch\b|\bgreenfield\b/i, label: "new build" },
  { intent: "code", weight: 3, pattern: /\b(react|next\.?js|vue|svelte|tailwind|html|css)\b/i, label: "stack mention" },

  // advice
  { intent: "advice", weight: 3, pattern: /\b(how|why|when|should|would|could|can)\b/i, label: "question word" },
  { intent: "advice", weight: 4, pattern: /\b(recommend|suggest|advice|advise|opinion|best practice|which)\b/i, label: "advice request" },
  { intent: "advice", weight: 3, pattern: /\b(what|which)\s+(background|font|typeface|color|palette|layout|style)\b/i, label: "design choice question" },
  { intent: "advice", weight: 2, pattern: /\bthink\b|\bgood idea\b|\bpros and cons\b/i, label: "opinion request" },
];

const PROJECT_REFERENCE =
  /\b(this|my|current|existing|the)\s+(website|site|project|codebase|repo|app|application|page|portfolio|dashboard|ui)\b/i;

const URL_REFERENCE = /\bhttps?:\/\/[^\s]+|\blocalhost:\d+/i;

const BROWSER_REFERENCE =
  /\b(screenshot|screenshots|render|rendered|viewport|responsive|mobile view|visual)\b/i;

const TIE_ORDER: Intent[] = ["review", "inspection", "modification", "code", "advice"];

export function classifyIntent(message: string): IntentResult {
  const text = message.trim();
  const scores = new Map<Intent, number>();
  const signals: string[] = [];

  for (const signal of SIGNALS) {
    const match = signal.pattern.exec(text);
    if (!match) continue;
    scores.set(signal.intent, (scores.get(signal.intent) ?? 0) + signal.weight);
    if (signals.length < 8) signals.push(signal.label);
  }

  const hasProjectRef = PROJECT_REFERENCE.test(text);
  if (hasProjectRef) {
    scores.set("inspection", (scores.get("inspection") ?? 0) + 1.5);
    scores.set("modification", (scores.get("modification") ?? 0) + 1);
  }

  // "review" and "inspection" both operate on projects, but a review asks for
  // judgement while an inspection asks for facts. Prefer review when tied.
  const ranked = Array.from(scores.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return TIE_ORDER.indexOf(a[0]) - TIE_ORDER.indexOf(b[0]);
  });

  if (ranked.length === 0) {
    return {
      intent: "advice",
      confidence: 0.3,
      signals: ["no strong keyword"],
      requiresProject: hasProjectRef,
      requiresBrowser: URL_REFERENCE.test(text),
      rationale:
        "No specific action verbs were found. Treating the message as an open design question and answering with the current project context if one is available.",
    };
  }

  const [topIntent, topScore] = ranked[0]!;
  const runnerUp = ranked[1]?.[1] ?? 0;
  const total = ranked.reduce((sum, [, score]) => sum + score, 0);
  const confidence = Math.min(
    0.98,
    Math.max(0.35, topScore / total + (topScore - runnerUp) / (total * 2)),
  );

  const requiresProject = ["inspection", "modification", "review"].includes(topIntent);
  const requiresBrowser =
    topIntent === "review" &&
    (URL_REFERENCE.test(text) || BROWSER_REFERENCE.test(text));

  const rationaleMap: Record<Intent, string> = {
    advice: "The message asks for a judgement, recommendation or explanation rather than an edit.",
    code: "The message asks to produce a new interface, section or design artifact.",
    inspection: "The message asks for facts about the existing project and its design system.",
    modification: "The message asks to change an existing implementation while keeping it intact.",
    review: "The message asks for a critique of visual quality, including generic AI patterns.",
    unknown: "The intent could not be determined.",
  };

  return {
    intent: topIntent,
    confidence: Number(confidence.toFixed(2)),
    signals,
    requiresProject,
    requiresBrowser,
    rationale: rationaleMap[topIntent],
  };
}
