#!/usr/bin/env node
/**
 * One-command launcher used by `npm run dev`, `npm run build`, `npm start` and `npm run db:seed`.
 *
 * - If DATABASE_URL is set (environment or .env), that PostgreSQL server is used.
 * - Otherwise a bundled PostgreSQL (the `embedded-postgres` package) is started with its data in
 *   ./.data/postgres, listening on localhost only. Nothing needs to be installed or configured.
 *
 * Then pending migrations are applied, an empty database is seeded, and the requested Next.js
 * command runs. The bundled database stops when the command exits.
 *
 *   node scripts/launch.mjs <dev|build|start|seed|prices> [extra arguments for next]
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, ".data", "postgres");
const DB_NAME = "serverpartpicker";
const DB_USER = "postgres";
// Only reachable from this machine (PostgreSQL listens on localhost); not a secret.
const DB_PASSWORD = "serverpartpicker-local";
const DB_PORT = Number(process.env.SPP_DB_PORT ?? 54329);

const [command = "dev", ...passThrough] = process.argv.slice(2);
const COMMANDS = ["dev", "build", "start", "seed", "prices"];
const log = (msg) => console.log(`\x1b[36m[serverpartpicker]\x1b[0m ${msg}`);

if (!COMMANDS.includes(command)) {
  console.error(`Unknown command "${command}". Use one of: ${COMMANDS.join(", ")}`);
  process.exit(1);
}

// .env is optional; Next.js and Prisma read it too, this only decides which database to use.
for (const file of [".env", ".env.local"]) {
  const full = path.join(ROOT, file);
  if (!existsSync(full)) continue;
  if (typeof process.loadEnvFile === "function") process.loadEnvFile(full);
  else require("dotenv").config({ path: full }); // Node < 20.12
}

/** Run a Node CLI (resolved from node_modules) with the current environment. */
function runNode(script, args, { inherit = true } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd: ROOT, stdio: inherit ? "inherit" : "pipe", env: process.env });
    let output = "";
    child.stdout?.on("data", (d) => (output += d));
    child.stderr?.on("data", (d) => (output += d));
    child.on("error", reject);
    child.on("exit", (code, signal) =>
      code === 0 ? resolve() : reject(new Error(`${output.trim()}\n${args.join(" ")} exited with ${signal ?? `code ${code}`}`.trim())),
    );
  });
}

const bin = {
  prisma: () => require.resolve("prisma/build/index.js"),
  next: () => require.resolve("next/dist/bin/next"),
  tsx: () => path.join(path.dirname(require.resolve("tsx/package.json")), "dist", "cli.mjs"),
};

async function canConnect(connectionString) {
  const { Client } = require("pg");
  const client = new Client({ connectionString, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    await client.end();
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}

/** Starts the bundled PostgreSQL unless one is already serving this data directory. Returns a stop function. */
async function startBundledDatabase() {
  const adminUrl = `postgresql://${DB_USER}:${DB_PASSWORD}@localhost:${DB_PORT}/postgres`;
  const running = await canConnect(adminUrl);
  let pg = null;

  if (running.ok) {
    log(`Using the bundled database already running on port ${DB_PORT}.`);
  } else if (running.error?.code !== "ECONNREFUSED") {
    throw new Error(
      `Port ${DB_PORT} is in use by something that is not this app's database (${running.error?.message}). ` +
        `Set SPP_DB_PORT to a free port, or set DATABASE_URL to use your own PostgreSQL server.`,
    );
  } else {
    let EmbeddedPostgres;
    try {
      ({ default: EmbeddedPostgres } = await import("embedded-postgres"));
    } catch {
      throw new Error("The bundled database is not installed. Run `npm install`, or set DATABASE_URL to use your own PostgreSQL server.");
    }
    const isRoot = typeof process.getuid === "function" && process.getuid() === 0;
    if (isRoot) {
      // PostgreSQL will not run as root, so the bundled server runs as a "postgres" user, which must be able
      // to reach the project folder. Private parent folders (mode 700, e.g. /root) prevent that.
      for (let dir = ROOT; dir !== path.dirname(dir); dir = path.dirname(dir)) {
        if ((statSync(dir).mode & 0o001) === 0) {
          throw new Error(
            `Running as root: the bundled PostgreSQL runs as the "postgres" user, which cannot enter ${dir}. ` +
              `Run as a normal user, move the project to a folder other users can open, or set DATABASE_URL to use your own PostgreSQL server.`,
          );
        }
      }
    }
    pg = new EmbeddedPostgres({
      databaseDir: DATA_DIR,
      user: DB_USER,
      password: DB_PASSWORD,
      port: DB_PORT,
      persistent: true,
      // Always UTF-8: otherwise initdb follows the OS locale (e.g. WIN1252 on Windows), which cannot store all text.
      initdbFlags: ["--encoding=UTF8", "--locale=C"],
      // PostgreSQL refuses to run as root; in root-only environments (containers) the library runs it as a "postgres" user.
      createPostgresUser: isRoot,
      onLog: () => {},
      onError: (e) => {
        const text = String(e instanceof Error ? e.message : e);
        if (/error|fatal|panic/i.test(text)) console.error(`[postgres] ${text.trim()}`);
      },
    });
    if (!existsSync(path.join(DATA_DIR, "PG_VERSION"))) {
      log(`First run: creating the bundled database in ${path.relative(ROOT, DATA_DIR)} …`);
      mkdirSync(path.dirname(DATA_DIR), { recursive: true });
      await pg.initialise();
    }
    await pg.start();
    log(`Bundled PostgreSQL started on localhost:${DB_PORT}.`);
  }

  const { Client } = require("pg");
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  const createDb = () =>
    admin.query(`create database "${DB_NAME}" with encoding 'UTF8' lc_collate 'C' lc_ctype 'C' template template0`);
  const found = await admin.query("select pg_encoding_to_char(encoding) as enc from pg_database where datname = $1", [DB_NAME]);
  if (!found.rowCount) {
    await createDb();
  } else if (found.rows[0].enc !== "UTF8") {
    // Created by an earlier version with the OS default encoding. Recreate it if it holds no data yet.
    const probe = new Client({ connectionString: adminUrl.replace(/\/postgres$/, `/${DB_NAME}`) });
    await probe.connect();
    const hasData = await probe
      .query('select exists (select 1 from "Product") or exists (select 1 from "Build") as any')
      .then((r) => r.rows[0].any)
      .catch(() => false);
    await probe.end();
    if (hasData) {
      await admin.end();
      throw new Error(
        `The bundled database uses the ${found.rows[0].enc} text encoding instead of UTF-8. Stop the app, delete the .data folder and run it again (this removes saved builds).`,
      );
    }
    log(`Recreating the empty database with UTF-8 encoding (was ${found.rows[0].enc}) …`);
    await admin.query(`drop database "${DB_NAME}"`);
    await createDb();
  }
  await admin.end();

  process.env.DATABASE_URL = `postgresql://${DB_USER}:${DB_PASSWORD}@localhost:${DB_PORT}/${DB_NAME}`;
  return async () => {
    if (pg) {
      await pg.stop().catch(() => {});
      log("Bundled PostgreSQL stopped.");
    }
  };
}

async function productCount() {
  const { Client } = require("pg");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const r = await client.query('select count(*)::int as n from "Product"');
    return r.rows[0].n;
  } finally {
    await client.end();
  }
}

async function main() {
  let stopDatabase = async () => {};
  if (process.env.DATABASE_URL) {
    log("Using the database from DATABASE_URL.");
    const check = await canConnect(process.env.DATABASE_URL);
    if (!check.ok) throw new Error(`Cannot connect to DATABASE_URL: ${check.error?.message}. Remove DATABASE_URL to use the bundled database instead.`);
    const { Client } = require("pg");
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    const enc = (await client.query("show server_encoding")).rows[0].server_encoding;
    await client.end();
    if (enc !== "UTF8") throw new Error(`The database in DATABASE_URL uses the ${enc} encoding; ServerPartPicker needs a UTF8 database.`);
  } else {
    stopDatabase = await startBundledDatabase();
  }

  let child = null;
  let stopping = false;
  const shutdown = async (code) => {
    if (stopping) return;
    stopping = true;
    if (child && child.exitCode === null) child.kill("SIGTERM");
    await stopDatabase();
    process.exitCode = code;
    // Let the event loop drain (the database library runs its own exit hooks); force exit if something lingers.
    setTimeout(() => process.exit(code), 5000).unref();
  };
  process.on("SIGINT", () => shutdown(130));
  process.on("SIGTERM", () => shutdown(143));

  try {
    log("Applying database migrations …");
    await runNode(bin.prisma(), ["migrate", "deploy"], { inherit: false });
    const count = await productCount();
    if (command === "seed" || count === 0) {
      log(count === 0 ? "Empty database: loading the product catalogue and featured builds …" : "Re-seeding the catalogue …");
      await runNode(bin.tsx(), [path.join("prisma", "seed.ts")]);
    }
    if (command === "seed") return shutdown(0);
    if (command === "prices") {
      await runNode(bin.tsx(), [path.join("scripts", "sync-prices.ts")]);
      return shutdown(0);
    }

    const buildMissing = !existsSync(path.join(ROOT, ".next", "BUILD_ID"));
    if (command === "build" || (command === "start" && buildMissing)) {
      log("Building the production bundle …");
      await runNode(bin.next(), ["build", ...(command === "build" ? passThrough : [])]);
      if (command === "build") return shutdown(0);
    }

    const nextArgs = command === "dev" ? ["dev", ...passThrough] : ["start", ...passThrough];
    log(command === "dev" ? "Starting the development server …" : "Starting the production server …");
    child = spawn(process.execPath, [bin.next(), ...nextArgs], { cwd: ROOT, stdio: "inherit", env: process.env });
    child.on("exit", (code) => shutdown(code ?? 0));
  } catch (error) {
    console.error(`\n${error.message}`);
    await shutdown(1);
  }
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
});
