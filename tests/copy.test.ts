import { describe, expect, it } from "vitest";
import { auditCopy } from "@antislop/core";

describe("copy audit", () => {
  it("finds generic marketing language", () => {
    const audit = auditCopy(
      "<h1>Unlock the power of AI</h1><p>Seamlessly supercharge your workflow and elevate your team.</p>",
    );
    const phrases = audit.issues
      .filter((issue) => issue.kind === "generic-phrase")
      .map((issue) => issue.phrase.toLowerCase());
    expect(phrases).toContain("unlock the power of");
    expect(phrases).toContain("seamlessly");
    expect(phrases).toContain("supercharge");
    expect(audit.score).toBeLessThan(80);
  });

  it("flags unverified statistics without calling them fabricated", () => {
    const audit = auditCopy("<p>Trusted by 10,000+ companies and 99.9% uptime.</p>");
    expect(audit.issues.some((issue) => issue.kind === "unverified-stat")).toBe(true);
    expect(audit.issues.every((issue) => issue.kind !== "placeholder-testimonial")).toBe(true);
  });

  it("flags placeholder testimonials and filler", () => {
    const audit = auditCopy(
      "<blockquote>Jane Doe, CEO at Company says this is great. Lorem ipsum dolor sit amet.</blockquote>",
    );
    expect(audit.issues.some((issue) => issue.kind === "placeholder-testimonial")).toBe(true);
    expect(audit.issues.some((issue) => issue.kind === "filler")).toBe(true);
  });

  it("flags em dash overuse only above the threshold", () => {
    const few = auditCopy("<p>One short line — with a single aside.</p>");
    expect(few.issues.some((issue) => issue.kind === "em-dash")).toBe(false);

    const many = auditCopy(
      "<p>This — and this — and this — and this — and this — is too many.</p>",
    );
    expect(many.issues.some((issue) => issue.kind === "em-dash")).toBe(true);
  });

  it("leaves specific copy clean", () => {
    const audit = auditCopy(`
      <h1>Coffee roasted on Tuesdays</h1>
      <p>We roast twelve kilos at a time and cup every lot before it goes on the shelf.</p>
      <p>Orders close Thursday at 18:00. Collection is Friday from 8:00.</p>
    `);
    expect(audit.issues).toHaveLength(0);
    expect(audit.score).toBe(100);
  });
});
