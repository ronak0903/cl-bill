const http = require("http");
const fs = require("fs");
const path = require("path");
const { getAzureMonthlyCosts, getAzureDateRangeCosts } = require("../lib/azure-cost-management");
const { getGcpMonthlyCosts, getGcpDateRangeCosts } = require("../lib/gcp-billing-bigquery");
const { getAwsServiceCosts, getMonthlyAwsCosts } = require("../lib/aws-cost-explorer");
const { analyzeDeltaReasoning } = require("../lib/delta-reasoning");
const { runAwsResourceAudit } = require("../lib/aws-resource-audit");
const { analyzeAwsCosts } = require("../lib/cost-agent-analysis");
const { createWorkbookBuffer } = require("../lib/report-workbook");
const { getThirdPartyBillingStatuses } = require("../lib/third-party-billing-status");
const { runBudgetAlerts } = require("../api/budget-alerts");
const { runAwsCostSync } = require("../api/aws-sync");
const stateStore = require("../api/state");

const port = Number(process.env.PORT) || 3000;
const rootDir = path.resolve(__dirname, "..");
const frontendDir = path.join(rootDir, "frontend");
const dataDir = path.join(__dirname, "data");
const dataFile = path.join(dataDir, "billing-data.json");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
};

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 5_000_000) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function readBillingData() {
  if (process.env.DATABASE_URL) return null;
  if (!fs.existsSync(dataFile)) return null;
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function writeBillingData(data) {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

function serveStatic(req, res) {
  const requestedPath = req.url === "/" ? "/index.html" : decodeURIComponent(req.url.split("?")[0]);
  const safePath = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(frontendDir, safePath);

  if (!filePath.startsWith(frontendDir)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendJson(res, 404, { error: "Not found" });
      return;
    }

    const extension = path.extname(filePath);
    res.writeHead(200, { "Content-Type": contentTypes[extension] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);

    if (requestUrl.pathname === "/api/health") {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (requestUrl.pathname === "/api/aws-costs" && req.method === "GET") {
      const start = requestUrl.searchParams.get("start");
      const end = requestUrl.searchParams.get("end");
      const costs =
        start && end
          ? await getAwsServiceCosts({
              start,
              end,
              linkedAccountId: requestUrl.searchParams.get("linkedAccountId"),
              roleArn: requestUrl.searchParams.get("roleArn"),
            })
          : await getMonthlyAwsCosts({
              year: requestUrl.searchParams.get("year"),
              month: requestUrl.searchParams.get("month"),
              throughDay: requestUrl.searchParams.get("throughDay"),
              linkedAccountId: requestUrl.searchParams.get("linkedAccountId"),
              roleArn: requestUrl.searchParams.get("roleArn"),
            });
      sendJson(res, 200, costs);
      return;
    }

    if (requestUrl.pathname === "/api/azure-costs" && req.method === "POST") {
      const body = JSON.parse(await readRequestBody(req) || "{}");
      const result = body.start && body.end ? await getAzureDateRangeCosts(body) : await getAzureMonthlyCosts(body);
      sendJson(res, 200, result);
      return;
    }

    if (requestUrl.pathname === "/api/gcp-costs" && req.method === "POST") {
      const body = JSON.parse(await readRequestBody(req) || "{}");
      const result = body.start && body.end ? await getGcpDateRangeCosts(body) : await getGcpMonthlyCosts(body);
      sendJson(res, 200, result);
      return;
    }

    if (requestUrl.pathname === "/api/delta-reasoning" && req.method === "POST") {
      const body = JSON.parse(await readRequestBody(req) || "{}");
      const result = await analyzeDeltaReasoning(body);
      sendJson(res, 200, result);
      return;
    }

    if (requestUrl.pathname === "/api/report-workbook" && req.method === "POST") {
      const body = JSON.parse(await readRequestBody(req) || "{}");
      const buffer = await createWorkbookBuffer(body);
      const filename = String(body.filename || "client-billing-report.xlsx").replace(/"/g, "");
      res.writeHead(200, {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      });
      res.end(buffer);
      return;
    }

    if (requestUrl.pathname === "/api/aws-resource-audit" && req.method === "GET") {
      const result = await runAwsResourceAudit({
        roleArn: requestUrl.searchParams.get("roleArn"),
        region: requestUrl.searchParams.get("region"),
      });
      sendJson(res, 200, result);
      return;
    }

    if (requestUrl.pathname === "/api/cost-agent-analysis" && req.method === "GET") {
      const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);
      const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);
      sendJson(res, 200, {
        configured: hasOpenAi || hasAnthropic,
        provider: hasAnthropic ? "Anthropic" : hasOpenAi ? "OpenAI" : "",
        model: hasAnthropic
          ? process.env.ANTHROPIC_COST_AGENT_MODEL || "claude-sonnet-4-20250514"
          : hasOpenAi
            ? process.env.OPENAI_COST_AGENT_MODEL || "gpt-4o-mini"
            : "",
      });
      return;
    }

    if (requestUrl.pathname === "/api/cost-agent-analysis" && req.method === "POST") {
      const body = await readRequestBody(req);
      const result = await analyzeAwsCosts(JSON.parse(body || "{}"));
      sendJson(res, 200, result);
      return;
    }

    if (requestUrl.pathname === "/api/budget-alerts" && ["GET", "POST"].includes(req.method)) {
      const result = await runBudgetAlerts({ force: requestUrl.searchParams.get("force") === "true" });
      sendJson(res, result.ok ? 200 : 207, result);
      return;
    }

    if (requestUrl.pathname === "/api/aws-sync" && ["GET", "POST"].includes(req.method)) {
      const result = await runAwsCostSync();
      sendJson(res, result.ok ? 200 : 207, result);
      return;
    }

    if (requestUrl.pathname === "/api/third-party-status" && req.method === "GET") {
      const result = await getThirdPartyBillingStatuses({
        year: requestUrl.searchParams.get("year"),
        month: requestUrl.searchParams.get("month"),
      });
      sendJson(res, 200, result);
      return;
    }

    if (requestUrl.pathname === "/api/state" && req.method === "GET") {
      const state = process.env.DATABASE_URL ? await stateStore.readState() : readBillingData() || {};
      sendJson(res, 200, state);
      return;
    }

    if (requestUrl.pathname === "/api/state" && req.method === "PUT") {
      const body = await readRequestBody(req);
      const data = JSON.parse(body);
      const result = process.env.DATABASE_URL ? await stateStore.writeState(data) : (writeBillingData(data), { ok: true, storage: "file" });
      sendJson(res, 200, result);
      return;
    }

    if (requestUrl.pathname.startsWith("/api/")) {
      sendJson(res, 404, { error: "API route not found" });
      return;
    }

    serveStatic(req, res);
  } catch (error) {
    sendJson(res, 500, { error: error.message });
  }
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Stop the old server or run with another port: PORT=${port + 1} npm start`);
    process.exit(1);
  }

  console.error(error);
  process.exit(1);
});

server.listen(port, () => {
  console.log(`Client Billing Tracker running at http://localhost:${port}`);
});
