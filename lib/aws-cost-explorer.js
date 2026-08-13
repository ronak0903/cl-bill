const crypto = require("crypto");

const costExplorerTarget = "AWSInsightsIndexService.GetCostAndUsage";

function hash(value) {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function hmac(key, value, encoding) {
  return crypto.createHmac("sha256", key).update(value, "utf8").digest(encoding);
}

function signingKey(secretAccessKey, dateStamp, region, service) {
  const dateKey = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, service);
  return hmac(serviceKey, "aws4_request");
}

function awsDateParts(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

function monthRange(year, month, throughDay) {
  const numericYear = Number(year);
  const numericMonth = Number(month);

  if (!Number.isInteger(numericYear) || numericYear < 2000 || numericYear > 2100) {
    throw new Error("A valid billing year is required.");
  }

  if (!Number.isInteger(numericMonth) || numericMonth < 1 || numericMonth > 12) {
    throw new Error("A valid billing month from 1 to 12 is required.");
  }

  const daysInMonth = new Date(Date.UTC(numericYear, numericMonth, 0)).getUTCDate();
  const numericThroughDay = throughDay === undefined || throughDay === null || throughDay === "" ? null : Number(throughDay);

  if (numericThroughDay !== null && (!Number.isInteger(numericThroughDay) || numericThroughDay < 1 || numericThroughDay > daysInMonth)) {
    throw new Error(`A valid through day from 1 to ${daysInMonth} is required.`);
  }

  const start = `${numericYear}-${String(numericMonth).padStart(2, "0")}-01`;
  const endDate = numericThroughDay
    ? new Date(Date.UTC(numericYear, numericMonth - 1, numericThroughDay + 1))
    : new Date(Date.UTC(numericYear, numericMonth, 1));
  const end = isoDate(endDate);

  return { start, end };
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function utcDateFromIso(value) {
  const [year, month, day] = String(value || "").split("-").map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new Error("A valid date in YYYY-MM-DD format is required.");
  }
  return new Date(Date.UTC(year, month - 1, day));
}

function dateRange({ start, end }) {
  const startDate = utcDateFromIso(start);
  const endDate = utcDateFromIso(end);

  if (endDate <= startDate) {
    throw new Error("Cost Explorer end date must be after the start date.");
  }

  return {
    start: isoDate(startDate),
    end: isoDate(endDate),
  };
}

function staticCredentials() {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const sessionToken = process.env.AWS_SESSION_TOKEN;
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1";

  if (!accessKeyId || !secretAccessKey) return null;

  return { accessKeyId, secretAccessKey, sessionToken, region };
}

function signRequest({ body, accessKeyId, secretAccessKey, sessionToken, region, service, host, contentType, extraHeaders = {} }) {
  const { amzDate, dateStamp } = awsDateParts();
  const endpoint = `https://${host}/`;
  const canonicalUri = "/";
  const canonicalQueryString = "";
  const payloadHash = hash(body);

  const headers = {
    "content-type": contentType,
    host,
    "x-amz-date": amzDate,
    ...extraHeaders,
  };

  if (sessionToken) headers["x-amz-security-token"] = sessionToken;

  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${headers[name]}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = ["POST", canonicalUri, canonicalQueryString, canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, credentialScope, hash(canonicalRequest)].join("\n");
  const signature = hmac(signingKey(secretAccessKey, dateStamp, region, service), stringToSign, "hex");

  return {
    endpoint,
    headers: {
      ...headers,
      authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

function xmlValue(xml, tagName) {
  const match = xml.match(new RegExp(`<${tagName}>([^<]+)</${tagName}>`));
  return match ? match[1] : "";
}

function roleSessionName(roleArn) {
  return `client-billing-${hash(roleArn).slice(0, 16)}`;
}

async function assumeRoleWithWebIdentity(roleArn, oidcToken) {
  const trimmedRoleArn = String(roleArn || "").trim();
  const token = oidcToken || process.env.VERCEL_OIDC_TOKEN;
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1";

  if (!trimmedRoleArn) return null;
  if (!token) {
    throw new Error("Vercel OIDC token is missing. Enable OIDC in Vercel and set AWS_ROLE_ARN.");
  }

  const body = new URLSearchParams({
    Action: "AssumeRoleWithWebIdentity",
    Version: "2011-06-15",
    RoleArn: trimmedRoleArn,
    RoleSessionName: roleSessionName(trimmedRoleArn),
    WebIdentityToken: token,
    DurationSeconds: "900",
  }).toString();

  const response = await fetch("https://sts.amazonaws.com/", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
    },
    body,
  });

  const text = await response.text();

  if (!response.ok) {
    const message = xmlValue(text, "Message") || text || "AWS STS AssumeRoleWithWebIdentity request failed.";
    throw new Error(message);
  }

  const accessKeyId = xmlValue(text, "AccessKeyId");
  const secretAccessKey = xmlValue(text, "SecretAccessKey");
  const sessionToken = xmlValue(text, "SessionToken");

  if (!accessKeyId || !secretAccessKey || !sessionToken) {
    throw new Error("AWS STS AssumeRoleWithWebIdentity did not return temporary credentials.");
  }

  return {
    accessKeyId,
    secretAccessKey,
    sessionToken,
    region,
  };
}

async function credentials({ oidcToken } = {}) {
  const staticConfig = staticCredentials();
  if (staticConfig) return staticConfig;

  const oidcConfig = await assumeRoleWithWebIdentity(process.env.AWS_ROLE_ARN, oidcToken);
  if (oidcConfig) return oidcConfig;

  throw new Error("AWS_ROLE_ARN with Vercel OIDC is required to import AWS billing.");
}

async function assumeRole(roleArn, baseCredentials) {
  const trimmedRoleArn = String(roleArn || "").trim();
  if (!trimmedRoleArn) return baseCredentials;

  const body = new URLSearchParams({
    Action: "AssumeRole",
    Version: "2011-06-15",
    RoleArn: trimmedRoleArn,
    RoleSessionName: roleSessionName(trimmedRoleArn),
    DurationSeconds: "900",
  }).toString();

  const signed = signRequest({
    body,
    ...baseCredentials,
    service: "sts",
    host: "sts.amazonaws.com",
    region: "us-east-1",
    contentType: "application/x-www-form-urlencoded; charset=utf-8",
  });

  const response = await fetch(signed.endpoint, {
    method: "POST",
    headers: signed.headers,
    body,
  });

  const text = await response.text();

  if (!response.ok) {
    const message = xmlValue(text, "Message") || text || "AWS STS AssumeRole request failed.";
    throw new Error(message);
  }

  const accessKeyId = xmlValue(text, "AccessKeyId");
  const secretAccessKey = xmlValue(text, "SecretAccessKey");
  const sessionToken = xmlValue(text, "SessionToken");

  if (!accessKeyId || !secretAccessKey || !sessionToken) {
    throw new Error("AWS STS AssumeRole did not return temporary credentials.");
  }

  return {
    ...baseCredentials,
    accessKeyId,
    secretAccessKey,
    sessionToken,
  };
}

async function costExplorerRequest(payload, requestCredentials) {
  const body = JSON.stringify(payload);
  const signed = signRequest({
    body,
    ...requestCredentials,
    service: "ce",
    host: `ce.${requestCredentials.region}.amazonaws.com`,
    contentType: "application/x-amz-json-1.1",
    extraHeaders: {
      "x-amz-target": costExplorerTarget,
    },
  });
  const response = await fetch(signed.endpoint, {
    method: "POST",
    headers: signed.headers,
    body,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const message = data.message || data.Message || text || "AWS Cost Explorer request failed.";
    throw new Error(message);
  }

  return data;
}

async function getAwsCostTotal({ start, end, linkedAccountId, roleArn, oidcToken }) {
  const timePeriod = dateRange({ start, end });
  const baseCredentials = await credentials({ oidcToken });
  const requestCredentials = await assumeRole(roleArn, baseCredentials);
  const basePayload = {
    TimePeriod: {
      Start: timePeriod.start,
      End: timePeriod.end,
    },
    Granularity: "DAILY",
    Metrics: ["UnblendedCost"],
  };

  if (linkedAccountId) {
    basePayload.Filter = {
      Dimensions: {
        Key: "LINKED_ACCOUNT",
        Values: [String(linkedAccountId).trim()],
      },
    };
  }

  let total = 0;
  let nextPageToken;

  do {
    const payload = nextPageToken ? { ...basePayload, NextPageToken: nextPageToken } : basePayload;
    const data = await costExplorerRequest(payload, requestCredentials);
    (data.ResultsByTime || []).forEach((result) => {
      total += Number(result.Total?.UnblendedCost?.Amount || 0);
    });
    nextPageToken = data.NextPageToken;
  } while (nextPageToken);

  return {
    start: timePeriod.start,
    end: timePeriod.end,
    linkedAccountId: linkedAccountId || "",
    roleArn: roleArn || "",
    total: Number(total.toFixed(2)),
    unit: "USD",
  };
}

async function getAwsServiceCosts({ start, end, linkedAccountId, roleArn, oidcToken }) {
  const timePeriod = dateRange({ start, end });
  const baseCredentials = await credentials({ oidcToken });
  const requestCredentials = await assumeRole(roleArn, baseCredentials);
  const basePayload = {
    TimePeriod: {
      Start: timePeriod.start,
      End: timePeriod.end,
    },
    Granularity: "MONTHLY",
    Metrics: ["UnblendedCost"],
    GroupBy: [
      {
        Type: "DIMENSION",
        Key: "SERVICE",
      },
    ],
  };

  if (linkedAccountId) {
    basePayload.Filter = {
      Dimensions: {
        Key: "LINKED_ACCOUNT",
        Values: [String(linkedAccountId).trim()],
      },
    };
  }

  const services = [];
  let nextPageToken;

  do {
    const payload = nextPageToken ? { ...basePayload, NextPageToken: nextPageToken } : basePayload;
    const data = await costExplorerRequest(payload, requestCredentials);
    const groups = data.ResultsByTime?.[0]?.Groups || [];

    groups.forEach((group) => {
      const amount = Number(group.Metrics?.UnblendedCost?.Amount || 0);
      if (amount > 0) {
        services.push({
          service: group.Keys?.[0] || "Unknown AWS service",
          amount: Number(amount.toFixed(2)),
          unit: group.Metrics?.UnblendedCost?.Unit || "USD",
        });
      }
    });

    nextPageToken = data.NextPageToken;
  } while (nextPageToken);

  services.sort((a, b) => b.amount - a.amount || a.service.localeCompare(b.service));

  return {
    start: timePeriod.start,
    end: timePeriod.end,
    linkedAccountId: linkedAccountId || "",
    roleArn: roleArn || "",
    services,
    total: Number(services.reduce((sum, item) => sum + item.amount, 0).toFixed(2)),
  };
}

async function getMonthlyAwsCosts({ year, month, throughDay, linkedAccountId, roleArn, oidcToken }) {
  const timePeriod = monthRange(year, month, throughDay);
  const result = await getAwsServiceCosts({ ...timePeriod, linkedAccountId, roleArn, oidcToken });

  return {
    year: Number(year),
    month: Number(month),
    throughDay: throughDay ? Number(throughDay) : null,
    ...result,
  };
}

module.exports = {
  assumeRole,
  credentials,
  getAwsCostTotal,
  getAwsServiceCosts,
  getMonthlyAwsCosts,
  signRequest,
};
