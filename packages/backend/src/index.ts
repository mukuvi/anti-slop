import { createApp } from "./app.js";
import { env } from "./env.js";

const app = createApp();

const server = app.listen(env.port, env.host, () => {
  const settingsHint =
    process.env.ANTISLOP_PROVIDER === "demo" || !process.env.ANTISLOP_PROVIDER
      ? "demo mode unless configured in the dashboard"
      : process.env.ANTISLOP_PROVIDER;
  console.log(`[antislop] API listening on http://${env.host}:${env.port}`);
  console.log(`[antislop] provider: ${settingsHint}`);
  console.log(`[antislop] allowed roots: ${env.allowedRoots.join(", ")}`);
  console.log(`[antislop] config home: ${env.home}`);
});

function shutdown(signal: string): void {
  console.log(`[antislop] ${signal} received, closing server.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("[antislop] unhandled rejection:", (reason as Error).message);
});
