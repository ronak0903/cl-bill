const crypto = require("crypto");

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function monthRange(year = new Date().getUTCFullYear(), month = new Date().getUTCMonth() + 1) {
  const numericYear = Number(year);
  const numericMonth = Number(month);
  const start = new Date(Date.UTC(numericYear, numericMonth - 1, 1));
  const end = new Date(Date.UTC(numericYear, numericMonth, 0));
  return {
    year: numericYear,
    month: numericMonth,
    start: isoDate(start),
    end: isoDate(end),
  };
}

function moneyFromAzure(value) {
  if (!value) return "";
  const amount = value.value ?? value.amount ?? "";
  const currency = value.currency || value.currencyCode || "";
  return [amount, currency].filter(Boolean).join(" ");
}

function basicAuth(username, password) {
  return Buffer.from(`${username}:${password}`, "utf8").toString("base64");
}

function normalizeName(value) {
  return String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function base64Url(value) {
  return Buffer.from(value).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function gcpServiceAccount() {
  const raw = process.env.GCP_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (!parsed.client_email || !parsed.private_key) throw new Error("GCP_SERVICE_ACCOUNT_JSON must include client_email and private_key.");
  return parsed;
}

async function azureAccessToken() {
  const tenantId = process.env.AZURE_TENANT_ID;
  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  if (!tenantId || !clientId || !clientSecret) return null;

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
    scope: "https://management.azure.com/.default",
  });

  const response = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error_description || result.error || "Azure token request failed.");
  return result.access_token;
}

function invoiceMatchesMonth(invoice, range) {
  const properties = invoice.properties || invoice;
  const dates = [
    properties.invoiceDate,
    properties.dueDate,
    properties.billingPeriodStartDate,
    properties.periodStartDate,
  ].filter(Boolean);
  return dates.some((date) => String(date).slice(0, 7) === `${range.year}-${String(range.month).padStart(2, "0")}`);
}

async function getAzureStatus(range) {
  const billingAccountId = process.env.AZURE_BILLING_ACCOUNT_ID;
  const token = await azureAccessToken();
  if (!billingAccountId || !token) {
    return {
      provider: "Azure",
      status: "Not configured",
      detail: "Set AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, and AZURE_BILLING_ACCOUNT_ID.",
    };
  }

  const url = `https://management.azure.com/providers/Microsoft.Billing/billingAccounts/${encodeURIComponent(
    billingAccountId
  )}/invoices?api-version=2024-04-01`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || "Azure invoice request failed.");

  const invoices = Array.isArray(result.value) ? result.value : [];
  const invoice = invoices.find((item) => invoiceMatchesMonth(item, range)) || invoices[0];
  if (!invoice) {
    return {
      provider: "Azure",
      status: "No invoice found",
      detail: `No Azure invoice was returned for ${range.start} to ${range.end}.`,
    };
  }

  const properties = invoice.properties || invoice;
  const amountDue = moneyFromAzure(properties.amountDue || properties.totalAmountDue);
  return {
    provider: "Azure",
    status: properties.status || (amountDue ? "Amount due" : "Invoice found"),
    amount: amountDue || moneyFromAzure(properties.amountDue),
    invoiceId: properties.invoiceId || invoice.name || "",
    dueDate: properties.dueDate || "",
    detail: "Live Azure invoice data from Microsoft Billing.",
  };
}

async function gcpAccessToken() {
  if (process.env.GCP_ACCESS_TOKEN) return process.env.GCP_ACCESS_TOKEN;

  const account = gcpServiceAccount();
  if (!account) return null;

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/cloud-billing.readonly",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  };
  const unsigned = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(payload))}`;
  const signature = crypto.createSign("RSA-SHA256").update(unsigned).sign(account.private_key);
  const assertion = `${unsigned}.${base64Url(signature)}`;

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error_description || result.error || "GCP token request failed.");
  return result.access_token;
}

async function getGcpStatus() {
  const billingAccountId = process.env.GCP_BILLING_ACCOUNT_ID;
  const token = await gcpAccessToken();
  if (!billingAccountId || !token) {
    return {
      provider: "GCP",
      status: "Not configured",
      detail: "Set GCP_BILLING_ACCOUNT_ID and either GCP_SERVICE_ACCOUNT_JSON or GCP_ACCESS_TOKEN.",
    };
  }

  const accountName = billingAccountId.startsWith("billingAccounts/") ? billingAccountId : `billingAccounts/${billingAccountId}`;
  const response = await fetch(`https://cloudbilling.googleapis.com/v1/${accountName}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || "GCP billing account request failed.");

  return {
    provider: "GCP",
    status: result.open ? "Billing account open" : "Billing account closed",
    detail: "GCP Cloud Billing API confirms account state, but does not expose invoice payment status.",
    invoiceId: result.name || "",
  };
}

async function getTwilioStatus(range) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!accountSid || !authToken) {
    return {
      provider: "Twilio",
      status: "Not configured",
      detail: "Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.",
    };
  }

  const headers = { Authorization: `Basic ${basicAuth(accountSid, authToken)}` };
  const accountUsage = await getTwilioAccountUsage({ accountSid, headers, range });
  const subaccountItems = await getTwilioSubaccountUsageItems({ parentAccountSid: accountSid, headers, range });
  const totalSubaccountUsage = subaccountItems.reduce((sum, item) => sum + Number(item.amountValue || 0), 0);

  return {
    provider: "Twilio",
    status: "Usage available",
    amount: `${accountUsage.usageTotal.toFixed(2)} ${accountUsage.currency}`,
    amountValue: Number(accountUsage.usageTotal.toFixed(2)),
    period: `${range.start} to ${range.end}`,
    items: subaccountItems,
    detail: `Usage for ${range.start} to ${range.end}. Current Twilio balance is ${accountUsage.balanceAmount} ${accountUsage.currency}. Subaccount usage found: ${totalSubaccountUsage.toFixed(2)} ${accountUsage.currency}. Twilio API does not expose a simple invoice paid flag here.`,
  };
}

async function getTwilioAccountUsage({ accountSid, headers, range }) {
  const [balanceResponse, usageResponse] = await Promise.all([
    fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Balance.json`, { headers }),
    fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Usage/Records/Monthly.json?StartDate=${range.start}&EndDate=${range.end}`,
      { headers }
    ),
  ]);
  const balance = await balanceResponse.json().catch(() => ({}));
  const usage = await usageResponse.json().catch(() => ({}));
  if (!balanceResponse.ok) throw new Error(balance.message || "Twilio balance request failed.");
  if (!usageResponse.ok) throw new Error(usage.message || "Twilio usage request failed.");

  const records = Array.isArray(usage.usage_records) ? usage.usage_records : [];
  const usageTotal = records.reduce((sum, item) => sum + Number(item.price || 0), 0);
  const currency = balance.currency || "USD";
  return {
    balanceAmount: balance.balance || "0",
    currency,
    usageTotal,
  };
}

async function getTwilioSubaccountUsageItems({ parentAccountSid, headers, range }) {
  const accountsResponse = await fetch(`https://api.twilio.com/2010-04-01/Accounts.json?PageSize=1000`, { headers });
  const accounts = await accountsResponse.json().catch(() => ({}));
  if (!accountsResponse.ok) return [];

  const subaccounts = (accounts.accounts || []).filter((account) => account.sid && account.sid !== parentAccountSid);
  const usageResults = await Promise.all(
    subaccounts.map(async (account) => {
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${account.sid}/Usage/Records/Monthly.json?StartDate=${range.start}&EndDate=${range.end}`,
        { headers }
      );
      const usage = await response.json().catch(() => ({}));
      if (!response.ok) return null;
      const records = Array.isArray(usage.usage_records) ? usage.usage_records : [];
      const usageTotal = records.reduce((sum, item) => sum + Number(item.price || 0), 0);
      return {
        name: account.friendly_name || account.sid,
        matchKey: normalizeName(account.friendly_name || account.sid),
        accountSid: account.sid,
        amountValue: Number(usageTotal.toFixed(2)),
        amount: usageTotal.toFixed(2),
        period: `${range.start} to ${range.end}`,
      };
    })
  );

  return usageResults.filter(Boolean);
}

async function getSendGridStatus() {
  const apiKey = process.env.SENDGRID_API_KEY;
  if (!apiKey) {
    return {
      provider: "SendGrid",
      status: "Not configured",
      detail: "Set SENDGRID_API_KEY.",
    };
  }

  const headers = { Authorization: `Bearer ${apiKey}` };

  const response = await fetch("https://api.sendgrid.com/v3/user/credits", { headers });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(result.errors) ? result.errors.map((error) => error.message).join("; ") : "";
    if (response.status === 403 || /forbidden/i.test(message)) {
      const accountResponse = await fetch("https://api.sendgrid.com/v3/user/account", { headers });
      if (accountResponse.ok) {
        const account = await accountResponse.json().catch(() => ({}));
        return {
          provider: "SendGrid",
          status: "Account reachable",
          detail: `Authenticated as ${account.username || account.email || "SendGrid account"}, but this SendGrid plan denied the credit balance endpoint.`,
        };
      }
      throw new Error("SendGrid returned access forbidden. This SendGrid plan may not allow API access to credit balance.");
    }
    throw new Error(message || "SendGrid credit balance request failed.");
  }

  return {
    provider: "SendGrid",
    status: "Credit balance available",
    amount: `${result.remain ?? result.remaining ?? ""} remaining`.trim(),
    detail: `Credits used: ${result.used ?? "unknown"} of ${result.total ?? "unknown"}. SendGrid exposes credit balance through this API, but not a simple invoice paid flag.`,
  };
}

async function safeProviderStatus(provider, getter) {
  try {
    return await getter();
  } catch (error) {
    return {
      provider,
      status: "Error",
      detail: error.message,
    };
  }
}

async function getThirdPartyBillingStatuses({ year, month } = {}) {
  const range = monthRange(year, month);
  const checkedAt = new Date().toISOString();
  const providers = await Promise.all([
    safeProviderStatus("Azure", () => getAzureStatus(range)),
    safeProviderStatus("GCP", () => getGcpStatus(range)),
    safeProviderStatus("SendGrid", () => getSendGridStatus()),
    safeProviderStatus("Twilio", () => getTwilioStatus(range)),
  ]);

  return { checkedAt, range, providers };
}

module.exports = { getThirdPartyBillingStatuses };
