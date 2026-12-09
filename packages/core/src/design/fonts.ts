/** Curated font catalogue. Every pairing AntiSlop recommends comes from here. */

export interface FontSpec {
  family: string;
  category: "serif" | "sans" | "mono" | "display" | "slab";
  weights: number[];
  fallback: string;
  /** Notes used to explain the pairing in generated directions. */
  character: string;
  google: boolean;
}

export const FONTS: Record<string, FontSpec> = {
  Newsreader: {
    family: "Newsreader",
    category: "serif",
    weights: [400, 500, 600],
    fallback: "Georgia, 'Times New Roman', serif",
    character: "an editorial serif with contemporary proportions",
    google: true,
  },
  Fraunces: {
    family: "Fraunces",
    category: "serif",
    weights: [400, 600, 700],
    fallback: "Georgia, 'Times New Roman', serif",
    character: "a high-contrast display serif with a warm, crafted voice",
    google: true,
  },
  "Cormorant Garamond": {
    family: "Cormorant Garamond",
    category: "serif",
    weights: [400, 500, 600],
    fallback: "Georgia, 'Times New Roman', serif",
    character: "a light, classical serif that reads as luxury rather than default",
    google: true,
  },
  "Instrument Serif": {
    family: "Instrument Serif",
    category: "serif",
    weights: [400],
    fallback: "Georgia, 'Times New Roman', serif",
    character: "a tight, high-contrast serif for oversized headlines",
    google: true,
  },
  Bitter: {
    family: "Bitter",
    category: "slab",
    weights: [400, 500, 700],
    fallback: "Georgia, 'Times New Roman', serif",
    character: "a slab serif with enough structure for data-heavy pages",
    google: true,
  },
  Literata: {
    family: "Literata",
    category: "serif",
    weights: [400, 500, 600],
    fallback: "Georgia, 'Times New Roman', serif",
    character: "a reading serif designed for long-form clarity",
    google: true,
  },
  Lora: {
    family: "Lora",
    category: "serif",
    weights: [400, 500, 600],
    fallback: "Georgia, 'Times New Roman', serif",
    character: "a well-balanced serif that stays legible at small sizes",
    google: true,
  },
  "IBM Plex Sans": {
    family: "IBM Plex Sans",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "an engineered grotesque with a technical, impartial tone",
    google: true,
  },
  "IBM Plex Mono": {
    family: "IBM Plex Mono",
    category: "mono",
    weights: [400, 500, 600],
    fallback: "'SFMono-Regular', Consolas, monospace",
    character: "a calm monospace for labels, data and code",
    google: true,
  },
  Archivo: {
    family: "Archivo",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a sturdy grotesque with a strong editorial grid presence",
    google: true,
  },
  "Space Grotesk": {
    family: "Space Grotesk",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a slightly quirky grotesque with technical overtones",
    google: true,
  },
  "Public Sans": {
    family: "Public Sans",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a neutral, government-grade sans with excellent legibility",
    google: true,
  },
  "Source Sans 3": {
    family: "Source Sans 3",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a humanist sans that softens clinical subject matter",
    google: true,
  },
  Karla: {
    family: "Karla",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a compact grotesque with a friendly, contemporary rhythm",
    google: true,
  },
  Jost: {
    family: "Jost",
    category: "sans",
    weights: [400, 500, 600],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a geometric sans with a fashion-editorial disposition",
    google: true,
  },
  Figtree: {
    family: "Figtree",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a clean geometric sans that lets photography lead",
    google: true,
  },
  Manrope: {
    family: "Manrope",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a rounded-corner grotesque with a modern product feel",
    google: true,
  },
  "DM Sans": {
    family: "DM Sans",
    category: "sans",
    weights: [400, 500, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a low-contrast geometric sans that stays out of the way",
    google: true,
  },
  "Instrument Sans": {
    family: "Instrument Sans",
    category: "sans",
    weights: [400, 500, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a narrow, contemporary grotesque with editorial tension",
    google: true,
  },
  "JetBrains Mono": {
    family: "JetBrains Mono",
    category: "mono",
    weights: [400, 500, 600],
    fallback: "'SFMono-Regular', Consolas, monospace",
    character: "a developer-native monospace with clear glyph distinction",
    google: true,
  },
  "Space Mono": {
    family: "Space Mono",
    category: "mono",
    weights: [400, 700],
    fallback: "'SFMono-Regular', Consolas, monospace",
    character: "a characterful monospace for expressive technical brands",
    google: true,
  },
  "Bebas Neue": {
    family: "Bebas Neue",
    category: "display",
    weights: [400],
    fallback: "'Arial Narrow', 'Helvetica Neue Condensed', sans-serif",
    character: "a condensed display face built for cinematic scale",
    google: true,
  },
  Anton: {
    family: "Anton",
    category: "display",
    weights: [400],
    fallback: "'Arial Narrow', 'Helvetica Neue Condensed', sans-serif",
    character: "a heavy condensed display face with poster energy",
    google: true,
  },
  "Archivo Black": {
    family: "Archivo Black",
    category: "display",
    weights: [400],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a dense black grotesque for unapologetic headlines",
    google: true,
  },
  Syne: {
    family: "Syne",
    category: "display",
    weights: [400, 600, 700],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "an idiosyncratic display sans with gallery energy",
    google: true,
  },
  Sora: {
    family: "Sora",
    category: "sans",
    weights: [400, 500, 600],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a geometric sans with a soft technical edge",
    google: true,
  },
  Outfit: {
    family: "Outfit",
    category: "sans",
    weights: [400, 500, 600],
    fallback: "'Helvetica Neue', Arial, sans-serif",
    character: "a geometric sans that reads modern without being loud",
    google: true,
  },
};

export function getFont(family: string): FontSpec {
  const font = FONTS[family];
  if (!font) throw new Error(`Unknown font family: ${family}`);
  return font;
}

export function googleFontsUrl(families: Array<{ family: string; weights: number[] }>): string {
  const parts = families
    .map(({ family, weights }) => {
      const spec = FONTS[family];
      const usable = spec ? weights.filter((w) => spec.weights.includes(w)) : weights;
      const list = usable.length > 0 ? usable : [400];
      const unique = Array.from(new Set(list)).sort((a, b) => a - b);
      return `family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@${unique.join(";")}`;
    })
    .join("&");
  return `https://fonts.googleapis.com/css2?${parts}&display=swap`;
}
