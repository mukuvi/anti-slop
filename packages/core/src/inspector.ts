import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  ComponentInfo,
  Framework,
  ProjectProfile,
  ProjectTokens,
} from "./types.js";
import {
  isInside,
  pathExists,
  readTextFile,
  relativeTo,
  resolveProjectPath,
  walkFiles,
} from "./utils.js";
import { loadProjectConfig } from "./design-system/store.js";

const CODE_EXTENSIONS = [".tsx", ".jsx", ".ts", ".js", ".vue", ".svelte", ".astro"];
const STYLE_EXTENSIONS = [".css", ".scss", ".sass", ".less"];
const HTML_EXTENSIONS = [".html", ".htm"];

interface PackageJson {
  name?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
}

async function readPackageJson(root: string): Promise<PackageJson> {
  const file = path.join(root, "package.json");
  if (!(await pathExists(file))) return {};
  try {
    return JSON.parse(await readTextFile(file, 200_000)) as PackageJson;
  } catch {
    return {};
  }
}

/** Merge dependency manifests from workspace packages so a monorepo root can
 *  still be recognised as a React + Tailwind project. */
async function readWorkspaceDependencies(
  root: string,
  pkg: PackageJson,
): Promise<{
  deps: Record<string, string>;
  packages: string[];
}> {
  const configured = Array.isArray(pkg.workspaces)
    ? pkg.workspaces
    : pkg.workspaces?.packages ?? [];
  const deps: Record<string, string> = {};
  const packages: string[] = [];

  for (const pattern of configured.slice(0, 12)) {
    if (!pattern.endsWith("/*")) continue;
    const base = path.join(root, pattern.slice(0, -2));
    let entries;
    try {
      entries = await fs.readdir(base, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries.slice(0, 20)) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      const manifest = path.join(base, entry.name, "package.json");
      if (!(await pathExists(manifest))) continue;
      try {
        const nested = JSON.parse(await readTextFile(manifest, 100_000)) as PackageJson;
        Object.assign(deps, nested.devDependencies ?? {}, nested.dependencies ?? {});
        if (nested.name) packages.push(nested.name);
      } catch {
        // Ignore an unreadable workspace manifest.
      }
    }
  }

  return { deps, packages };
}

async function detectPackageManagerAsync(
  root: string,
): Promise<ProjectProfile["packageManager"]> {
  for (const [file, manager] of [
    ["pnpm-lock.yaml", "pnpm"],
    ["yarn.lock", "yarn"],
    ["bun.lockb", "bun"],
    ["bun.lock", "bun"],
    ["package-lock.json", "npm"],
  ] as Array<[string, ProjectProfile["packageManager"]]>) {
    if (await pathExists(path.join(root, file))) return manager;
  }
  return "unknown";
}

function detectFramework(
  deps: Record<string, string>,
  files: string[],
  root: string,
): { framework: Framework; version?: string } {
  const has = (name: string): boolean => Boolean(deps[name]);
  if (has("next")) return { framework: "nextjs", version: deps.next };
  if (has("nuxt") || has("nuxt3")) return { framework: "nuxt", version: deps.nuxt ?? deps.nuxt3 };
  if (has("@sveltejs/kit")) {
    return { framework: "sveltekit", version: deps["@sveltejs/kit"] };
  }
  if (has("vue")) return { framework: "vue", version: deps.vue };
  if (has("svelte")) return { framework: "svelte", version: deps.svelte };
  if (has("astro")) return { framework: "astro", version: deps.astro };
  if (has("react") || has("react-dom")) {
    return { framework: "react", version: deps.react };
  }
  const rels = files.map((file) => relativeTo(root, file));
  if (rels.some((file) => file.endsWith(".vue"))) return { framework: "vue" };
  if (rels.some((file) => file.endsWith(".svelte"))) return { framework: "svelte" };
  if (rels.some((file) => file.endsWith(".astro"))) return { framework: "astro" };
  if (rels.some((file) => file.endsWith(".html"))) return { framework: "html" };
  return { framework: "unknown" };
}

async function detectStyling(
  deps: Record<string, string>,
  files: string[],
  root: string,
): Promise<string[]> {
  const styles: string[] = [];
  const hasDep = (name: string): boolean => Boolean(deps[name]);
  if (hasDep("tailwindcss")) {
    const major = deps.tailwindcss?.replace(/[^0-9.]/g, "") ?? "";
    styles.push(major.startsWith("4") ? "Tailwind CSS v4" : "Tailwind CSS");
  }
  if (hasDep("styled-components")) styles.push("styled-components");
  if (hasDep("@emotion/react")) styles.push("Emotion");
  if (hasDep("sass") || hasDep("node-sass")) styles.push("Sass");
  if (hasDep("bootstrap")) styles.push("Bootstrap");
  if (hasDep("@chakra-ui/react")) styles.push("Chakra UI");
  if (hasDep("@mui/material")) styles.push("Material UI");
  if (hasDep("styled-jsx")) styles.push("styled-jsx");
  if (hasDep("unocss")) styles.push("UnoCSS");
  if (hasDep("class-variance-authority")) styles.push("CVA variants");

  const rels = files.map((file) => relativeTo(root, file));
  if (rels.some((file) => file.endsWith(".module.css"))) styles.push("CSS Modules");
  if (rels.some((file) => file.endsWith(".scss"))) styles.push("SCSS");
  if (rels.some((file) => file.endsWith(".css"))) styles.push("Plain CSS");
  if (styles.length === 0) styles.push("No styling layer detected");
  return Array.from(new Set(styles));
}

function classifyComponent(root: string, file: string): ComponentInfo {
  const rel = relativeTo(root, file);
  const base = path.basename(file);
  const name = base.replace(/\.(d\.)?(tsx?|jsx?|vue|svelte|astro|css|scss|sass|less)$/i, "");
  const dir = rel.split("/");
  let kind: ComponentInfo["kind"] = "component";
  const inRouter =
    dir.includes("pages") ||
    dir.includes("routes") ||
    dir.includes("app") ||
    dir.includes("views");

  if (/\.(css|scss|sass|less)$/i.test(base)) {
    kind = "style";
  } else if (inRouter && /^(page|index|route|layout|loading|error|not-found|template|head)$/i.test(name)) {
    kind = /^(layout|template)$/i.test(name) ? "layout" : "page";
  } else if (dir.includes("components") || dir.includes("ui")) {
    kind = "component";
  }
  return { path: rel, name, kind };
}

function collectRoutes(root: string, files: string[]): string[] {
  const routes = new Set<string>();
  for (const file of files) {
    const rel = relativeTo(root, file);
    if (
      /(^|\/)(pages|app|routes)\//.test(rel) &&
      /(index|page|route)\.(t|j)sx?$/.test(rel)
    ) {
      let route = rel
        .replace(/(^|\/)(pages|app|routes)\//, "/")
        .replace(/\/(page|route|index)\.(t|j)sx?$/, "")
        .replace(/\.(t|j)sx?$/, "");
      if (route === "" || route === "/") route = "/";
      route = route
        .replace(/\/\([^/]+\)/g, "")
        .replace(/\[([^\]]+)\]/g, ":$1");
      routes.add(route || "/");
    }
    if (rel.endsWith(".html")) {
      routes.add(`/${path.basename(rel)}`);
    }
  }
  return Array.from(routes).sort().slice(0, 80);
}

function parseCssVariables(source: string): Record<string, string> {
  const variables: Record<string, string> = {};
  for (const match of source.matchAll(/(--[a-zA-Z0-9-_]+)\s*:\s*([^;}{]+);/g)) {
    const name = match[1];
    const value = match[2]?.trim();
    if (name && value && variables[name] === undefined) variables[name] = value;
  }
  return variables;
}

function parseTailwindTokens(source: string): {
  colors: string[];
  fonts: string[];
  radii: string[];
  shadows: string[];
} {
  const block = (key: string): string => {
    const index = source.indexOf(`${key}:`);
    if (index < 0) return "";
    const start = source.indexOf("{", index);
    if (start < 0) return "";
    let depth = 0;
    for (let cursor = start; cursor < source.length; cursor += 1) {
      const character = source[cursor];
      if (character === "{") depth += 1;
      else if (character === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start + 1, cursor);
      }
    }
    return source.slice(start + 1, Math.min(source.length, start + 5000));
  };

  const keys = (value: string): string[] => {
    const found = new Set<string>();
    for (const match of value.matchAll(/['"]?([a-zA-Z0-9_-]+)['"]?\s*:/g)) {
      if (match[1] && !/^(extend|theme|colors|fontFamily|borderRadius|boxShadow)$/.test(match[1])) {
        found.add(match[1]);
      }
    }
    return Array.from(found).slice(0, 30);
  };

  return {
    colors: keys(block("colors")),
    fonts: keys(block("fontFamily")),
    radii: keys(block("borderRadius")),
    shadows: keys(block("boxShadow")),
  };
}

async function collectTokens(
  root: string,
  stylesheets: string[],
  files: string[],
): Promise<ProjectTokens> {
  const cssVariables: Record<string, string> = {};
  const rawFamilies = new Set<string>();
  for (const sheet of stylesheets.slice(0, 40)) {
    try {
      const source = await readTextFile(sheet, 300_000);
      Object.assign(cssVariables, parseCssVariables(source));
      for (const match of source.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
        const value = match[1]?.trim();
        if (value) rawFamilies.add(value);
      }
    } catch {
      // A single unreadable stylesheet should not fail the inspection.
    }
  }

  const fontFamilies = new Set<string>();
  for (const raw of rawFamilies) {
    const variable = /^var\((--[a-zA-Z0-9-_]+)\)$/.exec(raw);
    const value = variable ? cssVariables[variable[1] ?? ""] ?? "" : raw;
    const first = value.split(",")[0]?.replace(/["']/g, "").trim();
    if (
      first &&
      !/^(inherit|initial|unset|revert|sans-serif|serif|monospace|system-ui)$/i.test(first) &&
      !first.startsWith("var(")
    ) {
      fontFamilies.add(first);
    }
  }

  let tailwind = { colors: [] as string[], fonts: [] as string[], radii: [] as string[], shadows: [] as string[] };
  const configFile = files.find((file) =>
    /tailwind\.config\.(js|cjs|mjs|ts)$/.test(file),
  );
  if (configFile) {
    try {
      tailwind = parseTailwindTokens(await readTextFile(configFile, 300_000));
    } catch {
      // Ignore malformed tailwind config; report it as a warning elsewhere.
    }
  }

  return {
    cssVariables,
    tailwindColors: tailwind.colors,
    tailwindFonts: tailwind.fonts,
    tailwindRadii: tailwind.radii,
    tailwindShadows: tailwind.shadows,
    fontFamilies: Array.from(fontFamilies).slice(0, 20),
  };
}

export interface InspectOptions {
  allowedRoots?: string[];
  maxFiles?: number;
}

export async function inspectProject(
  projectRoot: string,
  options: InspectOptions = {},
): Promise<ProjectProfile> {
  const root = resolveProjectPath(projectRoot, options.allowedRoots ?? []);
  const stat = await fs.stat(root).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Project directory does not exist: ${root}`);
  }

  const warnings: string[] = [];
  const pkg = await readPackageJson(root);
  const workspace = await readWorkspaceDependencies(root, pkg);
  const deps = {
    ...workspace.deps,
    ...(pkg.peerDependencies ?? {}),
    ...(pkg.devDependencies ?? {}),
    ...(pkg.dependencies ?? {}),
  };

  const codeFiles = await walkFiles(root, {
    extensions: [...CODE_EXTENSIONS, ...STYLE_EXTENSIONS, ...HTML_EXTENSIONS],
    maxFiles: options.maxFiles ?? 1200,
  });
  const allFiles = codeFiles.filter((file) => isInside(root, file));
  const { framework, version } = detectFramework(deps, allFiles, root);
  const styling = await detectStyling(deps, allFiles, root);

  const components = allFiles
    .filter((file) => CODE_EXTENSIONS.some((ext) => file.endsWith(ext)) || file.endsWith(".css"))
    .map((file) => classifyComponent(root, file))
    .filter((component) => component.kind !== "style")
    .slice(0, 300);

  const stylesheets = allFiles.filter((file) =>
    STYLE_EXTENSIONS.some((ext) => file.endsWith(ext)),
  );
  const pages = collectRoutes(root, allFiles);
  const tokens = await collectTokens(root, stylesheets, allFiles);
  const loaded = await loadProjectConfig(root).catch((error: Error) => {
    warnings.push(error.message);
    return null;
  });

  const typescript =
    (await pathExists(path.join(root, "tsconfig.json"))) ||
    allFiles.some((file) => file.endsWith(".ts") || file.endsWith(".tsx"));

  const signals: string[] = [];
  signals.push(
    framework === "unknown"
      ? "No known framework detected; treating the project as static HTML or a custom build."
      : `${framework}${version ? ` ${version}` : ""} detected.`,
  );
  if (typescript) signals.push("TypeScript is present.");
  if (workspace.packages.length > 0) {
    signals.push(
      `Monorepo: ${workspace.packages.length} workspace package${workspace.packages.length === 1 ? "" : "s"} detected (${workspace.packages.slice(0, 4).join(", ")}).`,
    );
  }
  if (allFiles.some((file) => /(^|\/)app\/.*page\.(t|j)sx$/.test(relativeTo(root, file)))) {
    signals.push("Next.js App Router structure (app/**/page).");
  }
  if (deps["framer-motion"] || deps.motion) signals.push("Framer Motion is installed.");
  if (deps["lucide-react"]) signals.push("Lucide icons are installed.");
  if (tokens.tailwindColors.length > 0) {
    signals.push(`Tailwind config defines ${tokens.tailwindColors.length} custom colour keys.`);
  }
  if (Object.keys(tokens.cssVariables).length > 0) {
    signals.push(`${Object.keys(tokens.cssVariables).length} CSS custom properties found.`);
  }
  if (loaded) {
    signals.push(
      `AntiSlop config found (direction: ${loaded.config.design.directionName ?? loaded.config.design.directionId ?? "unset"}).`,
    );
  }

  if (allFiles.length >= (options.maxFiles ?? 1200)) {
    warnings.push("File limit reached; the inventory is partial and review may miss deep components.");
  }
  if (stylesheets.length === 0 && !styling.includes("Tailwind CSS")) {
    warnings.push("No stylesheet or Tailwind config found; tokens may be inline or generated at runtime.");
  }

  return {
    root,
    name: pkg.name?.replace(/^@[^/]+\//, "") ?? path.basename(root),
    framework,
    frameworkVersion: version,
    styling,
    typescript,
    packageManager: await detectPackageManagerAsync(root),
    scripts: pkg.scripts ?? {},
    components,
    pages,
    stylesheets: stylesheets.slice(0, 80).map((file) => relativeTo(root, file)),
    tokens,
    fileCount: allFiles.length,
    scannedFiles: allFiles.length,
    hasAntiSlop: Boolean(loaded),
    designSystem: loaded?.config.designSystem,
    signals,
    warnings,
  };
}

export function projectToMarkdown(profile: ProjectProfile): string {
  const componentList = profile.components
    .slice(0, 40)
    .map((component) => `- \`${component.path}\` (${component.kind})`)
    .join("\n");

  return `## Project context

- **Name:** ${profile.name}
- **Root:** \`${profile.root}\`
- **Framework:** ${profile.framework}${profile.frameworkVersion ? ` ${profile.frameworkVersion}` : ""}
- **TypeScript:** ${profile.typescript ? "yes" : "no"}
- **Package manager:** ${profile.packageManager}
- **Styling:** ${profile.styling.join(", ")}
- **Files scanned:** ${profile.scannedFiles}
- **AntiSlop configured:** ${profile.hasAntiSlop ? "yes" : "no"}

### Components

${componentList || "No component-style source files found."}

${profile.pages.length > 0 ? `### Routes\n\n${profile.pages.map((page) => `- \`${page}\``).join("\n")}\n` : ""}
### Tokens

- CSS variables: ${Object.keys(profile.tokens.cssVariables).length}
- Tailwind colour keys: ${profile.tokens.tailwindColors.join(", ") || "none"}
- Tailwind fonts: ${profile.tokens.tailwindFonts.join(", ") || "none"}
- Font families in CSS: ${profile.tokens.fontFamilies.join(", ") || "none"}

${profile.signals.map((signal) => `- ${signal}`).join("\n")}
${profile.warnings.length > 0 ? `\n> ${profile.warnings.join("\n> ")}` : ""}
`;
}

export function summarizeProject(profile: ProjectProfile): string {
  return `${profile.name}: ${profile.framework}${profile.frameworkVersion ? ` ${profile.frameworkVersion}` : ""}, ${profile.styling.join(" / ")}, ${profile.components.length} components, ${profile.stylesheets.length} stylesheets${profile.hasAntiSlop ? ", AntiSlop configured" : ", no AntiSlop config"}`;
}
