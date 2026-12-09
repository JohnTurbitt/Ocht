// Loads `.env` for code that runs outside Next.js (the Prisma CLI config and
// the scripts in this folder). Import it first, for its side effect.
// Tolerates a UTF-8 BOM, CRLF line endings and `export ` prefixes, and never
// overrides a variable that is already set in the environment.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function loadEnvFile(path = ".env") {
  const envPath = join(process.cwd(), path);
  if (!existsSync(envPath)) return;

  const raw = readFileSync(envPath, "utf8");
  const contents = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;

  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/i);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = rawValue.trim().replace(/^["']|["']$/g, "");
  }
}

loadEnvFile();
