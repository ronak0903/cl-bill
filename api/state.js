const storageKey = "client-billing-state";
let memoryState = null;
let pgPool = null;
let pgReady = false;

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const host = process.env.DB_HOST;
  const name = process.env.DB_NAME;
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;
  const port = process.env.DB_PORT || "5432";

  if (!host || !name || !user || !password) return null;

  const encodedUser = encodeURIComponent(user);
  const encodedPassword = encodeURIComponent(password);
  const sslMode = process.env.DB_SSL === "false" ? "" : "?sslmode=require";
  return `postgresql://${encodedUser}:${encodedPassword}@${host}:${port}/${name}${sslMode}`;
}

function pgSslConfig(url) {
  if (process.env.DB_SSL === "false" || url.includes("sslmode=disable")) return false;
  if (process.env.DB_SSL === "true" || url.includes("sslmode=require")) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

function postgresConfig() {
  const connectionString = databaseUrl();
  if (!connectionString) return null;
  return {
    connectionString,
    ssl: pgSslConfig(connectionString),
  };
}

function getPgPool() {
  const config = postgresConfig();
  if (!config) return null;

  if (!pgPool) {
    const { Pool } = require("pg");
    pgPool = new Pool(config);
  }

  return pgPool;
}

async function ensurePostgresTable(pool) {
  if (pgReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_state (
      id text PRIMARY KEY,
      data jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  pgReady = true;
}

async function readPostgresState() {
  const pool = getPgPool();
  if (!pool) return null;

  await ensurePostgresTable(pool);
  const result = await pool.query("SELECT data FROM app_state WHERE id = $1", [storageKey]);
  return result.rows[0]?.data || {};
}

async function writePostgresState(data) {
  const pool = getPgPool();
  if (!pool) return null;

  await ensurePostgresTable(pool);
  await pool.query(
    `
      INSERT INTO app_state (id, data, updated_at)
      VALUES ($1, $2::jsonb, now())
      ON CONFLICT (id)
      DO UPDATE SET data = EXCLUDED.data, updated_at = now()
    `,
    [storageKey, JSON.stringify(data)]
  );

  return { ok: true, storage: "postgres" };
}

function kvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

async function kvRequest(path, options = {}) {
  const config = kvConfig();
  if (!config) return null;

  const response = await fetch(`${config.url}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`KV request failed: ${response.status} ${message}`);
  }

  return response.json();
}

async function readState() {
  const postgresState = await readPostgresState();
  if (postgresState) return postgresState;

  const result = await kvRequest(`/get/${storageKey}`);
  if (!result) return memoryState || {};
  if (!result.result) return {};
  return typeof result.result === "string" ? JSON.parse(result.result) : result.result;
}

async function writeState(data) {
  const postgresResult = await writePostgresState(data);
  if (postgresResult) return postgresResult;

  const result = await kvRequest("/pipeline", {
    method: "POST",
    body: JSON.stringify([["SET", storageKey, JSON.stringify(data)]]),
  });

  if (!result) {
    memoryState = data;
    return { ok: true, storage: "memory" };
  }

  return { ok: true, storage: "kv" };
}

async function handler(req, res) {
  try {
    if (req.method === "GET") {
      res.status(200).json(await readState());
      return;
    }

    if (req.method === "PUT") {
      const result = await writeState(req.body || {});
      res.status(200).json(result);
      return;
    }

    res.setHeader("Allow", "GET, PUT");
    res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

module.exports = handler;
module.exports.readState = readState;
module.exports.writeState = writeState;
