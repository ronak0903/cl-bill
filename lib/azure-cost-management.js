const tokenCache = new Map();

function utcIsoDate(year, monthIndex, day) {
  return new Date(Date.UTC(Number(year), Number(monthIndex), Number(day))).toISOString().slice(0, 10);
}

function monthRange(year, monthIndex, throughDay) {
  const numericYear = Number(year);
  const numericMonthIndex = Number(monthIndex);

  if (!Number.isInteger(numericYear) || numericYear < 2000 || numericYear > 2100) {
    throw new Error("A valid billing year is required.");
  }

  if (!Number.isInteger(numericMonthIndex) || numericMonthIndex < 0 || numericMonthIndex > 11) {
    throw new Error("A valid billing month from 0 to 11 is required.");
  }

  const daysInMonth = new Date(Date.UTC(numericYear, numericMonthIndex + 1, 0)).getUTCDate();
  const numericThroughDay = throughDay === undefined || throughDay === null || throughDay === "" ? null : Number(throughDay);

  if (numericThroughDay !== null && (!Number.isInteger(numericThroughDay) || numericThroughDay < 1 || numericThroughDay > daysInMonth)) {
    throw new Error(`A valid through day from 1 to ${daysInMonth} is required.`);
  }

  const start = utcIsoDate(numericYear, numericMonthIndex, 1);
  const end = numericThroughDay ? utcIsoDate(numericYear, numericMonthIndex, numericThroughDay + 1) : utcIsoDate(numericYear, numericMonthIndex + 1, 1);
  return { start, end };
}

function utcDateFromIso(value) {
  const parts = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parts) {
    throw new Error("A valid date in YYYY-MM-DD format is required.");
  }
  const [, yearStr, monthStr, dayStr] = parts;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error("A valid date in YYYY-MM-DD format is required.");
  }

  return date;
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function resolveExplicitRange({ start, end }) {
  const startDate = utcDateFromIso(start);
  const endDate = utcDateFromIso(end);

  if (endDate <= startDate) {
    throw new Error("Azure Cost Management end date must be after the start date.");
  }

  return { start: isoDate(startDate), end: isoDate(endDate) };
}

function resolveQueryRange({ start, end, year, month, throughDay }) {
  if (start && end) return resolveExplicitRange({ start, end });
  return monthRange(year, month, throughDay);
}

function normalizeScope(scope) {
  const value = String(scope || "").trim();
  if (!value) throw new Error("Azure billing scope is required.");
  return value.replace(/^\/+/, "");
}

function getAzureConfig(input = {}) {
  const tenantId = String(input.tenantId || process.env.AZURE_TENANT_ID || "").trim();
  const clientId = String(input.clientId || process.env.AZURE_CLIENT_ID || "").trim();
  const clientSecret = String(input.clientSecret || process.env.AZURE_CLIENT_SECRET || "").trim();

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error("Azure tenant ID, client ID, and client secret are required.");
  }

  return { tenantId, clientId, clientSecret };
}

async function getAccessToken({ tenantId, clientId, clientSecret }) {
  const cacheKey = `${tenantId}:${clientId}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 30_000) return cached.token;

  const response = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
      scope: "https://management.azure.com/.default",
    }).toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error_description || data.error || "Azure token request failed.");
  }

  const token = String(data.access_token || "").trim();
  if (!token) throw new Error("Azure token endpoint did not return an access token.");

  tokenCache.set(cacheKey, {
    token,
    expiresAt: Date.now() + Math.max(0, Number(data.expires_in || 3600) * 1000),
  });

  return token;
}

function normalizeAzureRows({ scope, start, end, groupBy, result }) {
  const columns = Array.isArray(result?.properties?.columns) ? result.properties.columns : [];
  const rows = Array.isArray(result?.properties?.rows) ? result.properties.rows : [];
  const columnNames = columns.map((column) => String(column?.name || ""));
  const groupIndex = columnNames.findIndex((name) => name.toLowerCase() === groupBy.toLowerCase());
  const costIndex = columnNames.findIndex((name) => name.toLowerCase() === "pretaxcost");
  const quantityIndex = columnNames.findIndex((name) => name.toLowerCase() === "usagequantity");
  const currencyIndex = columnNames.findIndex((name) => name.toLowerCase() === "currency");

  const services = rows
    .map((row) => {
      const cells = Array.isArray(row) ? row : [];
      const name = String(groupIndex >= 0 ? cells[groupIndex] : cells[0] || "Other").trim() || "Other";
      const cost = Number(cells[costIndex >= 0 ? costIndex : 0] || 0);
      const quantity = Number(quantityIndex >= 0 ? cells[quantityIndex] : 0);
      const currency = String(currencyIndex >= 0 ? cells[currencyIndex] : "USD") || "USD";
      if (!cost && !quantity && !name) return null;
      return {
        service: name,
        amount: Number(cost.toFixed(2)),
        quantity: Number(quantity.toFixed(4)),
        currency,
        source: groupBy,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.amount - a.amount || a.service.localeCompare(b.service));

  const total = services.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalQuantity = services.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return {
    provider: "azure",
    scope,
    start,
    end,
    groupBy,
    total: Number(total.toFixed(2)),
    totalQuantity: Number(totalQuantity.toFixed(4)),
    unit: services[0]?.currency || "USD",
    services,
  };
}

async function queryAzureCostManagement({ scope, start, end, year, month, throughDay, tenantId, clientId, clientSecret, grouping = "ServiceName" }) {
  const azureScope = normalizeScope(scope);
  const { start: resolvedStart, end: resolvedEnd } = resolveQueryRange({ start, end, year, month, throughDay });
  const auth = getAzureConfig({ tenantId, clientId, clientSecret });
  const token = await getAccessToken(auth);
  const groupBy = String(grouping || "ServiceName").trim() || "ServiceName";
  const body = {
    type: "Usage",
    timeframe: "Custom",
    timePeriod: { from: `${resolvedStart}T00:00:00Z`, to: `${resolvedEnd}T00:00:00Z` },
    dataset: {
      aggregation: {
        totalCost: { name: "PreTaxCost", function: "Sum" },
        totalUsageQuantity: { name: "UsageQuantity", function: "Sum" },
      },
      granularity: "None",
      grouping: [{ name: groupBy, type: "Dimension" }],
    },
  };

  const response = await fetch(`https://management.azure.com/${azureScope}/providers/Microsoft.CostManagement/query?api-version=2025-03-01`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || data?.error || "Azure Cost Management query failed.";
    throw new Error(message);
  }

  return normalizeAzureRows({ scope: azureScope, start: resolvedStart, end: resolvedEnd, groupBy, result: data });
}

async function getAzureMonthlyCosts({ year, month, throughDay, scope, tenantId, clientId, clientSecret, grouping }) {
  const result = await queryAzureCostManagement({ scope, year, month, throughDay, tenantId, clientId, clientSecret, grouping });

  return {
    year: Number(year),
    month: Number(month),
    throughDay: throughDay ? Number(throughDay) : null,
    ...result,
  };
}

async function getAzureDateRangeCosts({ start, end, scope, tenantId, clientId, clientSecret, grouping }) {
  if (!start || !end) {
    throw new Error("Both a start and end date are required for a date-range Azure import.");
  }

  return queryAzureCostManagement({ scope, start, end, tenantId, clientId, clientSecret, grouping });
}

module.exports = {
  getAzureMonthlyCosts,
  getAzureDateRangeCosts,
};