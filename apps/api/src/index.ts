import "dotenv/config";
import { pool } from "@viggilan/core";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import { auth, webOrigins } from "./auth";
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

// Mount Better Auth handler BEFORE express.json() so raw request bodies stream cleanly
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "@viggilan/api" });
});

app.use("/api", apiRouter);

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
