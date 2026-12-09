import { describe, expect, it } from "vitest";
import {
  ARCHETYPES,
  directionToDesignSystem,
  generateDesignDirection,
  isPurpleOrBlue,
} from "@antislop/core";

describe("design direction generation", () => {
  it("reads industry and audience from the brief", () => {
    const direction = generateDesignDirection({
      brief:
        "A treasury dashboard for finance teams evaluating settlement risk. Calm, precise, institutional.",
    });
    expect(direction.industry).toBe("fintech");
    expect(direction.audience.length).toBeGreaterThan(0);
    expect(direction.palette.background).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("does not default to a purple or blue accent for fintech", () => {
    const direction = generateDesignDirection({
      brief: "A modern fintech landing page for finance teams.",
    });
    expect(isPurpleOrBlue(direction.palette.accent)).toBe(false);
    expect(direction.background.type).not.toBe("video");
  });

  it("chooses a warm commerce direction for a coffee roaster", () => {
    const direction = generateDesignDirection({
      brief:
        "Ridgeway Coffee Roasters, a small-batch coffee roaster selling weekly lots to home brewers. Warm and handmade.",
    });
    expect(direction.industry).toBe("ecommerce");
    expect(direction.typography.display.family).toBe("Fraunces");
    expect(direction.background.type).toBe("photography");
  });

  it("honours an explicit direction id", () => {
    const direction = generateDesignDirection({
      brief: "Apply the market stall direction to this shop.",
      industry: "ecommerce",
      avoidDirections: ARCHETYPES.filter((entry) => entry.id !== "market-stall").map(
        (entry) => entry.id,
      ),
    });
    expect(direction.id).toBe("market-stall");
  });

  it("allows a requested video background and states the performance cost", () => {
    const direction = generateDesignDirection({
      brief:
        "Build a cinematic hero section with a background video for a film festival.",
    });
    expect(direction.background.type).toBe("video");
    expect(direction.background.performanceNotes).toMatch(/poster|Mbps|preload/i);
    expect(direction.background.videoGuidance).toBeTruthy();
  });

  it("produces a descending modular type scale", () => {
    const direction = generateDesignDirection({
      brief: "A developer portfolio with an editorial, technical personality.",
    });
    const sizes = direction.typography.hierarchy.map((step) =>
      Number.parseInt(step.size, 10),
    );
    for (let index = 1; index < sizes.length; index += 1) {
      expect(sizes[index]).toBeLessThanOrEqual(sizes[index - 1]!);
    }
    expect(Number.parseInt(direction.typography.baseSize, 10)).toBeGreaterThanOrEqual(16);
    expect(direction.typography.googleFontsUrl).toContain("fonts.googleapis.com");
  });

  it("varies directions across unrelated briefs", () => {
    const briefs = [
      "A fintech treasury dashboard",
      "A luxury hotel in the Dolomites",
      "A developer portfolio for a systems engineer",
      "A creative agency that makes film titles",
      "A public library service for residents",
      "A coffee roaster selling weekly lots",
    ];
    const ids = new Set(
      briefs.map((brief) => generateDesignDirection({ brief }).id),
    );
    expect(ids.size).toBeGreaterThanOrEqual(3);
  });

  it("can produce a valid design system from the direction", () => {
    const direction = generateDesignDirection({
      brief: "A calm healthcare booking service for patients.",
    });
    const system = directionToDesignSystem(direction, "Clinic");
    expect(system.version).toBe(1);
    expect(system.colors.ink).toBe(direction.palette.ink);
    expect(system.typography.sizes.body).toBeTruthy();
    expect(system.motion.reducedMotion.length).toBeGreaterThan(10);
    expect(system.breakpoints.md).toBe(768);
  });
});
