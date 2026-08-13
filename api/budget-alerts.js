const { getAwsCostTotal } = require("../lib/aws-cost-explorer");
const { readState, writeState } = require("./state");

function json(res, status, body) {
  res.status(status).json(body);
}

function numberValue(value) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function addDays(date, days) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function periodRanges(now = new Date()) {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const yesterday = addDays(today, -1);
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));

  return {
    daily: {
      label: isoDate(yesterday),
      start: isoDate(yesterday),
      end: isoDate(today),
    },
    monthly: {
      label: `${today.getUTCFullYear()}-${String(today.getUTCMonth() + 1).padStart(2, "0")}`,
      start: isoDate(monthStart),
      end: isoDate(addDays(today, 1)),
    },
  };
}

function hasConfiguredNotifier() {
  return Boolean(process.env.SLACK_WEBHOOK_URL || (process.env.RESEND_API_KEY && process.env.ALERT_EMAIL_TO && process.env.ALERT_EMAIL_FROM));
}

function requestToken(req) {
  const authorization = req.headers.authorization || "";
  if (authorization.startsWith("Bearer ")) return authorization.slice("Bearer ".length);
  return req.headers["x-alert-secret"] || "";
}

function assertAuthorized(req) {
  const validSecrets = [process.env.BUDGET_ALERT_SECRET, process.env.CRON_SECRET].filter(Boolean);
  if (!validSecrets.length) return;
  if (!validSecrets.includes(requestToken(req))) {
    const error = new Error("Unauthorized");
    error.statusCode = 401;
    throw error;
  }
}

function alertKey({ client, kind, period, budget }) {
  return [client.id, kind, period.label, Number(budget).toFixed(2)].join(":");
}

function alertMessage(alert) {
  return [
    `Billing budget alert: ${alert.clientName}`,
    `${alert.kind === "daily" ? "Daily" : "Monthly"} spend is ${money(alert.total)} against a ${money(alert.budget)} budget.`,
    `Period: ${alert.period.start} to ${alert.period.end}`,
    alert.linkedAccountId ? `AWS linked account: ${alert.linkedAccountId}` : "",
    alert.roleArn ? `AWS role: ${alert.roleArn}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function sendSlack(alert) {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return null;

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: alertMessage(alert) }),
  });

  if (!response.ok) {
    throw new Error(`Slack alert failed: ${response.status} ${await response.text()}`);
  }

  return "slack";
}

async function sendEmail(alert) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.ALERT_EMAIL_TO;
  const from = process.env.ALERT_EMAIL_FROM;
  if (!apiKey || !to || !from) return null;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: to.split(",").map((value) => value.trim()).filter(Boolean),
      subject: `Billing budget alert: ${alert.clientName}`,
      text: alertMessage(alert),
    }),
  });

  if (!response.ok) {
    throw new Error(`Email alert failed: ${response.status} ${await response.text()}`);
  }

  return "email";
}

async function sendNotifications(alert) {
  const results = await Promise.all([sendSlack(alert), sendEmail(alert)]);
  return results.filter(Boolean);
}

function budgetChecksForClient(client, ranges) {
  return [
    {
      kind: "daily",
      budget: numberValue(client.dailyBudget),
      period: ranges.daily,
    },
    {
      kind: "monthly",
      budget: numberValue(client.monthlyBudget),
      period: ranges.monthly,
    },
  ].filter((check) => check.budget > 0);
}

async function runBudgetAlerts({ force = false, oidcToken } = {}) {
  const state = await readState();
  const ranges = periodRanges();
  const sent = [];
  const skipped = [];
  const errors = [];
  const history = state.budgetAlertHistory || {};
  const notifierConfigured = hasConfiguredNotifier();

  for (const client of state.clients || []) {
    const linkedAccountId = client.awsLinkedAccountId || "";
    const roleArn = client.awsRoleArn || "";
    if (!linkedAccountId && !roleArn) continue;

    for (const check of budgetChecksForClient(client, ranges)) {
      try {
        const key = alertKey({ client, ...check });
        if (history[key] && !force) {
          skipped.push({ clientId: client.id, clientName: client.name, kind: check.kind, reason: "already_sent" });
          continue;
        }

        const cost = await getAwsCostTotal({
          start: check.period.start,
          end: check.period.end,
          linkedAccountId,
          roleArn,
          oidcToken,
        });

        if (cost.total < check.budget) {
          skipped.push({ clientId: client.id, clientName: client.name, kind: check.kind, total: cost.total, budget: check.budget, reason: "under_budget" });
          continue;
        }

        const alert = {
          clientId: client.id,
          clientName: client.name,
          kind: check.kind,
          budget: check.budget,
          total: cost.total,
          period: check.period,
          linkedAccountId,
          roleArn,
        };
        const channels = notifierConfigured ? await sendNotifications(alert) : [];

        history[key] = {
          sentAt: new Date().toISOString(),
          channels,
          total: cost.total,
          budget: check.budget,
        };
        sent.push({ ...alert, channels });
      } catch (error) {
        errors.push({ clientId: client.id, clientName: client.name, kind: check.kind, error: error.message });
      }
    }
  }

  state.budgetAlertHistory = history;
  if (sent.length) await writeState(state);

  return {
    ok: errors.length === 0,
    notifierConfigured,
    sent,
    skipped,
    errors,
  };
}

async function handler(req, res) {
  try {
    if (!["GET", "POST"].includes(req.method)) {
      res.setHeader("Allow", "GET, POST");
      json(res, 405, { error: "Method not allowed" });
      return;
    }

    assertAuthorized(req);
    const oidcToken = Array.isArray(req.headers["x-vercel-oidc-token"])
      ? req.headers["x-vercel-oidc-token"][0]
      : req.headers["x-vercel-oidc-token"];
    const force = req.query?.force === "true";
    const result = await runBudgetAlerts({ force, oidcToken });
    json(res, result.ok ? 200 : 207, result);
  } catch (error) {
    json(res, error.statusCode || 500, { error: error.message });
  }
}

module.exports = handler;
module.exports.runBudgetAlerts = runBudgetAlerts;
