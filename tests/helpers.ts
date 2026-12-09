import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

export async function tempDir(prefix = "antislop-test-"): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), prefix));
}

export async function writeFiles(
  root: string,
  files: Record<string, string>,
): Promise<void> {
  for (const [rel, content] of Object.entries(files)) {
    const target = path.join(root, rel);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf8");
  }
}

export async function cleanup(root: string): Promise<void> {
  await fs.rm(root, { recursive: true, force: true });
}

export const SLOP_HTML = `<!doctype html>
<html>
  <head><title>Acme</title></head>
  <body class="bg-gradient-to-r from-purple-500 to-blue-500">
    <nav class="backdrop-blur-lg bg-white/10 rounded-full px-4 py-1 text-xs">New</nav>
    <section class="min-h-screen flex flex-col items-center justify-center text-center py-32">
      <span class="rounded-full px-3 py-1 text-xs">Introducing</span>
      <h1 class="text-6xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-blue-500">Unlock the power of AI</h1>
      <p class="text-white/50">The future of work is here. Seamlessly supercharge your workflow.</p>
      <a href="#" class="rounded-full px-6 py-3">Get Started</a>
      <a href="#" class="rounded-full px-6 py-3">Book a Demo</a>
      <p>Trusted by 10,000+ companies</p>
    </section>
    <section class="grid grid-cols-3 gap-8 py-24">
      <div class="rounded-3xl shadow-xl p-8"><h3>Fast</h3><p>Lightning fast</p></div>
      <div class="rounded-3xl shadow-xl p-8"><h3>Secure</h3><p>Enterprise grade</p></div>
      <div class="rounded-3xl shadow-xl p-8"><h3>Scale</h3><p>Limitless scale</p></div>
    </section>
    <section class="grid grid-cols-3 gap-8 py-24">
      <div class="rounded-3xl shadow-xl p-8"><h3>One</h3><p>Lorem ipsum dolor</p></div>
      <div class="rounded-3xl shadow-xl p-8"><h3>Two</h3><p>Lorem ipsum dolor</p></div>
      <div class="rounded-3xl shadow-xl p-8"><h3>Three</h3><p>Lorem ipsum dolor</p></div>
    </section>
  </body>
</html>`;

export const CLEAN_HTML = `<!doctype html>
<html lang="en">
  <head><title>Ridgeway Coffee</title></head>
  <body>
    <header><a href="/">Ridgeway</a><nav><a href="#week">This week</a></nav></header>
    <main>
      <section>
        <p>Lot 14 / Huila, Colombia</p>
        <h1>Coffee roasted on Tuesdays</h1>
        <p>We roast twelve kilos at a time and cup every lot before it goes on the shelf.</p>
        <a href="#week">Shop this week's lot</a>
      </section>
      <section>
        <h2>Three lots on the shelf</h2>
        <ul>
          <li><h3>Huila, Colombia</h3><p>Red apple, panela, chamomile</p><span>$19</span></li>
          <li><h3>Nyeri, Kenya</h3><p>Blackcurrant, tomato leaf, cane sugar</p><span>$22</span></li>
        </ul>
      </section>
      <section>
        <h2>Visit</h2>
        <table><caption>Counter hours</caption><tbody><tr><th scope="row">Friday</th><td>8:00 to 16:00</td></tr></tbody></table>
      </section>
    </main>
  </body>
</html>`;
