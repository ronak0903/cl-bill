const { getMonthlyAwsCosts } = require("../lib/aws-cost-explorer");
const { readState, writeState } = require("./state");

function json(res, status, body) {
  res.status(status).json(body);
}

function numberValue(value) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function requestToken(req) {
  const authorization = req.headers.authorization || "";
  if (authorization.startsWith("Bearer ")) return authorization.slice("Bearer ".length);
  return req.headers["x-alert-secret"] || "";
}

function assertAuthorized(req) {
  const validSecrets = [process.env.AWS_SYNC_SECRET, process.env.CRON_SECRET].filter(Boolean);
  if (!validSecrets.length) return;
  if (!validSecrets.includes(requestToken(req))) {
    const error = new Error("Unauthorized");
    error.statusCode = 401;
    throw error;
  }
}

function syncPeriod(now = new Date()) {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return {
    year: today.getUTCFullYear(),
    monthIndex: today.getUTCMonth(),
    month: today.getUTCMonth() + 1,
    throughDay: today.getUTCDate(),
  };
}

function awsServicesForClient(client) {
  client.cloudServices ||= {};
  const services = client.cloudServices.aws || client.services || [];
  client.cloudServices.aws = services;
  client.services = services;
  return services;
}

function findOrCreateService(client, serviceName) {
  const services = awsServicesForClient(client);
  const normalizedName = serviceName.trim().toLowerCase();
  let service = services.find((item) => item.name.trim().toLowerCase() === normalizedName);

  if (!service) {
    service = { name: serviceName.trim(), years: {} };
    services.push(service);
  }

  return service;
}

function ensureYearData(service, year) {
  service.years ||= {};
  service.years[year] ||= { months: Array(12).fill(0), notes: {}, active: {} };
  service.years[year].months ||= Array(12).fill(0);
  service.years[year].notes ||= {};
  service.years[year].active ||= {};
  return service.years[year];
}

function hasMeaningfulServiceData(service) {
  return Object.values(service.years || {}).some((data) => {
    const monthsValue = (data.months || []).some((amount) => numberValue(amount) > 0);
    const notesValue = Object.values(data.notes || {}).some(Boolean);
    const activeValue = Object.values(data.active || {}).some(Boolean);
    return monthsValue || notesValue || activeValue;
  });
}

function clearAwsImportMonth(client, year, monthIndex) {
  awsServicesForClient(client).forEach((service) => {
    const yearData = ensureYearData(service, year);
    yearData.months[monthIndex] = 0;
    delete yearData.notes[monthIndex];
    delete yearData.active[monthIndex];
  });
}

function keepOnlyImportedAwsServices(client, importedNames) {
  const importedNameSet = new Set(importedNames.map((name) => name.trim().toLowerCase()));
  const filteredServices = awsServicesForClient(client).filter(
    (service) => importedNameSet.has(service.name.trim().toLowerCase()) || hasMeaningfulServiceData(service)
  );

  client.cloudServices.aws = filteredServices;
  client.services = filteredServices;
}

function applyAwsImportData(client, data, year, monthIndex) {
  clearAwsImportMonth(client, year, monthIndex);
  data.services.forEach((item) => {
    const service = findOrCreateService(client, item.service);
    const yearData = ensureYearData(service, year);
    yearData.months[monthIndex] = numberValue(item.amount);
  });
  keepOnlyImportedAwsServices(
    client,
    data.services.map((item) => item.service)
  );
}

function configuredAwsClients(state) {
  return (state.clients || []).filter((client) => client.awsLinkedAccountId || client.awsRoleArn);
}

async function runAwsCostSync({ oidcToken, now = new Date() } = {}) {
  const state = await readState();
  const period = syncPeriod(now);
  const updated = [];
  const skipped = [];
  const errors = [];

  state.clients ||= [];
  state.selectedYear = period.year;
  state.currentMonth = period.monthIndex;
  state.compareTo = period.monthIndex;
  state.compareFrom = Math.max(0, period.monthIndex - 1);

  for (const client of configuredAwsClients(state)) {
    try {
      const data = await getMonthlyAwsCosts({
        year: period.year,
        month: period.month,
        throughDay: period.throughDay,
        linkedAccountId: client.awsLinkedAccountId,
        roleArn: client.awsRoleArn,
        oidcToken,
      });

      applyAwsImportData(client, data, period.year, period.monthIndex);
      updated.push({
        clientId: client.id,
        clientName: client.name,
        services: data.services.length,
        total: data.total,
      });
    } catch (error) {
      errors.push({ clientId: client.id, clientName: client.name, error: error.message });
    }
  }

  if (!updated.length && !errors.length) {
    skipped.push({ reason: "no_configured_aws_projects" });
  }

  let storage = null;
  if (updated.length) {
    state.awsSyncHistory ||= [];
    state.awsSyncHistory.unshift({
      syncedAt: new Date().toISOString(),
      year: period.year,
      month: period.month,
      throughDay: period.throughDay,
      updated,
      errors,
    });
    state.awsSyncHistory = state.awsSyncHistory.slice(0, 30);
    storage = await writeState(state);
  }

  return {
    ok: errors.length === 0,
    period,
    storage,
    updated,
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
    const result = await runAwsCostSync({ oidcToken });
    json(res, result.ok ? 200 : 207, result);
  } catch (error) {
    json(res, error.statusCode || 500, { error: error.message });
  }
}

module.exports = handler;
module.exports.runAwsCostSync = runAwsCostSync;
