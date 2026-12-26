import "dotenv/config";
import { pool } from "@viggilan/core";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import { auth, webOrigins } from "./auth";
import { dodoWebhookController } from "./controllers/billing.controller";
import { sendError } from "./controllers/sendError";
import { apiRouter } from "./routes";

export const app = express();

// Cloud Run sits behind Google's HTTPS load balancer proxy.
app.set("trust proxy", 1);

app.use(
  cors({
    origin: webOrigins,
    credentials: true,
  })
);

// Log incoming request flow and completion status (skipping /health probes and query secrets)
app.use((req, res, next) => {
  if (req.path === "/health") {
    next();
    return;
  }
  const start = Date.now();
  console.log(`--> ${req.method} ${req.path}`);
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const orgTag = req.auth?.orgId ? ` [org=${req.auth.orgId}]` : "";
    const log =
      res.statusCode >= 500
        ? console.error
        : res.statusCode >= 400
          ? console.warn
          : console.log;
    log(`<-- ${req.method} ${req.path} ${res.statusCode} (${durationMs}ms)${orgTag}`);
  });
  next();
});

// Mount Better Auth handler BEFORE express.json() so raw request bodies stream cleanly
app.all("/api/auth/*splat", toNodeHandler(auth));

// Dodo signs the exact bytes it sends, so its webhook needs the raw body: express.json() must not parse it first
app.post("/api/webhooks/dodo", express.raw({ type: "application/json" }), dodoWebhookController);

app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "@viggilan/api" });
});

app.use("/api", apiRouter);

app.use(
  (
    err: unknown,
    req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(`Unhandled error on ${req.method} ${req.path}:`, err);
    if (!res.headersSent) {
      sendError(res, err, "Internal server error");
    }
  }
);

const port = Number(process.env.PORT ?? 4000);

if (process.env.NODE_ENV !== "test") {
  const server = app.listen(port, () => {
    console.log(`@viggilan/api listening on http://localhost:${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`@viggilan/api received ${signal}, shutting down...`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
