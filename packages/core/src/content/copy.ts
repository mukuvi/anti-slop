import { countWords, extractVisibleText, truncate } from "../utils.js";

export interface CopyIssue {
  kind: "generic-phrase" | "em-dash" | "unverified-stat" | "filler" | "placeholder-testimonial";
  phrase: string;
  suggestion: string;
}

export interface CopyAudit {
  wordCount: number;
  emDashes: number;
  issues: CopyIssue[];
  score: number;
  summary: string;
}

const GENERIC_PHRASES: Array<{ pattern: RegExp; suggestion: string }> = [
  { pattern: /\bunlock (the )?(power|potential) of\b/gi, suggestion: "State the specific capability the user gains." },
  { pattern: /\bseamless(ly)?\b/gi, suggestion: "Name what connects to what and what the user no longer has to do." },
  { pattern: /\bsupercharge\b/gi, suggestion: "Name the task and the measured improvement." },
  { pattern: /\belevate your\b/gi, suggestion: "Describe the concrete change in the user's work or experience." },
  { pattern: /\btransform your\b/gi, suggestion: "Describe the before and after with real details." },
  { pattern: /\brevolutioni[sz]e\b/gi, suggestion: "Describe the mechanism and who it affects." },
  { pattern: /\bgame[- ]chang(er|ing)\b/gi, suggestion: "State the outcome and the evidence for it." },
  { pattern: /\bcutting[- ]edge\b/gi, suggestion: "Name the technique, version or benchmark." },
  { pattern: /\bnext[- ]generation\b/gi, suggestion: "Name what is actually new and how it differs." },
  { pattern: /\bstate[- ]of[- ]the[- ]art\b/gi, suggestion: "Cite the benchmark or compare on a stated axis." },
  { pattern: /\bworld[- ]class\b/gi, suggestion: "Cite the standard or remove the claim." },
  { pattern: /\bbest[- ]in[- ]class\b/gi, suggestion: "Compare on a named axis with a source." },
  { pattern: /\bempower(s|ing)?\b/gi, suggestion: "Say what the user can now do that they could not before." },
  { pattern: /\bleverag(e|es|ing)\b/gi, suggestion: "Use 'use' or name the specific advantage." },
  { pattern: /\bsynerg(y|ies)\b/gi, suggestion: "Name the combined effect concretely." },
  { pattern: /\bdisrupt(s|ive|ing)?\b/gi, suggestion: "Describe who is affected and how the market changes." },
  { pattern: /\bai[- ]powered\b/gi, suggestion: "Say what the model does and where the data comes from." },
  { pattern: /\btrusted by (leading|top|thousands of) (companies|brands|teams)\b/gi, suggestion: "Name real customers or remove the line." },
  { pattern: /\bjoin (thousands|millions|10,000\+)\b/gi, suggestion: "Give a verifiable count with a date and source." },
  { pattern: /\bthe future of\b/gi, suggestion: "Describe the present capability instead of the future." },
  { pattern: /\bwelcome to\b/gi, suggestion: "Open with what the product does, not a greeting." },
  { pattern: /\byour journey (starts|begins) here\b/gi, suggestion: "State the next concrete step." },
  { pattern: /\blimitless possibilities\b/gi, suggestion: "State the actual limits and trade-offs." },
  { pattern: /\bimmersive experience\b/gi, suggestion: "Describe the interaction and what the user controls." },
  { pattern: /\bpassionate about\b/gi, suggestion: "Show the work instead of asserting enthusiasm." },
  { pattern: /\bwe (craft|create) (meaningful|digital) experiences\b/gi, suggestion: "Name the problem you solve and for whom." },
  { pattern: /\bwhere dreams (take shape|come true)\b/gi, suggestion: "Describe the built outcome instead." },
  { pattern: /\bnature'?s secret\b/gi, suggestion: "Name the ingredient, concentration and source." },
  { pattern: /\bglow from within\b/gi, suggestion: "Describe the visible effect or the formula." },
  { pattern: /\bunforgettable experience\b/gi, suggestion: "Give the specific detail that makes it memorable." },
];

const FILLER = [
  /lorem ipsum/gi,
  /\byour (text|copy|content) here\b/gi,
  /\bplaceholder (text|copy)\b/gi,
  /\binsert (headline|text)\b/gi,
  /\btodo:? (copy|content)\b/gi,
];

const UNVERIFIED_STAT =
  /\b\d{1,3}(?:,\d{3})*\+?\s*(?:customers|users|teams|companies|businesses|downloads|installs|developers)\b|\b99(?:\.\d+)?%\s*(?:uptime|satisfaction|accuracy|success|faster)\b|\btrusted by\s+\d[\d,]*/gi;

const TESTIMONIAL_PATTERNS = [
  /\b(?:John|Jane|Alex|Sarah|Michael|Emily) (?:Doe|Smith|Johnson)\b/gi,
  /\bCEO (?:at|of) (?:Company|Acme|TechCorp|InnovateCo)\b/gi,
  /["“][^"”]{30,180}["”][\s\S]{0,80}\b(?:CEO|CTO|Founder|Head of)\b/gi,
];

export function auditCopy(source: string): CopyAudit {
  const text = extractVisibleText(source);
  const words = countWords(text);
  const issues: CopyIssue[] = [];
  const seen = new Set<string>();

  for (const entry of GENERIC_PHRASES) {
    for (const match of text.matchAll(entry.pattern)) {
      const phrase = match[0].toLowerCase();
      if (seen.has(phrase)) continue;
      seen.add(phrase);
      issues.push({ kind: "generic-phrase", phrase: match[0], suggestion: entry.suggestion });
    }
  }

  for (const filler of FILLER) {
    for (const match of text.matchAll(filler)) {
      issues.push({
        kind: "filler",
        phrase: match[0],
        suggestion: "Replace placeholder text with real content or remove the section.",
      });
    }
  }

  for (const match of text.matchAll(UNVERIFIED_STAT)) {
    issues.push({
      kind: "unverified-stat",
      phrase: match[0],
      suggestion:
        "Add a source and date for this number, or remove it. Never invent social proof.",
    });
  }

  for (const pattern of TESTIMONIAL_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const phrase = match[0];
      if (seen.has(phrase.toLowerCase())) continue;
      seen.add(phrase.toLowerCase());
      issues.push({
        kind: "placeholder-testimonial",
        phrase,
        suggestion:
          "Use a real, attributed quote with a role and permission, or omit the testimonial.",
      });
    }
  }

  const emDashes = (text.match(/—/g) ?? []).length;
  if (emDashes > 3 || (words >= 150 && emDashes / words > 1 / 150)) {
    issues.push({
      kind: "em-dash",
      phrase: `${emDashes} em dashes in ${words} words`,
      suggestion:
        "Replace most em dashes with commas, colons or full stops. Keep at most one per 300 words.",
    });
  }

  const penalty = Math.min(
    60,
    issues.filter((issue) => issue.kind === "generic-phrase").length * 6 +
      issues.filter((issue) => issue.kind === "em-dash").length * 8 +
      issues.filter((issue) => issue.kind === "unverified-stat").length * 7 +
      issues.filter((issue) => issue.kind === "filler").length * 12 +
      issues.filter((issue) => issue.kind === "placeholder-testimonial").length * 10,
  );

  const summary =
    issues.length === 0
      ? `No generic marketing language detected in ${words} words.`
      : `${issues.length} copy issue${issues.length === 1 ? "" : "s"} in ${words} words, including ${issues.filter((issue) => issue.kind === "generic-phrase").length} generic phrases.`;

  return {
    wordCount: words,
    emDashes,
    issues,
    score: Math.max(0, 100 - penalty),
    summary,
  };
}

export function sampleText(value: string): string {
  return truncate(value, 90);
}
