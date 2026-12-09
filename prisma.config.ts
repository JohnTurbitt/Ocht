// Prisma 7 loads this config before anything reads `.env`, so load it here to
// use the same DATABASE_URL as the app.
import "./prisma/loadEnv";
import { defineConfig } from "prisma/config";

const databaseUrl =
  process.env.DATABASE_URL ??
  // Local fallback keeps `prisma generate` usable before a project `.env` exists.
  "postgresql://postgres:postgres@localhost:5432/ocht?schema=public";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: databaseUrl,
  },
});
