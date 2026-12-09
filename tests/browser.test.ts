import { describe, expect, it } from "vitest";
import { capturePage, checkBrowser } from "@antislop/browser-qa";

describe("browser QA", () => {
  it("rejects non-http URLs before launching a browser", async () => {
    await expect(capturePage({ url: "file:///etc/passwd" })).rejects.toThrow(
      /only http and https/i,
    );
    await expect(capturePage({ url: "javascript:alert(1)" })).rejects.toThrow(
      /only http and https/i,
    );
    await expect(capturePage({ url: "not a url" })).rejects.toThrow(/not valid/i);
  });

  it("reports whether Playwright is available without throwing", async () => {
    const result = await checkBrowser();
    expect(typeof result.available).toBe("boolean");
    expect(typeof result.detail).toBe("string");
    expect(result.detail.length).toBeGreaterThan(5);
  });
});
