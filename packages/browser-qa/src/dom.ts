import type { DomSnapshot } from "./types.js";

/**
 * Runs inside the page. It must be self-contained: Playwright serialises this
 * function, so it cannot reference anything from the module scope.
 */
export function collectDom(): DomSnapshot {
  const vw = window.innerWidth;

  function visible(el: Element): boolean {
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function describe(el: Element): string {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const classes = (el.getAttribute("class") ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((name) => `.${name.replace(/[^\w-]/g, "")}`)
      .join("");
    return `${tag}${id}${classes}`;
  }

  function parseColor(value: string): [number, number, number, number] | null {
    const match = /rgba?\(([^)]+)\)/.exec(value);
    if (!match) return null;
    const parts = match[1]!.split(",").map((part) => Number.parseFloat(part.trim()));
    if (parts.length < 3 || parts.some((part) => Number.isNaN(part))) return null;
    return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
  }

  function effectiveBackground(el: Element): [number, number, number, number] {
    let node: Element | null = el;
    while (node) {
      const color = parseColor(window.getComputedStyle(node).backgroundColor);
      if (color && color[3] > 0.9) return color;
      node = node.parentElement;
    }
    return [255, 255, 255, 1];
  }

  function luminance(rgb: [number, number, number, number]): number {
    const channels = [rgb[0], rgb[1], rgb[2]].map((channel) => {
      const value = channel / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
  }

  function contrast(a: [number, number, number, number], b: [number, number, number, number]): number {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  const textElements = Array.from(
    document.querySelectorAll(
      "p,span,a,li,h1,h2,h3,h4,h5,h6,button,label,td,th,blockquote,figcaption,small,strong,em,time",
    ),
  ).filter((el) => visible(el) && (el.textContent ?? "").trim().length >= 3);

  const fonts = new Set<string>();
  const tinyText: DomSnapshot["tinyText"] = [];
  const contrastFailures: DomSnapshot["contrastFailures"] = [];

  for (const el of textElements.slice(0, 400)) {
    const style = window.getComputedStyle(el);
    const family = (style.fontFamily.split(",")[0] ?? "").replace(/["']/g, "").trim();
    if (family) fonts.add(family);

    const size = Number.parseFloat(style.fontSize);
    const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);

    if (size < 12 && text.length > 3 && tinyText.length < 6) {
      const looksLikeLabel =
        style.textTransform === "uppercase" ||
        /(?:label|eyebrow|meta|kicker|caption|tag|badge)/i.test(
          typeof el.className === "string" ? el.className : "",
        ) ||
        (size < 11 && /mono/i.test(style.fontFamily));
      if (!looksLikeLabel) {
        tinyText.push({ selector: describe(el), text, size: Math.round(size * 10) / 10 });
      }
    }

    if (contrastFailures.length < 8 && size >= 12) {
      const fg = parseColor(style.color);
      const bg = effectiveBackground(el);
      if (fg && fg[3] > 0.4) {
        const ratio = contrast(fg, bg);
        const largeText = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
        const minimum = largeText ? 3 : 4.5;
        if (ratio + 0.05 < minimum) {
          contrastFailures.push({
            selector: describe(el),
            text,
            ratio: Math.round(ratio * 100) / 100,
            foreground: style.color,
            background: `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,
            fontSize: Math.round(size),
          });
        }
      }
    }
  }

  const interactive = Array.from(
    document.querySelectorAll("a[href], button, input, select, textarea, [role='button'], [tabindex]:not([tabindex='-1'])"),
  ).filter((el) => visible(el));

  const tapTargets: DomSnapshot["tapTargets"] = [];
  let unlabeledInputs = 0;

  for (const el of interactive.slice(0, 300)) {
    const rect = el.getBoundingClientRect();
    const tag = el.tagName.toLowerCase();
    const isInlineLink = tag === "a" && Boolean(el.closest("p, li, blockquote"));
    const minimumTarget = ["input", "select", "textarea"].includes(tag) ? 44 : 24;
    const type = (el as HTMLInputElement).type;
    if (tag === "input" && type === "hidden") continue;

    if (
      !isInlineLink &&
      (rect.width < minimumTarget || rect.height < minimumTarget) &&
      tapTargets.length < 8
    ) {
      tapTargets.push({
        selector: describe(el),
        text: (el.textContent ?? (el as HTMLInputElement).value ?? "").trim().slice(0, 40),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    }

    if (["input", "select", "textarea"].includes(tag)) {
      const id = el.getAttribute("id");
      const hasLabel =
        Boolean(el.getAttribute("aria-label")) ||
        Boolean(el.getAttribute("aria-labelledby")) ||
        Boolean(id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) ||
        Boolean(el.closest("label"));
      if (!hasLabel) unlabeledInputs += 1;
    }
  }

  const overflowOffenders: DomSnapshot["overflowOffenders"] = [];
  if (document.documentElement.scrollWidth > vw + 1) {
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      if (!visible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.right > vw + 1 || rect.left < -1) {
        overflowOffenders.push({
          selector: describe(el),
          width: Math.round(rect.width),
          right: Math.round(rect.right),
        });
        if (overflowOffenders.length >= 6) break;
      }
    }
    overflowOffenders.sort((a, b) => b.right - a.right);
  }

  const radii = new Map<string, number>();
  const shadows = new Map<string, number>();
  let animated = 0;
  let backdropBlur = 0;
  let gradients = 0;
  let shadowCount = 0;

  for (const el of Array.from(document.querySelectorAll("body *")).slice(0, 1200)) {
    if (!visible(el)) continue;
    const style = window.getComputedStyle(el);
    if (style.animationName && style.animationName !== "none") animated += 1;
    if (style.backdropFilter && style.backdropFilter.includes("blur")) backdropBlur += 1;
    if (style.backgroundImage && style.backgroundImage.includes("gradient")) gradients += 1;
    if (style.boxShadow && style.boxShadow !== "none") {
      shadowCount += 1;
      shadows.set(style.boxShadow, (shadows.get(style.boxShadow) ?? 0) + 1);
    }
    const radius = style.borderRadius;
    if (radius && radius !== "0px" && radius !== "0%") {
      radii.set(radius, (radii.get(radius) ?? 0) + 1);
    }
  }

  const headings = Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6")).map((el) => ({
    level: Number(el.tagName.slice(1)),
    text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 100),
  }));

  const images = Array.from(document.querySelectorAll("img"));
  const imagesMissingAlt = images.filter((img) => !img.hasAttribute("alt")).length;
  const buttons = document.querySelectorAll("button, [role='button']").length;
  const links = document.querySelectorAll("a[href]").length;
  const inputs = Array.from(document.querySelectorAll("input, select, textarea")).filter(
    (el) => (el as HTMLInputElement).type !== "hidden",
  ).length;
  const svgIcons = document.querySelectorAll("svg").length;

  const bodyStyle = window.getComputedStyle(document.body);
  const h1 = document.querySelector("h1");
  const primaryButton = Array.from(document.querySelectorAll("button, a[role='button'], .btn, [class*='button']")).find(
    (el) => visible(el) && window.getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)",
  );

  const metaDescription = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";

  return {
    url: location.href,
    title: document.title,
    description: metaDescription,
    lang: document.documentElement.lang || "",
    viewportWidth: vw,
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    overflow: document.documentElement.scrollWidth > vw + 1,
    overflowOffenders,
    headings,
    counts: {
      elements: document.querySelectorAll("*").length,
      images: images.length,
      imagesMissingAlt,
      buttons,
      links,
      inputs,
      unlabeledInputs,
      svgIcons,
      animated,
      backdropBlur,
      gradients,
      shadows: shadowCount,
    },
    fonts: Array.from(fonts).sort(),
    tinyText,
    contrastFailures,
    tapTargets,
    radii: Array.from(radii.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    shadows: Array.from(shadows.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    colors: {
      bodyBackground: bodyStyle.backgroundColor,
      bodyInk: bodyStyle.color,
      h1Ink: h1 ? window.getComputedStyle(h1).color : "",
      buttonBackground: primaryButton ? window.getComputedStyle(primaryButton).backgroundColor : "",
      buttonInk: primaryButton ? window.getComputedStyle(primaryButton).color : "",
      border: bodyStyle.borderColor,
    },
    bodyText: (document.body.innerText ?? "").slice(0, 120_000),
  };
}
