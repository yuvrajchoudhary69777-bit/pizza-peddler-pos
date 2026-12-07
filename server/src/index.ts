import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import { DB_PATH } from "./db";
import menu from "./routes/menu";
import outlet from "./routes/outlet";
import orders from "./routes/orders";
import inventory from "./routes/inventory";
import recipes from "./routes/recipes";
import reports from "./routes/reports";
import sync from "./routes/sync";
import { startSyncWorker, syncStatus } from "./services/syncService";
import { logger } from "./lib/logger";

const app = express();

app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    db: DB_PATH,
    ts: new Date().toISOString(),
    sync: syncStatus()
  });
});

app.use("/api/menu", menu);
app.use("/api/outlet", outlet);
app.use("/api/orders", orders);
app.use("/api/inventory", inventory);
app.use("/api/recipes", recipes);
app.use("/api/reports", reports);
app.use("/api/sync", sync);

// Desktop app / single-PC install: the same server also serves the built billing screen.
const clientDist = process.env.CLIENT_DIST;
if (clientDist && fs.existsSync(path.join(clientDist, "index.html"))) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api\/|health).*/, (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error("Request failed", err?.message || err);
  res.status(err?.status || 500).json({ error: err?.message || "Server error" });
});

const port = Number(process.env.PORT || 4001);

// The desktop app sets HOST=127.0.0.1 so nobody else on the shop Wi-Fi can reach the POS.
const host = process.env.HOST || "0.0.0.0";

app.listen(port, host, () => {
  logger.info("Pizza Peddler API running on http://localhost:" + port);
  logger.info("SQLite database: " + DB_PATH);
  startSyncWorker();
});
