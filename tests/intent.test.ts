import { describe, expect, it } from "vitest";
import { classifyIntent } from "@antislop/core";

describe("intent classification", () => {
  const cases: Array<[string, string]> = [
    ["Build a modern fintech landing page.", "code"],
    ["Create a cinematic hero section with a background video.", "code"],
    [
      "Review this website and identify everything that looks AI-generated.",
      "review",
    ],
    ["Inspect the current project and suggest improvements.", "inspection"],
    ["Make this website look more premium.", "modification"],
    ["Redesign my developer portfolio.", "modification"],
    ["Which background and type pairing fits an architecture studio?", "advice"],
    ["How should I choose a background video without hurting performance?", "advice"],
    ["What is wrong with the typography on this page?", "review"],
    ["Make the interface more professional without changing its functionality.", "modification"],
    ["Inspect the current project and tell me what framework it uses.", "inspection"],
  ];

  it.each(cases)("classifies %s as %s", (message, expected) => {
    const result = classifyIntent(message);
    expect(result.intent).toBe(expected);
    expect(result.confidence).toBeGreaterThan(0);
    expect(result.rationale.length).toBeGreaterThan(10);
  });

  it("marks project-dependent intents", () => {
    expect(classifyIntent("Review this website for slop").requiresProject).toBe(true);
    expect(classifyIntent("Write a new landing page").requiresProject).toBe(false);
  });

  it("detects a URL that needs browser review", () => {
    const result = classifyIntent("Review https://example.com and screenshot it");
    expect(result.requiresBrowser).toBe(true);
  });
});
