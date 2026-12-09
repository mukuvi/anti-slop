#!/usr/bin/env node
import { startMcpServer } from "./index.js";

startMcpServer().catch((error: unknown) => {
  console.error("[antislop] MCP server failed:", (error as Error).message);
  process.exit(1);
});
