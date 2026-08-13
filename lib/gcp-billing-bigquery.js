const crypto = require("crypto");

// GCP has no ad hoc "Cost Explorer" API. The supported pattern is: the
// billing account owner enables Cloud Billing export to BigQuery (Console ->
// Billing -> Billing export), which streams itemized cost rows into a
// BigQuery table. We authenticate as a service account (JWT Bearer flow,
// signed locally with Node's built-in crypto — no google-auth-library
// dependency needed) and run a parameterized SQL query against that table.

const tokenCache = new Map();

function base64url(input) {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function parseServiceAccount(serviceAccountJson) {
  let parsed;
  try {
    parsed = typeof serviceAccountJson === "string" ? JSON.parse(serviceAccountJson) : serviceAccountJson;
  } catch (error) {
    throw new Error("GCP service account key is not valid JSON. Paste the full downloaded JSON key file contents.");
  }

  const clientEmail = String(parsed?.client_email || "").trim();
  const privateKey = String(parsed?.private_key || "").trim();

  if (!clientEmail || !privateKey) {
    throw new Error("GCP service account JSON must include client_email and private_key fields.");
  }

  return { clientEmail, privateKey };
}

async function getAccessToken({ clientEmail, privateKey }) {
  const cached = tokenCache.get(clientEmail);
  if (cached && cached.expiresAt > Date.now() + 30_000) return cached.token;

  const header = { alg: "RS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const claim = {
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/bigquery.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  };

  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claim))}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();

  let signature;
  try {
    signature = signer.sign(privateKey).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch (error) {
    throw new Error("Could not sign the GCP auth request — check the service account private_key formatting (it must include the literal newlines).");
  }

  const jwt = `${unsigned}.${signature}`;

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }).toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error_description || data.error || "GCP token request failed.");
  }

  const token = String(data.access_token || "").trim();
  if (!token) throw new Error("GCP token endpoint did not return an access token.");

  tokenCache.set(clientEmail, { token, expiresAt: Date.now() + Math.max(0, Number(data.expires_in || 3600) * 1000) });
  return token;
}

function assertIsoDate(value, label) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) throw new Error(`A valid ${label} date in YYYY-MM-DD format is required.`);
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(`A valid ${label} date in YYYY-MM-DD format is required.`);
  }
  return String(value);
}

function monthRange(year, monthIndex) {
  const numericYear = Number(year);
  const numericMonthIndex = Number(monthIndex);

  if (!Number.isInteger(numericYear) || numericYear < 2000 || numericYear > 2100) {
    throw new Error("A valid billing year is required.");
  }
  if (!Number.isInteger(numericMonthIndex) || numericMonthIndex < 0 || numericMonthIndex > 11) {
    throw new Error("A valid billing month from 0 to 11 is required.");
  }

  const start = new Date(Date.UTC(numericYear, numericMonthIndex, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(numericYear, numericMonthIndex + 1, 1)).toISOString().slice(0, 10);
  return { start, end };
}

// Same dual-mode resolution as Azure: explicit start/end (date-range imports,
// used by the Comparison tab) OR year/month (single-month imports, used by
// the Projects tab).
function resolveQueryRange({ year, month, start, end }) {
  if (start !== undefined || end !== undefined) {
    return { start: assertIsoDate(start, "start"), end: assertIsoDate(end, "end") };
  }
  return monthRange(year, month);
}

function requireTableRef(table) {
  const value = String(table || "").trim();
  if (!value) throw new Error("GCP cost export table is required (project.dataset.table).");
  if (value.split(".").length < 3) {
    throw new Error("GCP cost export table must be a fully qualified project.dataset.table reference.");
  }
  // Backtick-escape for safe interpolation into the FROM clause. Table refs
  // are validated to be dot-separated identifiers above; still escape any
  // stray backtick defensively before it reaches the query string.
  return value.replace(/`/g, "");
}

async function runBigQuery({ billingProjectId, accessToken, query, parameters }) {
  const project = String(billingProjectId || "").trim();
  if (!project) throw new Error("GCP billing project ID is required to run BigQuery jobs.");

  const response = await fetch(`https://bigquery.googleapis.com/bigquery/v2/projects/${encodeURIComponent(project)}/queries`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query,
      useLegacySql: false,
      parameterMode: "NAMED",
      queryParameters: parameters,
      timeoutMs: 30000,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error?.message || "BigQuery query failed.");
  }
  if (!data.jobComplete) {
    throw new Error("BigQuery query did not finish within the timeout. Try a narrower date range.");
  }
  return data;
}

function rowsFromBigQueryResult(data) {
  const fieldNames = (data.schema?.fields || []).map((field) => field.name);
  const rows = data.rows || [];
  return rows.map((row) => {
    const values = (row.f || []).map((cell) => cell.v);
    const record = {};
    fieldNames.forEach((name, index) => {
      record[name] = values[index];
    });
    return record;
  });
}

function normalizeGcpRows(records) {
  const services = records
    .map((record) => ({
      service: String(record.service || "Unknown service"),
      amount: Number(record.net_cost || 0),
      quantity: Number(record.quantity || 0),
      unit: "",
      currency: record.currency || "USD",
    }))
    .filter((row) => row.service);

  const total = services.reduce((sum, row) => sum + row.amount, 0);
  return { services, total };
}

async function queryGcpCosts({ serviceAccountJson, billingProjectId, costTable, projectFilter, year, month, start, end }) {
  const auth = parseServiceAccount(serviceAccountJson);
  const range = resolveQueryRange({ year, month, start, end });
  const table = requireTableRef(costTable);
  const filterProject = String(projectFilter || "").trim();
  if (!String(billingProjectId || "").trim()) throw new Error("GCP billing project ID is required to run BigQuery jobs.");

  const accessToken = await getAccessToken(auth);

  const query = `
    SELECT
      service.description AS service,
      currency,
      SUM(cost) + SUM(IFNULL((SELECT SUM(c.amount) FROM UNNEST(credits) c), 0)) AS net_cost,
      SUM(IFNULL(usage.amount, 0)) AS quantity
    FROM \`${table}\`
    WHERE DATE(usage_start_time) >= @startDate
      AND DATE(usage_start_time) < @endDate
      ${filterProject ? "AND project.id = @projectId" : ""}
    GROUP BY service, currency
    ORDER BY net_cost DESC
  `;

  const parameters = [
    { name: "startDate", parameterType: { type: "DATE" }, parameterValue: { value: range.start } },
    { name: "endDate", parameterType: { type: "DATE" }, parameterValue: { value: range.end } },
  ];
  if (filterProject) {
    parameters.push({ name: "projectId", parameterType: { type: "STRING" }, parameterValue: { value: filterProject } });
  }

  const data = await runBigQuery({ billingProjectId, accessToken, query, parameters });
  const records = rowsFromBigQueryResult(data);
  return normalizeGcpRows(records);
}

async function getGcpMonthlyCosts(options) {
  return queryGcpCosts(options);
}

async function getGcpDateRangeCosts(options) {
  return queryGcpCosts(options);
}

module.exports = { getGcpMonthlyCosts, getGcpDateRangeCosts };
