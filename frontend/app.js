const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const defaultServices = [
  "Amplify",
  "Amazon Connect",
  "API Gateway",
  "Backup",
  "Bedrock",
  "CloudFront",
  "CloudTrail",
  "CloudWatch",
  "CloudWatch Events",
  "CodeBuild",
  "CodePipeline",
  "Cognito",
  "Comprehend",
  "Config",
  "Contact Center",
  "Cost Explorer",
  "Data Transfer",
  "DynamoDB",
  "DataSync",
  "EC2 Container Registry (ECR)",
  "Elastic Compute Cloud",
  "Elastic Container Service",
  "Elastic File System",
  "Elastic Load Balancing",
];

const defaultProviderServices = {
  aws: defaultServices,
  gcp: [
    "Compute Engine",
    "Cloud Storage",
    "Cloud SQL",
    "BigQuery",
    "Google Kubernetes Engine",
    "Cloud Run",
    "Cloud Functions",
    "VPC Network",
    "Cloud Load Balancing",
    "Cloud Logging",
    "Cloud Monitoring",
  ],
  azure: [
    "Virtual Machines",
    "Storage Accounts",
    "Azure SQL Database",
    "App Service",
    "Azure Kubernetes Service",
    "Azure Functions",
    "Virtual Network",
    "Load Balancer",
    "Bandwidth",
    "Azure Monitor",
    "Key Vault",
  ],
  hetzner: ["Staging", "Production", "Storage", "Other"],
};

const cloudProviders = [
  {
    id: "aws",
    name: "AWS",
    subtitle: "Monthly AWS and third-party cost tracker",
    note: "",
  },
  {
    id: "gcp",
    name: "GCP",
    subtitle: "Monthly GCP and third-party cost tracker",
    note: "",
  },
  {
    id: "azure",
    name: "Azure",
    subtitle: "Monthly Azure and third-party cost tracker",
    note: "",
  },
  {
    id: "hetzner",
    name: "Bitcot Hetzner Cloud",
    subtitle: "Monthly Hetzner Cloud cost tracker",
    note: "",
  },
];
const allProvidersOption = {
  id: "all",
  name: "All providers",
  subtitle: "Monthly cloud and third-party cost tracker",
  note: "",
};
const providerOptions = [allProvidersOption, ...cloudProviders];

const providerColors = {
  aws: "#eb6834",
  gcp: "#1baf7a",
  azure: "#2a78d6",
  hetzner: "#4a3aa7",
  saas: "#eda100",
  other: "#8a94a6",
};

const alertToneColors = {
  Critical: "#d03b3b",
  Warning: "#fab219",
  Info: "#2a78d6",
  Good: "#0ca30c",
};

function providerColor(providerId) {
  return providerColors[providerId] || providerColors.other;
}

const projectProviderOverrides = {
  "azure-org": "azure",
  gcp: "gcp",
  "bitcot-hetzner-cloud": "hetzner",
  stonehenge: "hetzner",
};

const defaultVendors = ["AWS", "GCP", "Azure", "SendGrid", "Loom", "Twilio", "Postman", "Firebase", "Uptime Robot"];
const defaultThirdPartyVendorAccounts = {
  aws: [
    {
      name: "AWS accounts",
      rows: ["1st Org", "2nd Org", "Bitcot-staging"],
    },
  ],
  gcp: [
    {
      name: "BitCot Billing",
      rows: ["BitCot Billing"],
    },
  ],
  azure: [
    {
      name: "devops@bitcot.com",
      rows: ["devops@bitcot.com"],
    },
  ],
  sendgrid: [
    {
      name: "devops@bitcot.com",
      rows: ["devops@bitcot.com"],
    },
  ],
  twilio: [
    {
      name: "devops@bitcot.com",
      rows: ["Bitcot-Internals", "Stanford EMBRACE Study", "Stanford EMBRACE Study New"],
    },
    {
      name: "dev@bitcot.com",
      rows: [
        "Apex sms integration",
        "TMS will call",
        "Partnerhere",
        "TaliMar SMS Project",
        "jr@getpoured.com's Account",
        "sammunitz@gmail.com's Account",
        "Stanford-Embrace",
        "Stanford EMBRACE Study New",
        "AV Hero",
        "AV Hero New",
        "Bitcot-Internal",
        "Focus App MFA",
        "IFAASD",
        "My first Twilio account",
      ],
    },
  ],
};
const storageKey = "client-billing-tracker-v1";
const apiBase = window.location.protocol === "file:" ? null : "/api";

let state = createDefaultState();

const els = {
  tabs: document.querySelectorAll(".tab"),
  views: {
    overview: document.querySelector("#overviewView"),
    services: document.querySelector("#servicesView"),
    comparison: document.querySelector("#comparisonView"),
    costAgent: document.querySelector("#costAgentView"),
    thirdParty: document.querySelector("#thirdPartyView"),
  },
  viewTitle: document.querySelector("#viewTitle"),
  brandSubtitle: document.querySelector("#brandSubtitle"),
  providerSelect: document.querySelector("#providerSelect"),
  projectPanel: document.querySelector("#projectPanel"),
  awsAccountFields: document.querySelector("#awsAccountFields"),
  azureAccountFields: document.querySelector("#azureAccountFields"),
  linkedAccountLabel: document.querySelector("#linkedAccountLabel"),
  roleArnLabel: document.querySelector("#roleArnLabel"),
  providerNote: document.querySelector("#providerNote"),
  thresholdPanel: document.querySelector("#thresholdPanel"),
  comparisonThresholdPanel: document.querySelector("#comparisonThresholdPanel"),
  clientSelect: document.querySelector("#clientSelect"),
  removeProjectBtn: document.querySelector("#removeProjectBtn"),
  awsAccountInput: document.querySelector("#awsAccountInput"),
  awsRoleArnInput: document.querySelector("#awsRoleArnInput"),
  azureScopeInput: document.querySelector("#azureScopeInput"),
  azureTenantIdInput: document.querySelector("#azureTenantIdInput"),
  azureClientIdInput: document.querySelector("#azureClientIdInput"),
  azureClientSecretInput: document.querySelector("#azureClientSecretInput"),
  gcpAccountFields: document.querySelector("#gcpAccountFields"),
  gcpBillingProjectIdInput: document.querySelector("#gcpBillingProjectIdInput"),
  gcpCostTableInput: document.querySelector("#gcpCostTableInput"),
  gcpProjectFilterInput: document.querySelector("#gcpProjectFilterInput"),
  gcpServiceAccountJsonInput: document.querySelector("#gcpServiceAccountJsonInput"),
  hetznerUploadBtn: document.querySelector("#hetznerUploadBtn"),
  hetznerCsvFileInput: document.querySelector("#hetznerCsvFileInput"),
  dailyBudgetInput: document.querySelector("#dailyBudgetInput"),
  monthlyBudgetInput: document.querySelector("#monthlyBudgetInput"),
  yearSelect: document.querySelector("#yearSelect"),
  thresholdInput: document.querySelector("#thresholdInput"),
  currentMonthSelect: document.querySelector("#currentMonthSelect"),
  costAgentMonthSelect: document.querySelector("#costAgentMonthSelect"),
  compareFromSelect: document.querySelector("#compareFromSelect"),
  compareToSelect: document.querySelector("#compareToSelect"),
  compareFromRangeText: document.querySelector("#compareFromRangeText"),
  compareToRangeText: document.querySelector("#compareToRangeText"),
  thirdPartyMonthSelect: document.querySelector("#thirdPartyMonthSelect"),
  vendorSelect: document.querySelector("#vendorSelect"),
  liveBillingStatus: document.querySelector("#liveBillingStatus"),
  thirdPartyPaymentSummary: document.querySelector("#thirdPartyPaymentSummary"),
  servicesTable: document.querySelector("#servicesTable"),
  comparisonTable: document.querySelector("#comparisonTable"),
  thirdPartyTable: document.querySelector("#thirdPartyTable"),
  addClientBtn: document.querySelector("#addClientBtn"),
  addProjectBtn: document.querySelector("#addProjectBtn"),
  importAwsBtn: document.querySelector("#importAwsBtn"),
  runAwsAuditBtn: document.querySelector("#runAwsAuditBtn"),
  autoReasonsBtn: document.querySelector("#autoReasonsBtn"),
  addVendorBtn: document.querySelector("#addVendorBtn"),
  addVendorAccountBtn: document.querySelector("#addVendorAccountBtn"),
  checkLiveBillingBtn: document.querySelector("#checkLiveBillingBtn"),
  downloadLiveBillingBtn: document.querySelector("#downloadLiveBillingBtn"),
  exportProjectField: document.querySelector("#exportProjectField"),
  exportProjectSelect: document.querySelector("#exportProjectSelect"),
  exportCsvBtn: document.querySelector("#exportCsvBtn"),
  insightStrip: document.querySelector("#insightStrip"),
  overviewBoard: document.querySelector("#overviewBoard"),
  servicesHeading: document.querySelector("#servicesHeading"),
  servicesHelpText: document.querySelector("#servicesHelpText"),
  comparisonHeading: document.querySelector("#comparisonHeading"),
  comparisonHelpText: document.querySelector("#comparisonHelpText"),
  costAgentHeading: document.querySelector("#costAgentHeading"),
  costAgentHelpText: document.querySelector("#costAgentHelpText"),
  costAgentBoard: document.querySelector("#costAgentBoard"),
  entryDialog: document.querySelector("#entryDialog"),
  dialogTitle: document.querySelector("#dialogTitle"),
  dialogNameInput: document.querySelector("#dialogNameInput"),
  dialogSaveBtn: document.querySelector("#dialogSaveBtn"),
};

let activeDialogMode = null;
let activeDialogContext = null;
const automaticMonthImportKeys = new Set();
let automaticMonthImportRunning = false;
const automaticComparisonImportKeys = new Set();
let automaticComparisonImportRunning = false;
const automaticCostAgentKeys = new Set();
let automaticCostAgentRunning = false;

function dateInputValue(date) {
  return date.toISOString().slice(0, 10);
}

function addDateDays(value, days) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return dateInputValue(date);
}

function defaultDateCompareRange() {
  const today = new Date();
  const currentStart = new Date(Date.UTC(today.getFullYear(), today.getMonth(), 1));
  const currentEnd = new Date(Date.UTC(today.getFullYear(), today.getMonth() + 1, 0));
  const previousStart = new Date(Date.UTC(today.getFullYear(), today.getMonth() - 1, 1));
  const previousEnd = new Date(Date.UTC(today.getFullYear(), today.getMonth(), 0));

  return {
    fromStart: dateInputValue(previousStart),
    fromEnd: dateInputValue(previousEnd),
    toStart: dateInputValue(currentStart),
    toEnd: dateInputValue(currentEnd),
  };
}

function createDefaultState() {
  const year = new Date().getFullYear();
  const dateCompare = defaultDateCompareRange();
  return {
    activeView: "overview",
    selectedClientId: "1st-org",
    selectedYear: year,
    currentMonth: new Date().getMonth(),
    compareFrom: Math.max(0, new Date().getMonth() - 1),
    compareTo: new Date().getMonth(),
    exportFrom: new Date().getMonth(),
    exportTo: new Date().getMonth(),
    exportProjectId: "all",
    selectedVendorId: "aws",
    selectedProvider: "all",
    selectedCostAgentProjectId: "",
    overviewClientFilter: "all",
    threshold: 2.5,
    dateCompare,
    awsDateComparison: null,
    liveBillingStatus: null,
    thirdPartyVendors: defaultVendors.map(createThirdPartyVendor),
    clients: [
      "1st Org",
      "2nd Org",
      "shuttle-reservation",
      "Poured",
      "Azure org",
      "GCP",
      "Bitcot Hetzner Cloud",
      "Stonehenge",
      "Inharmony",
      "Memorynet",
      "Pegdesk",
      "Source Capital",
      "Purposely",
      "Techcon",
      "Lightsearch",
      "Local Orbit",
      "webuyexotics-ai",
      "raphaels-wordpress",
      "Focus Investment",
      "Talimar",
      "standford-mind-and-body",
      "Julian-pie",
      "Roomate",
      "Adjoin",
      "Mdnect",
      "SPIRITHERO",
      "Pave",
    ].map((name) => ({
      id: slugify(name),
      name,
      cloudServices: createProviderServices(),
      services: [],
      vendors: [],
      years: {},
    })),
  };
}

async function loadState() {
  if (apiBase) {
    try {
      const response = await fetch(`${apiBase}/state`);
      if (response.ok) {
        const backendState = await response.json();
        if (backendState && Array.isArray(backendState.clients)) return backendState;
      }
    } catch (error) {
      console.warn("Backend unavailable, using browser storage.", error);
    }
  }

  const saved = localStorage.getItem(storageKey);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (error) {
      console.warn("Billing data reset because saved JSON is invalid.", error);
    }
  }

  return createDefaultState();
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
  if (!apiBase) return Promise.resolve({ ok: true, storage: "localStorage" });

  return fetch(`${apiBase}/state`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state),
  })
    .then(async (response) => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not save data to backend.");
      return result;
    })
    .catch((error) => {
      console.warn("Could not save data to backend.", error);
      return { ok: false, storage: "localStorage", error: error.message };
    });
}

function saveStorageLabel(saveResult) {
  if (saveResult.ok) return saveResult.storage;
  return `browser only. Backend save failed: ${saveResult.error}`;
}

function syncAwsProjectFields({ showErrors = false } = {}) {
  const client = currentClient();
  const linkedAccountId = els.awsAccountInput.value.trim();
  const roleArn = els.awsRoleArnInput.value.trim();
  const dailyBudget = numberValue(els.dailyBudgetInput.value);
  const monthlyBudget = numberValue(els.monthlyBudgetInput.value);
  const roleArnPattern = /^arn:aws[a-zA-Z-]*:iam::\d{12}:role\/[\w+=,.@/-]+$/;

  if (linkedAccountId && !/^\d{12}$/.test(linkedAccountId)) {
    if (showErrors) window.alert("AWS linked account ID must be a 12-digit account number.");
    els.awsAccountInput.value = client.awsLinkedAccountId || "";
    return false;
  }

  if (roleArn && !roleArnPattern.test(roleArn)) {
    if (showErrors) window.alert("Enter a valid IAM Role ARN, for example arn:aws:iam::123456789012:role/ClientBillingReadRole.");
    els.awsRoleArnInput.value = client.awsRoleArn || "";
    return false;
  }

  client.awsLinkedAccountId = linkedAccountId;
  client.awsRoleArn = roleArn;
  client.dailyBudget = dailyBudget;
  client.monthlyBudget = monthlyBudget;
  return true;
}

function syncAzureProjectFields({ showErrors = false } = {}) {
  const client = currentClient();
  const scope = els.azureScopeInput.value.trim();
  const tenantId = els.azureTenantIdInput.value.trim();
  const clientId = els.azureClientIdInput.value.trim();
  const clientSecret = els.azureClientSecretInput.value.trim();

  if (!scope && showErrors) {
    window.alert("Enter an Azure billing scope such as a subscription or billing account scope.");
    els.azureScopeInput.value = client.azureScope || "";
    return false;
  }

  client.azureScope = scope;
  client.azureTenantId = tenantId;
  client.azureClientId = clientId;
  client.azureClientSecret = clientSecret;
  return true;
}

function syncGcpProjectFields({ showErrors = false } = {}) {
  const client = currentClient();
  const billingProjectId = els.gcpBillingProjectIdInput.value.trim();
  const costTable = els.gcpCostTableInput.value.trim();
  const projectFilter = els.gcpProjectFilterInput.value.trim();
  const serviceAccountJson = els.gcpServiceAccountJsonInput.value.trim();

  if ((!billingProjectId || !costTable || !serviceAccountJson) && showErrors) {
    window.alert("Enter the GCP billing project ID, cost export table, and service account JSON before importing.");
    els.gcpBillingProjectIdInput.value = client.gcpBillingProjectId || "";
    els.gcpCostTableInput.value = client.gcpCostTable || "";
    els.gcpServiceAccountJsonInput.value = client.gcpServiceAccountJson || "";
    return false;
  }

  client.gcpBillingProjectId = billingProjectId;
  client.gcpCostTable = costTable;
  client.gcpProjectFilter = projectFilter;
  client.gcpServiceAccountJson = serviceAccountJson;
  return true;
}

function canImportAwsForProject({ automatic = false } = {}) {
  const client = currentClient();
  const hasLinkedAccountId = Boolean(client.awsLinkedAccountId);
  const hasRoleArn = Boolean(client.awsRoleArn);

  if (hasLinkedAccountId || hasRoleArn) return true;

  if (!automatic) {
    window.alert(
      "Add the AWS linked account ID or a client-specific AWS role ARN before importing. If this is blank while using a payer/main role, AWS Cost Explorer returns all visible linked accounts and mixes projects together."
    );
  }

  return false;
}

function providerIdForClient(client) {
  if (!client) return "aws";
  const providerId = projectProviderOverrides[client.id] || client.providerId || "aws";
  return cloudProviders.some((provider) => provider.id === providerId) ? providerId : "aws";
}

function providerClients() {
  if (state.selectedProvider === "all") return state.clients;
  return state.clients.filter((client) => providerIdForClient(client) === state.selectedProvider);
}

function selectedCostAgentProject() {
  const clients = providerClients();
  if (!clients.length) return null;
  const selectedId = state.exportProjectId === "all" ? state.selectedClientId : state.exportProjectId;
  return clients.find((client) => client.id === selectedId) || currentClient() || clients[0];
}

function costAgentProjectClients() {
  const selectedProject = selectedCostAgentProject();
  return selectedProject ? [selectedProject] : [];
}

function costAgentLiveProviderId() {
  const selectedProject = selectedCostAgentProject();
  if (state.selectedProvider === "all" && providerIdForClient(selectedProject) === "aws") return "aws";
  return state.selectedProvider;
}

function canRunAwsCostAgent() {
  const selectedProject = selectedCostAgentProject();
  return state.activeView === "costAgent" && providerIdForClient(selectedProject) === "aws";
}

function isCurrentClientAws() {
  return providerIdForClient(currentClient()) === "aws";
}

function currentClientImportProviderId() {
  const providerId = providerIdForClient(currentClient());
  return ["aws", "azure", "gcp"].includes(providerId) ? providerId : null;
}

function ensureSelectedProviderClient() {
  const clients = providerClients();
  if (!clients.length) return;
  if (!clients.some((client) => client.id === state.selectedClientId)) state.selectedClientId = clients[0].id;
}

function currentClient() {
  const clients = providerClients();
  return clients.find((client) => client.id === state.selectedClientId) || clients[0] || state.clients[0];
}

function currentProvider() {
  return providerOptions.find((provider) => provider.id === state.selectedProvider) || allProvidersOption;
}

function currentServices() {
  const client = currentClient();
  return servicesForClient(client);
}

function servicesForClient(client) {
  client.cloudServices ||= createProviderServices({ aws: client.services || [] });
  const providerId = state.selectedProvider === "all" ? providerIdForClient(client) : state.selectedProvider;
  client.cloudServices[providerId] ||= createServiceRows(defaultProviderServices[providerId] || []);
  return client.cloudServices[providerId];
}

function servicesForClientProvider(client, providerId) {
  client.cloudServices ||= createProviderServices({ aws: client.services || [] });
  client.cloudServices[providerId] ||= createServiceRows(defaultProviderServices[providerId] || []);
  return client.cloudServices[providerId];
}

function createServiceRows(names) {
  return names.map((name) => ({ name, years: {} }));
}

function createProviderServices(overrides = {}) {
  return Object.fromEntries(
    cloudProviders.map((provider) => [provider.id, overrides[provider.id] || createServiceRows(defaultProviderServices[provider.id] || [])])
  );
}

function createDefaultThirdPartyAccounts(vendorId) {
  return (defaultThirdPartyVendorAccounts[vendorId] || []).map((account) => ({
    id: `${vendorId}-${slugify(account.name)}`,
    name: account.name,
    items: account.rows.map((name) => ({ id: slugify(name), name, years: {} })),
  }));
}

function createThirdPartyVendor(name) {
  const id = slugify(name);
  return {
    id,
    name,
    years: {},
    accounts: createDefaultThirdPartyAccounts(id),
  };
}

function normalizeVendor(vendor) {
  vendor.id ||= slugify(vendor.name);
  vendor.years ||= {};
  vendor.accounts ||= [];
  if (!vendor.accounts.length) vendor.accounts = createDefaultThirdPartyAccounts(vendor.id);
  createDefaultThirdPartyAccounts(vendor.id).forEach((defaultAccount) => {
    if (!vendor.accounts.some((account) => account.id === defaultAccount.id || account.name === defaultAccount.name)) {
      vendor.accounts.push(defaultAccount);
    }
  });
  vendor.accounts.forEach((account) => {
    account.id ||= slugify(account.name);
    account.items ||= [];
    if (!account.items.length && account.years && Object.keys(account.years).length) {
      account.items.push({ id: `${account.id}-item`, name: account.name, years: account.years });
      account.years = {};
    }
    account.items.forEach((item) => {
      item.id ||= slugify(item.name);
      item.years ||= {};
    });
  });
  return vendor;
}

function normalizeState() {
  const validViews = ["overview", "services", "comparison", "costAgent", "thirdParty"];
  if (!validViews.includes(state.activeView)) state.activeView = "services";
  if (!providerOptions.some((provider) => provider.id === state.selectedProvider)) state.selectedProvider = "all";
  if (state.providerViewModeMigrated !== true) {
    state.activeView = "overview";
    state.selectedProvider = "all";
    state.providerViewModeMigrated = true;
  }
  if (state.finopsOverviewMigrated !== true) {
    state.activeView = "overview";
    state.selectedProvider = "all";
    state.finopsOverviewMigrated = true;
  }
  if (!["all", "over", "risk", "healthy"].includes(state.overviewClientFilter)) state.overviewClientFilter = "all";
  if (!Number.isInteger(state.currentMonth) || state.currentMonth < 0 || state.currentMonth > 11) state.currentMonth = new Date().getMonth();
  if (!Number.isInteger(state.compareFrom) || state.compareFrom < 0 || state.compareFrom > 11) state.compareFrom = Math.max(0, state.currentMonth - 1);
  if (!Number.isInteger(state.compareTo) || state.compareTo < 0 || state.compareTo > 11) state.compareTo = state.currentMonth;
  if (!Number.isInteger(state.exportFrom) || state.exportFrom < 0 || state.exportFrom > 11) state.exportFrom = state.currentMonth;
  if (!Number.isInteger(state.exportTo) || state.exportTo < 0 || state.exportTo > 11) state.exportTo = state.currentMonth;
  state.exportProjectId ||= "all";
  if (state.threshold === 5 && !state.thresholdUpdated) state.threshold = 2.5;
  if (!Number.isFinite(Number(state.threshold))) state.threshold = 2.5;
  state.dateCompare ||= defaultDateCompareRange();
  const defaultRange = defaultDateCompareRange();
  ["fromStart", "fromEnd", "toStart", "toEnd"].forEach((key) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(state.dateCompare[key] || "")) state.dateCompare[key] = defaultRange[key];
  });
  if (state.dateCompare.fromEnd < state.dateCompare.fromStart) state.dateCompare.fromEnd = state.dateCompare.fromStart;
  if (state.dateCompare.toEnd < state.dateCompare.toStart) state.dateCompare.toEnd = state.dateCompare.toStart;
  const expectedDateCompare = dateCompareRangeFromMonths();
  const dateCompareChanged = ["fromStart", "fromEnd", "toStart", "toEnd"].some((key) => state.dateCompare[key] !== expectedDateCompare[key]);
  if (dateCompareChanged) {
    state.dateCompare = expectedDateCompare;
    state.awsDateComparison = null;
  }
  state.awsDateComparison ||= null;
  state.awsResourceAudit ||= null;
  state.liveBillingStatus ||= null;
  state.expandedProjectIds ||= [];

  state.clients ||= [];
  if (!state.thirdPartyVendors) {
    const vendorMap = new Map(defaultVendors.map((name) => [slugify(name), { id: slugify(name), name, years: {}, accounts: [] }]));
    state.clients.forEach((client) => {
      (client.vendors || []).forEach((vendor) => {
        normalizeVendor(vendor);
        if (!vendorMap.has(vendor.id)) vendorMap.set(vendor.id, { id: vendor.id, name: vendor.name, years: {}, accounts: [] });
        const globalVendor = vendorMap.get(vendor.id);
        vendor.accounts.forEach((account) => {
          if (!globalVendor.accounts.some((existing) => existing.id === account.id)) {
            globalVendor.accounts.push(account);
          }
        });
      });
    });
    state.thirdPartyVendors = Array.from(vendorMap.values());
  }

  state.thirdPartyVendors = state.thirdPartyVendors.map(normalizeVendor);
  state.clients.forEach((client) => {
    client.providerId = projectProviderOverrides[client.id] || client.providerId || "aws";
    client.cloudServices ||= createProviderServices({ aws: client.services || [] });
    cloudProviders.forEach((provider) => {
      client.cloudServices[provider.id] ||= createServiceRows(defaultProviderServices[provider.id] || []);
      if (provider.id !== "aws" && client.cloudServices[provider.id].length === 0) {
        client.cloudServices[provider.id] = createServiceRows(defaultProviderServices[provider.id] || []);
      }
      client.cloudServices[provider.id].forEach((service) => (service.years ||= {}));
    });
    client.services = client.cloudServices.aws;
    client.vendors ||= [];
    client.years ||= {};
    client.awsLinkedAccountId ||= "";
    client.awsRoleArn ||= "";
    client.azureScope ||= "";
    client.azureTenantId ||= "";
    client.azureClientId ||= "";
    client.azureClientSecret ||= "";
    client.dailyBudget = numberValue(client.dailyBudget);
    client.monthlyBudget = numberValue(client.monthlyBudget);
    client.vendors.forEach(normalizeVendor);
  });

  if (!state.clients.length) state = createDefaultState();
  ensureSelectedProviderClient();
  if (!currentClient()) state.selectedClientId = state.clients[0].id;
  if (state.exportProjectId !== "all" && !providerClients().some((client) => client.id === state.exportProjectId)) state.exportProjectId = "all";
  state.selectedVendorId ||= state.thirdPartyVendors[0]?.id || "";
  if (state.thirdPartyVendors.length && !currentVendor()) state.selectedVendorId = state.thirdPartyVendors[0].id;
}

// Azure bills in INR; AWS/GCP/Hetzner stay in USD. Update this if the rate drifts a lot —
// it's only used to make cross-provider totals (Overview page) additive and meaningful.
const AZURE_INR_TO_USD_RATE = 1 / 100;

function providerUsesInr(providerId) {
  return providerId === "azure";
}

function toUsdEquivalent(amount, providerId) {
  return providerUsesInr(providerId) ? Number(amount) * AZURE_INR_TO_USD_RATE : Number(amount);
}

function moneyUsd(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);
}

function money(value, providerId) {
  const resolvedProvider = providerId || state.selectedProvider;
  if (providerUsesInr(resolvedProvider)) {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value) || 0);
  }
  return moneyUsd(value);
}

function numberValue(value) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function amountInputValue(value) {
  return numberValue(value).toFixed(2);
}

function daysInMonth(year, monthIndex) {
  return new Date(Number(year), monthIndex + 1, 0).getDate();
}

function comparisonMonthLabel(monthIndex) {
  return months[monthIndex];
}

function dateForMonthDay(year, monthIndex, day) {
  const date = new Date(Date.UTC(Number(year), monthIndex, Math.min(day, daysInMonth(year, monthIndex))));
  return dateInputValue(date);
}

function dateCompareRangeFromMonths() {
  return {
    fromStart: dateForMonthDay(state.selectedYear, state.compareFrom, 1),
    fromEnd: dateForMonthDay(state.selectedYear, state.compareFrom, daysInMonth(state.selectedYear, state.compareFrom)),
    toStart: dateForMonthDay(state.selectedYear, state.compareTo, 1),
    toEnd: dateForMonthDay(state.selectedYear, state.compareTo, daysInMonth(state.selectedYear, state.compareTo)),
  };
}

function syncDateCompareFromMonths() {
  state.dateCompare = dateCompareRangeFromMonths();
  state.awsDateComparison = null;
}

function readableDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function dateRangeLabel(start, end) {
  return `${readableDate(start)} to ${readableDate(end)}`;
}

function currentDateComparison() {
  const comparison = state.awsDateComparison;
  if (!comparison) return null;
  if (comparison.clientId !== currentClient().id || comparison.providerId !== state.selectedProvider) return null;
  return comparison;
}

function dateComparisonRows() {
  const comparison = currentDateComparison();
  if (!comparison) return [];

  const serviceNames = Array.from(new Set([...(comparison.fromServices || []), ...(comparison.toServices || [])].map((item) => item.service))).sort();
  const fromMap = new Map((comparison.fromServices || []).map((item) => [item.service, numberValue(item.amount)]));
  const toMap = new Map((comparison.toServices || []).map((item) => [item.service, numberValue(item.amount)]));

  return serviceNames
    .map((name) => {
      const from = fromMap.get(name) || 0;
      const to = toMap.get(name) || 0;
      return { name, from, to, difference: to - from };
    })
    .filter((item) => item.from > 0 || item.to > 0)
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference) || b.to - a.to || a.name.localeCompare(b.name));
}

function entryYearData(entry) {
  entry.years[state.selectedYear] ||= { months: Array(12).fill(0), notes: {}, active: {} };
  entry.years[state.selectedYear].months ||= Array(12).fill(0);
  entry.years[state.selectedYear].notes ||= {};
  entry.years[state.selectedYear].active ||= {};
  return entry.years[state.selectedYear];
}

function thirdPartyYearData(account) {
  account.years[state.selectedYear] ||= {
    months: Array.from({ length: 12 }, () => ({ amount: 0, status: "", period: "" })),
  };
  account.years[state.selectedYear].months ||= Array.from({ length: 12 }, () => ({ amount: 0, status: "", period: "" }));
  account.years[state.selectedYear].months = account.years[state.selectedYear].months.map((month) => ({
    amount: numberValue(month?.amount),
    status: month?.status || "",
    period: month?.period || "",
  }));
  return account.years[state.selectedYear];
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function readableText(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(readableText).filter(Boolean).join(" ");
  if (typeof value === "object") {
    if (value.summary) return readableText(value.summary);
    if (value.text) return readableText(value.text);
    if (value.message) return readableText(value.message);
    return Object.entries(value)
      .map(([key, item]) => `${key.replace(/([A-Z])/g, " $1")}: ${readableText(item)}`)
      .filter((item) => !item.endsWith(": "))
      .join(". ");
  }
  return String(value);
}

function monthDateRange(monthIndex) {
  const year = Number(state.selectedYear);
  const month = String(monthIndex + 1).padStart(2, "0");
  const shortYear = String(year).slice(-2);
  const lastDay = String(new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()).padStart(2, "0");
  return `01/${month}/${shortYear}-${lastDay}/${month}/${shortYear}`;
}

function periodOptions(monthIndex, selectedPeriod) {
  const defaultPeriod = monthDateRange(monthIndex);
  const values = ["", defaultPeriod];
  if (selectedPeriod && !values.includes(selectedPeriod)) values.push(selectedPeriod);

  return values
    .map((value) => {
      const selected = value === selectedPeriod ? "selected" : "";
      const label = value || "-";
      return `<option value="${escapeHtml(value)}" ${selected}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

function currentVendor() {
  return state.thirdPartyVendors.find((vendor) => vendor.id === state.selectedVendorId) || state.thirdPartyVendors[0];
}

function thirdPartyVendorTotal(vendor, monthIndex) {
  if (!vendor) return 0;
  return vendor.accounts.reduce(
    (sum, account) => sum + account.items.reduce((itemSum, item) => itemSum + thirdPartyYearData(item).months[monthIndex].amount, 0),
    0
  );
}

function thirdPartyPaymentSummary(vendor, monthIndex) {
  const summary = {
    total: 0,
    paid: 0,
    unpaid: 0,
    freeOrNoUsage: 0,
    notMarked: 0,
    amount: 0,
    unpaidAmount: 0,
    notMarkedAmount: 0,
  };
  if (!vendor) return summary;

  vendor.accounts.forEach((account) => {
    account.items.forEach((item) => {
      const monthData = thirdPartyYearData(item).months[monthIndex];
      const amount = numberValue(monthData.amount);
      const status = monthData.status || "";
      const hasBill = amount > 0 || status;
      if (!hasBill) return;

      summary.total += 1;
      summary.amount += amount;
      if (status === "Paid") {
        summary.paid += 1;
      } else if (status === "Unpaid") {
        summary.unpaid += 1;
        summary.unpaidAmount += amount;
      } else if (status === "Free Plan" || status === "No Usage") {
        summary.freeOrNoUsage += 1;
      } else {
        summary.notMarked += 1;
        summary.notMarkedAmount += amount;
      }
    });
  });

  return summary;
}

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `client-${Date.now()}`;
}

function renderSelects() {
  const clients = providerClients();
  els.providerSelect.innerHTML = providerOptions.map((provider) => `<option value="${provider.id}">${provider.name}</option>`).join("");
  els.providerSelect.value = currentProvider().id;
  els.clientSelect.innerHTML = clients
    .map((client) => `<option value="${client.id}">${client.name}</option>`)
    .join("");
  els.clientSelect.value = currentClient()?.id || "";
  const exportProjectOptions =
    state.activeView === "costAgent"
      ? clients.map((client) => `<option value="${client.id}">${client.name}</option>`)
      : [`<option value="all">All projects</option>`, ...clients.map((client) => `<option value="${client.id}">${client.name}</option>`)];
  const selectedExportProjectId =
    state.activeView === "costAgent" && state.exportProjectId === "all" ? currentClient()?.id || clients[0]?.id || "" : state.exportProjectId;
  els.exportProjectSelect.innerHTML = exportProjectOptions.join("");
  els.exportProjectSelect.value = selectedExportProjectId;
  els.awsAccountInput.value = currentClient()?.awsLinkedAccountId || "";
  els.awsRoleArnInput.value = currentClient()?.awsRoleArn || "";
  els.azureScopeInput.value = currentClient()?.azureScope || "";
  els.azureTenantIdInput.value = currentClient()?.azureTenantId || "";
  els.azureClientIdInput.value = currentClient()?.azureClientId || "";
  els.azureClientSecretInput.value = currentClient()?.azureClientSecret || "";
  els.gcpBillingProjectIdInput.value = currentClient()?.gcpBillingProjectId || "";
  els.gcpCostTableInput.value = currentClient()?.gcpCostTable || "";
  els.gcpProjectFilterInput.value = currentClient()?.gcpProjectFilter || "";
  els.gcpServiceAccountJsonInput.value = currentClient()?.gcpServiceAccountJson || "";
  els.dailyBudgetInput.value = currentClient()?.dailyBudget || "";
  els.monthlyBudgetInput.value = currentClient()?.monthlyBudget || "";
  const selectedProviderId = currentProvider().id;
  const selectedClientProviderId = providerIdForClient(currentClient());
  els.azureAccountFields.hidden = selectedProviderId !== "azure" && selectedClientProviderId !== "azure";
  els.gcpAccountFields.hidden = selectedProviderId !== "gcp" && selectedClientProviderId !== "gcp";
  els.hetznerUploadBtn.hidden = selectedProviderId !== "hetzner" || !["services", "comparison"].includes(state.activeView);
  els.importAwsBtn.textContent = selectedProviderId === "azure" ? "Import Azure costs" : selectedProviderId === "gcp" ? "Import GCP costs" : "Import costs";

  const baseYear = new Date().getFullYear();
  const years = Array.from(new Set([...Array.from({ length: 17 }, (_, index) => baseYear - 6 + index), state.selectedYear])).sort();
  els.yearSelect.innerHTML = years.map((year) => `<option value="${year}">${year}</option>`).join("");
  els.yearSelect.value = state.selectedYear;

  const monthOptions = months.map((month, index) => `<option value="${index}">${month}</option>`).join("");
  els.currentMonthSelect.innerHTML = monthOptions;
  els.costAgentMonthSelect.innerHTML = monthOptions;
  els.thirdPartyMonthSelect.innerHTML = monthOptions;
  els.compareFromSelect.innerHTML = monthOptions;
  els.compareToSelect.innerHTML = monthOptions;
  els.currentMonthSelect.value = state.currentMonth;
  els.costAgentMonthSelect.value = state.currentMonth;
  els.thirdPartyMonthSelect.value = state.currentMonth;
  els.compareFromSelect.value = state.compareFrom;
  els.compareToSelect.value = state.compareTo;
  els.compareFromRangeText.textContent = dateRangeLabel(state.dateCompare.fromStart, state.dateCompare.fromEnd);
  els.compareToRangeText.textContent = dateRangeLabel(state.dateCompare.toStart, state.dateCompare.toEnd);
  els.thresholdInput.value = state.threshold;

  els.vendorSelect.innerHTML = state.thirdPartyVendors
    .map((vendor) => `<option value="${vendor.id}">${vendor.name}</option>`)
    .join("");
  els.vendorSelect.value = currentVendor()?.id || "";
}

function serviceHasSelectedYearData(service) {
  const data = entryYearData(service);
  return data.months.some((amount) => numberValue(amount) > 0);
}

function visibleServiceEntries() {
  return currentServices()
    .map((service, serviceIndex) => ({ service, serviceIndex }))
    .filter(({ service }) => serviceHasSelectedYearData(service));
}

function serviceMonthAmount(service, monthIndex) {
  return numberValue(entryYearData(service).months[monthIndex]);
}

function projectMonthTotal(client, monthIndex) {
  return servicesForClient(client).reduce((sum, service) => sum + serviceMonthAmount(service, monthIndex), 0);
}

function serviceMonthAmountFromState(service, monthIndex) {
  const data = service.years?.[state.selectedYear];
  return numberValue(data?.months?.[monthIndex]);
}

function projectMonthTotalForProvider(client, providerId, monthIndex) {
  return servicesForClientProvider(client, providerId).reduce((sum, service) => sum + serviceMonthAmountFromState(service, monthIndex), 0);
}

function cloudProjectMonthTotal(client, monthIndex) {
  const providerId = providerIdForClient(client);
  return toUsdEquivalent(projectMonthTotalForProvider(client, providerId, monthIndex), providerId);
}

function projectHasComparisonData(client) {
  return projectMonthTotal(client, state.compareFrom) > 0 || projectMonthTotal(client, state.compareTo) > 0;
}

function selectComparisonProjectWithData() {
  if (currentClient() && projectHasComparisonData(currentClient())) return;

  const projectEntry = providerClients()
    .map((client) => ({ client, total: projectMonthTotal(client, state.compareTo) + projectMonthTotal(client, state.compareFrom) }))
    .filter(({ total }) => total > 0)
    .sort((a, b) => b.total - a.total || a.client.name.localeCompare(b.client.name))[0];

  if (projectEntry) state.selectedClientId = projectEntry.client.id;
}

function projectServiceEntries(client) {
  return servicesForClient(client)
    .map((service, serviceIndex) => ({ service, serviceIndex }))
    .filter(({ service }) => serviceHasSelectedYearData(service));
}

function previousMonthIndex(monthIndex) {
  return monthIndex === 0 ? 11 : monthIndex - 1;
}

function previousMonthYear(monthIndex) {
  return monthIndex === 0 ? Number(state.selectedYear) - 1 : Number(state.selectedYear);
}

function serviceMonthAmountForYear(service, year, monthIndex) {
  const data = service.years?.[year];
  return numberValue(data?.months?.[monthIndex]);
}

function projectMonthTotalForYear(client, year, monthIndex) {
  return servicesForClient(client).reduce((sum, service) => sum + serviceMonthAmountForYear(service, year, monthIndex), 0);
}

function serviceCostAdvice(serviceName) {
  const normalized = serviceName.toLowerCase();
  const defaultAdvice = {
    reason: "This service has usage or resources attached to the project for the selected month.",
    steps: [
      "Confirm the resource owner and whether the service is still needed.",
      "Check tags, usage trend, and recent deployments before changing anything.",
      "Remove unused resources or right-size the configuration after owner approval.",
    ],
    owner: "DevOps with project team",
  };
  const hints = [
    {
      match: ["codebuild"],
      reason: "Build minutes, repeated CI runs, large build machines, failed retries, or unused build projects can increase CodeBuild cost.",
      steps: [
        "Disable unused CodeBuild projects and old CI jobs.",
        "Reduce unnecessary branch or scheduled builds.",
        "Check failed/repeated builds and fix the pipeline loop.",
        "Use a smaller build compute type where possible.",
        "Clean old build artifacts and logs if they are no longer needed.",
      ],
      owner: "DevOps",
    },
    {
      match: ["codepipeline"],
      reason: "Extra pipelines, frequent release triggers, or repeated failed deployments can add cost and create more downstream build usage.",
      steps: [
        "Disable old or duplicate pipelines.",
        "Reduce automatic triggers that are not required.",
        "Fix failed stages that repeatedly rerun.",
        "Confirm each pipeline still maps to an active project environment.",
      ],
      owner: "DevOps",
    },
    {
      match: ["savings plans", "reserved instance", "reservation"],
      reason: "Commitment charges can look high when the commitment is larger than real compute usage or when covered workloads moved, stopped, or changed instance families.",
      steps: [
        "Compare Savings Plan coverage and utilization against the last 30 days of EC2, ECS, Lambda, and Fargate usage.",
        "Do not buy more commitment until utilization is consistently high.",
        "Move steady production workloads under the existing commitment before scaling new on-demand usage.",
        "If utilization is low, identify the project or environment that stopped using the commitment.",
      ],
      owner: "DevOps with finance",
    },
    {
      match: ["elastic compute cloud", "ec2", "cloud server", "virtual machine"],
      reason: "Running servers, oversized machines, unattached disks, snapshots, or non-production environments left on can increase compute cost.",
      steps: [
        "Stop unused dev/staging servers outside working hours.",
        "Right-size large instances after checking CPU and memory usage.",
        "Delete unattached volumes and old snapshots after backup approval.",
        "Use reserved instances, savings plans, or committed-use discounts for stable production workloads.",
      ],
      owner: "DevOps",
    },
    {
      match: ["cloudwatch", "cloud logging", "monitor"],
      reason: "High log ingestion, long retention, custom metrics, dashboards, or noisy alerts can make monitoring costs grow quietly.",
      steps: [
        "Reduce log retention for non-production log groups.",
        "Find noisy logs and lower unnecessary debug/info volume.",
        "Remove unused dashboards, alarms, and custom metrics.",
        "Archive old logs to cheaper storage if compliance requires keeping them.",
      ],
      owner: "DevOps with developers",
    },
    {
      match: ["cloudfront", "cdn"],
      reason: "CloudFront cost is usually driven by public data transfer, request volume, cache misses, invalidations, or traffic from a high-use distribution.",
      steps: [
        "Check the distribution with the highest requests and data transfer.",
        "Increase cache TTLs for static assets where safe.",
        "Compress large assets and remove unused public downloads.",
        "Review origin fetches and cache miss rate before changing architecture.",
      ],
      owner: "DevOps with backend team",
    },
    {
      match: ["elasticache", "cache"],
      reason: "ElastiCache cost usually comes from running cache nodes, larger node classes, replication groups, backups, or data transfer.",
      steps: [
        "Open ElastiCache and confirm which replication groups or clusters belong to this project.",
        "Check CPU, memory, connections, and evictions before resizing.",
        "Delete unused cache clusters after app owner approval.",
        "Right-size node class or replica count where production traffic allows.",
      ],
      owner: "DevOps with backend owner",
    },
    {
      match: ["lightsail"],
      reason: "Lightsail cost usually comes from always-on instances, static IPs, snapshots, disks, managed databases, or load balancers.",
      steps: [
        "Open Lightsail and list active instances, disks, snapshots, and static IPs for this project.",
        "Stop or delete unused development instances after owner approval.",
        "Remove old snapshots and unattached disks when backups are no longer needed.",
        "Move steady production workloads to the right-sized plan if current bundle is oversized.",
      ],
      owner: "DevOps",
    },
    {
      match: ["workspaces"],
      reason: "WorkSpaces cost is driven by active virtual desktops, running mode, user count, storage, and unused assigned workspaces.",
      steps: [
        "Review active WorkSpaces users and last connection time.",
        "Remove or suspend unused desktops after owner confirmation.",
        "Use AutoStop mode for users who do not need always-on desktops.",
        "Right-size bundles where CPU, memory, or storage is over-provisioned.",
      ],
      owner: "IT / DevOps",
    },
    {
      match: ["support"],
      reason: "AWS Support is a plan charge based on support tier and monthly AWS usage, not a running resource.",
      steps: [
        "Confirm the support plan is still required for this account.",
        "Reduce underlying AWS usage first because support fees follow monthly spend.",
        "Review whether consolidated billing or a different support tier is appropriate.",
      ],
      owner: "Finance / Account owner",
    },
    {
      match: ["lambda", "serverless", "cloud functions"],
      reason: "Serverless cost can rise from high invocation volume, long duration, memory over-allocation, retries, or chatty scheduled jobs.",
      steps: [
        "Check the functions with the highest duration and invocation count.",
        "Reduce memory where the function is oversized, or increase it only when duration drops enough to save cost.",
        "Stop retry loops and noisy scheduled jobs.",
        "Move repeated heavy work to batch jobs or queues where cheaper.",
      ],
      owner: "DevOps with developers",
    },
    {
      match: ["end user messaging", "sms", "pinpoint", "ses", "simple email"],
      reason: "Messaging costs rise when SMS/email volume increases, campaigns retry, OTP traffic grows, or high-cost destinations are used.",
      steps: [
        "Check message volume by country, campaign, and sender.",
        "Stop failed retry loops and duplicate notifications.",
        "Move low-value notifications to email or in-app alerts where possible.",
        "Add rate limits for OTP and transactional messages.",
      ],
      owner: "DevOps with product team",
    },
    {
      match: ["container registry", "ecr", "artifact registry"],
      reason: "Container registry cost grows from old images, large layers, vulnerability scans, and cross-region pulls.",
      steps: [
        "Add lifecycle rules to delete old untagged images.",
        "Reduce image size by removing unused dependencies and build files.",
        "Keep only the release tags required for rollback.",
        "Avoid repeated cross-region image pulls for busy environments.",
      ],
      owner: "DevOps with developers",
    },
    {
      match: ["storage", "simple storage service", "s3", "snapshot", "bucket", "volume"],
      reason: "Stored data, backups, snapshots, old artifacts, and request volume can keep storage cost growing month after month.",
      steps: [
        "Add lifecycle rules for old logs, backups, and artifacts.",
        "Move rarely used data to a cheaper storage class.",
        "Delete duplicate or expired snapshots after backup approval.",
        "Review buckets/volumes with no recent access.",
      ],
      owner: "DevOps with data owner",
    },
    {
      match: ["virtual private cloud", "vpc", "nat gateway", "elastic ip", "public ipv4"],
      reason: "Network cost often comes from always-on NAT gateways, unassociated Elastic IPs, public IPv4 charges, or traffic crossing AZs/regions.",
      steps: [
        "Delete unused NAT gateways and release unassociated Elastic IPs.",
        "Reduce cross-AZ or cross-region traffic where the architecture allows.",
        "Use VPC endpoints for heavy AWS service traffic when cheaper.",
        "Check whether dev/staging workloads can share simpler networking.",
      ],
      owner: "DevOps with backend team",
    },
    {
      match: ["data transfer", "bandwidth", "traffic", "network"],
      reason: "Internet egress, NAT traffic, cross-region calls, and services talking across zones can increase network cost.",
      steps: [
        "Check which service is sending the most outbound traffic.",
        "Move chatty services closer together when architecture allows.",
        "Reduce unnecessary cross-region transfers.",
        "Use CDN/cache for repeated public downloads.",
      ],
      owner: "DevOps with backend team",
    },
    {
      match: ["load balanc"],
      reason: "Unused or low-traffic load balancers still charge for running hours and processed traffic.",
      steps: [
        "Delete load balancers that do not serve active traffic.",
        "Consolidate low-traffic dev/staging services behind shared ingress where safe.",
        "Check target groups for empty or unhealthy targets.",
      ],
      owner: "DevOps",
    },
    {
      match: ["database", "cloud sql", "azure sql", "rds"],
      reason: "Database instance size, storage growth, backups, replicas, and I/O can increase cost even when app traffic is stable.",
      steps: [
        "Right-size the database tier after checking CPU, memory, and connections.",
        "Remove idle replicas after confirming failover needs.",
        "Trim backup retention where policy allows.",
        "Review storage growth and unused indexes/tables with the development team.",
      ],
      owner: "DevOps with database owner",
    },
    {
      match: ["kubernetes", "container service", "aks", "gke", "ecs"],
      reason: "Idle nodes, oversized pods, missing autoscaling, and high resource requests can keep container cost higher than actual usage.",
      steps: [
        "Scale down idle node pools or services.",
        "Set realistic CPU and memory requests/limits.",
        "Enable autoscaling for workloads with variable traffic.",
        "Remove unused namespaces, services, and old environments.",
      ],
      owner: "DevOps with developers",
    },
  ];

  return hints.find((item) => item.match.some((keyword) => normalized.includes(keyword))) || defaultAdvice;
}

function costPriority(amount, monthTotal) {
  if (amount >= 100 || (monthTotal > 0 && amount / monthTotal >= 0.35)) return "High";
  if (amount >= 20 || (monthTotal > 0 && amount / monthTotal >= 0.15)) return "Medium";
  return "Low";
}

function buildFinding({ type, title, detail, reason, steps, owner, impact, tone, priority, evidence }) {
  return {
    type,
    title,
    detail,
    reason,
    steps: Array.isArray(steps) ? steps : [steps].filter(Boolean),
    owner,
    impact,
    tone,
    priority,
    evidence: evidence || "Billing data matched to service-level cost. Live resource utilization is not checked yet.",
  };
}

function liveAuditProjectResults() {
  const audit = state.awsResourceAudit;
  const liveProviderId = costAgentLiveProviderId();
  if (!audit || audit.providerId !== liveProviderId || liveProviderId !== "aws") return [];
  if (audit.reviewYear !== state.selectedYear || audit.reviewMonth !== state.currentMonth) return [];
  return audit.projects || [];
}

function liveAuditFindings(monthTotal) {
  return liveAuditProjectResults().flatMap((project) =>
    (project.findings || []).map((finding) =>
      buildFinding({
        type: "Live AWS audit",
        title: `${finding.service}: ${finding.problem}`,
        detail: `${project.projectName}: ${finding.resource}`,
        reason: finding.evidence || "AWS read-only resource APIs found this live resource state.",
        steps: [finding.recommendation],
        owner: finding.owner || "DevOps",
        impact: finding.service === "EBS" ? "Storage cost" : "Resource cost",
        tone: finding.priority === "High" ? "needs-attention" : "",
        priority: finding.priority || costPriority(0, monthTotal),
        evidence: `Live AWS audit in ${project.region || "configured region"}: ${finding.evidence || "resource was detected"}`,
      })
    )
  );
}

function serviceAuditKey(serviceName) {
  const normalized = String(serviceName || "").toLowerCase();
  if (normalized.includes("codebuild")) return "codebuild";
  if (normalized.includes("codepipeline")) return "codebuild";
  if (normalized.includes("elastic container") || normalized.includes("container service") || normalized.includes("ecs")) return "ecs";
  if (normalized.includes("cloudwatch") || normalized.includes("cloud logging") || normalized.includes("logs")) return "cloudwatch";
  if (normalized.includes("load balanc")) return "loadbalancer";
  if (normalized.includes("relational database") || normalized.includes("rds") || normalized.includes("cloud sql") || normalized.includes("database")) return "rds";
  if (normalized.includes("elastic block") || normalized.includes("ebs") || normalized.includes("snapshot") || normalized.includes("volume")) return "ebs";
  if (normalized.includes("elastic compute") || normalized.includes("ec2") || normalized.includes("ec2 - other") || normalized.includes("cloud server")) return "ec2";
  if (
    normalized.includes("virtual private cloud") ||
    normalized.includes("vpc") ||
    normalized.includes("nat gateway") ||
    normalized.includes("elastic ip") ||
    normalized.includes("public ipv4") ||
    normalized.includes("data transfer")
  ) {
    return "network";
  }
  return slugify(serviceName);
}

function auditProjectForClient(client) {
  return liveAuditProjectResults().find((project) => project.projectId === client.id);
}

function auditSummaryMap(project) {
  const summaries = new Map((project?.serviceSummaries || []).map((summary) => [summary.serviceKey, summary]));
  (project?.aiAnalysis?.findings || []).forEach((finding) => {
    const key = finding.serviceKey || serviceAuditKey(finding.service);
    const liveSummary = summaries.get(key);
    const hasLiveEvidence = liveSummary && liveSummary.liveResources && liveSummary.liveResources !== "Not verified";
    summaries.set(key, {
      ...(liveSummary || {}),
      serviceKey: key,
      service: finding.service || liveSummary?.service || key,
      liveResources: hasLiveEvidence ? liveSummary.liveResources : finding.resourceStatus || "Not verified",
      status: hasLiveEvidence ? liveSummary.status : "Needs live verification",
      evidence: finding.evidence || liveSummary?.evidence || "No live evidence returned.",
      reason: finding.exactReason || liveSummary?.reason,
      recommendation: finding.recommendation || liveSummary?.recommendation,
      owner: liveSummary?.owner || "DevOps with service owner",
      priority: liveSummary?.priority || (finding.confidence === "high" ? "High" : "Medium"),
      aiConfidence: finding.confidence || "low",
    });
  });
  return summaries;
}

function projectInventorySummary(project) {
  const counts = project?.counts || {};
  return [
    {
      label: "Virtual servers",
      value: `${numberValue(counts.runningInstances)} running, ${numberValue(counts.stoppedInstances)} stopped`,
      detail: "Stopped servers can still create storage charges.",
      tone: numberValue(counts.runningInstances) || numberValue(counts.stoppedInstances) ? "needs-attention" : "is-clear",
    },
    {
      label: "Possible cleanup",
      value: `${numberValue(counts.unattachedVolumes)} unused disk${numberValue(counts.unattachedVolumes) === 1 ? "" : "s"}, ${numberValue(counts.unassociatedElasticIps)} unused IP${numberValue(counts.unassociatedElasticIps) === 1 ? "" : "s"}`,
      detail: "Remove only after owner and backup confirmation.",
      tone: numberValue(counts.unattachedVolumes) || numberValue(counts.unassociatedElasticIps) ? "needs-attention" : "is-clear",
    },
    {
      label: "Running services",
      value: `${numberValue(counts.ecsServices)} app service${numberValue(counts.ecsServices) === 1 ? "" : "s"}, ${numberValue(counts.rdsInstances)} database${numberValue(counts.rdsInstances) === 1 ? "" : "s"}`,
      detail: `${numberValue(counts.loadBalancers)} load balancer${numberValue(counts.loadBalancers) === 1 ? "" : "s"}, ${numberValue(counts.natGateways)} network gateway${numberValue(counts.natGateways) === 1 ? "" : "s"}`,
      tone: numberValue(counts.ecsServices) || numberValue(counts.rdsInstances) || numberValue(counts.loadBalancers) || numberValue(counts.natGateways) ? "needs-attention" : "is-clear",
    },
    {
      label: "Logs and builds",
      value: `${numberValue(counts.logGroups)} log group${numberValue(counts.logGroups) === 1 ? "" : "s"}, ${numberValue(counts.codeBuildProjects)} build project${numberValue(counts.codeBuildProjects) === 1 ? "" : "s"}`,
      detail: "Review retention, noisy logs, and unused build jobs.",
      tone: numberValue(counts.logGroups) || numberValue(counts.codeBuildProjects) ? "needs-attention" : "is-clear",
    },
  ];
}

function projectLiveVerifiedText(project) {
  if (!project) return "Live audit not run";
  const counts = project.counts || {};
  return `${numberValue(counts.runningInstances)} running server${numberValue(counts.runningInstances) === 1 ? "" : "s"}, ${numberValue(counts.stoppedInstances)} stopped server${numberValue(counts.stoppedInstances) === 1 ? "" : "s"}, ${numberValue(counts.unattachedVolumes)} unused disk${numberValue(counts.unattachedVolumes) === 1 ? "" : "s"}`;
}

function projectPlainEnglishSummary(project, actionCount) {
  if (!project) return "This project has not been checked against live AWS resources for the selected month.";
  if (actionCount) return `${actionCount} cost-saving action${actionCount === 1 ? "" : "s"} need review before any resource is changed.`;
  return "The live AWS check finished and did not return a separate cleanup action for this project.";
}

function safetyCheckForFinding(finding) {
  const text = `${finding.recommendation || ""} ${finding.evidence || ""}`.toLowerCase();
  if (text.includes("backup")) return "Confirm owner approval and backup status before deleting anything.";
  if (text.includes("stop") || text.includes("schedule")) return "Confirm the workload is not production-critical before stopping or scheduling it.";
  if (text.includes("retention") || text.includes("log")) return "Confirm the required log retention period with engineering or compliance.";
  return "Confirm the owner, business use, and rollback plan before making the change.";
}

function projectReductionPlan(project) {
  const priorityOrder = { High: 0, Medium: 1, Low: 2 };
  return (project?.findings || [])
    .slice()
    .sort((a, b) => (priorityOrder[a.priority] ?? 9) - (priorityOrder[b.priority] ?? 9) || String(a.service || "").localeCompare(String(b.service || "")))
    .slice(0, 10)
    .map((finding) => ({
      service: finding.service || "AWS",
      resource: finding.resource || "Resource",
      problem: finding.problem || "Cost review needed",
      action: finding.recommendation || "Confirm owner, then reduce or remove the unused resource.",
      evidence: finding.evidence || "Live AWS audit returned this resource condition.",
      safetyCheck: safetyCheckForFinding(finding),
      priority: finding.priority || "Medium",
      owner: finding.owner || "DevOps",
    }));
}

function realTimeCostRows() {
  const clients = state.selectedProvider === "all" ? providerClients().filter((client) => providerIdForClient(client) === "aws") : providerClients();
  if (state.selectedProvider !== "aws" && state.selectedProvider !== "all") return [];

  const monthTotal = clients.reduce((sum, client) => sum + projectMonthTotal(client, state.currentMonth), 0);

  return clients.flatMap((client) => {
    const projectAudit = auditProjectForClient(client);
    const summaries = auditSummaryMap(projectAudit);
    const matchedSummaryKeys = new Set();
    const projectTotal = projectMonthTotal(client, state.currentMonth);
    const costRows = servicesForClient(client)
      .map((service) => {
        const cost = serviceMonthAmount(service, state.currentMonth);
        const key = serviceAuditKey(service.name);
        const summary = summaries.get(key);
        if (summary) matchedSummaryKeys.add(key);
        const insight = serviceBillingInsight({ service, cost, client, monthTotal, projectTotal, projectAudit, summary });
        return {
          projectId: client.id,
          project: client.name,
          service: service.name,
          cost,
          previousCost: serviceMonthAmountForYear(service, previousMonthYear(state.currentMonth), previousMonthIndex(state.currentMonth)),
          delta: cost - serviceMonthAmountForYear(service, previousMonthYear(state.currentMonth), previousMonthIndex(state.currentMonth)),
          liveResources: insight.liveResources,
          status: insight.status,
          evidence: insight.evidence,
          reason: insight.reason,
          action: insight.action,
          owner: insight.owner,
          priority: insight.priority,
          source: insight.source,
          confidence: insight.confidence,
          trend: insight.trend,
          shareText: insight.shareText,
        };
      })
      .filter((row) => row.cost > 0 || row.source === "Cost + live resources");

    const liveOnlyRows = Array.from(summaries.values())
      .filter((summary) => !matchedSummaryKeys.has(summary.serviceKey))
      .filter((summary) => summary.priority !== "Low" || summary.serviceKey === "ebs")
      .map((summary) => ({
        projectId: client.id,
        project: client.name,
        service: summary.service,
        cost: 0,
        previousCost: 0,
        delta: 0,
        liveResources: summary.liveResources,
        status: summary.status,
        evidence: summary.evidence,
        reason: summary.reason || "Live AWS audit found a resource condition that can keep cost higher than needed.",
        action: summary.recommendation,
        owner: summary.owner,
        priority: summary.priority,
        source: "Live resources only",
        confidence: "Live resource evidence; no matching billed service row in this month.",
      }));

    return [...costRows, ...liveOnlyRows];
  });
}

function priorityScore(priority) {
  return { High: 3, Medium: 2, Low: 1 }[priority] || 0;
}

function liveServiceReason(summary, advice) {
  if (summary?.reason) return summary.reason;
  if (!summary) return "";
  const resourceText = summary.liveResources && summary.liveResources !== "Not verified" ? `AWS live check found ${summary.liveResources}. ` : "";
  return `${resourceText}${advice.reason}`;
}

function liveServiceAction(summary, advice) {
  if (summary?.recommendation) return summary.recommendation;
  return advice.steps[0];
}

function billingOnlyAction(serviceName, advice) {
  return `Verify in the AWS console first: ${advice.steps[0]}`;
}

function billingOnlyReason(serviceName, cost, client, shareText, trendText) {
  return `Billing shows ${money(cost)} for ${serviceName} in ${client.name}; this is ${shareText} and ${trendText}. The live audit did not verify exact resources for this service.`;
}

function serviceBillingInsight({ service, cost, client, monthTotal, projectTotal, projectAudit, summary }) {
  const advice = serviceCostAdvice(service.name);
  const previousMonth = previousMonthIndex(state.currentMonth);
  const previousYear = previousMonthYear(state.currentMonth);
  const previous = serviceMonthAmountForYear(service, previousYear, previousMonth);
  const delta = cost - previous;
  const providerShare = monthTotal ? cost / monthTotal : 0;
  const projectShare = projectTotal ? cost / projectTotal : 0;
  const priorityBasis = Math.max(cost, delta, monthTotal * providerShare, projectTotal * projectShare);
  const priority = summary?.priority || costPriority(priorityBasis, monthTotal);
  const hasProjectRole = Boolean(client.awsRoleArn);
  const status = summary?.status || (projectAudit ? "Billing only - verify in AWS" : "Live audit not run");
  const source = summary ? "Cost + live resources" : projectAudit ? "Billing only" : "Billing only";
  const confidence = summary
    ? "Verified live: Cost Explorer billing plus AWS resource APIs matched this service."
    : projectAudit
      ? "Billing only: Cost Explorer found spend, but the live audit did not verify exact resources for this service. Treat this as a review item, not a confirmed saving."
      : hasProjectRole
        ? "Billing only: billing data found; live AWS audit has not run yet."
        : "Billing only: add this project's AWS role ARN to verify running resources.";
  const liveResources = summary?.liveResources || (projectAudit ? "Billing found, resource not verified" : hasProjectRole ? "Live audit not run yet" : "Project role ARN missing");
  const trendText = delta > 0 ? `up ${money(delta)} from last month` : delta < 0 ? `down ${money(Math.abs(delta))} from last month` : "flat vs last month";
  const shareText = `${Math.round(projectShare * 100)}% of project cost and ${Math.round(providerShare * 100)}% of provider cost`;
  const evidence = summary?.evidence || `${client.name} has ${money(cost)} in ${service.name} for ${months[state.currentMonth]} ${state.selectedYear}; ${shareText}; ${trendText}.`;

  return {
    reason:
      liveServiceReason(summary, advice) ||
      billingOnlyReason(service.name, cost, client, shareText, trendText),
    action: summary ? liveServiceAction(summary, advice) : billingOnlyAction(service.name, advice),
    owner: summary?.owner || advice.owner,
    priority,
    status,
    source,
    confidence: summary?.aiConfidence ? `${summary.aiConfidence} AI confidence from supplied AWS evidence` : confidence,
    liveResources,
    evidence,
    trend: trendText,
    shareText,
  };
}

function topCostActionRows(rows) {
  return rows
    .filter((row) => row.cost > 0 || row.source !== "Billing only")
    .sort((a, b) => priorityScore(b.priority) - priorityScore(a.priority) || numberValue(b.cost) - numberValue(a.cost))
    .slice(0, 8);
}

function costAgentProjectSummaries(rows) {
  const rowsByProject = new Map();
  rows.forEach((row) => {
    if (!rowsByProject.has(row.projectId)) rowsByProject.set(row.projectId, []);
    rowsByProject.get(row.projectId).push(row);
  });

  return costAgentProjectClients()
    .map((client) => {
      const projectRows = rowsByProject.get(client.id) || [];
      const currentTotal = projectMonthTotal(client, state.currentMonth);
      const billedServices = projectRows
        .filter((row) => row.cost > 0.005)
        .sort((a, b) => b.cost - a.cost);
      const liveFindings = projectRows
        .filter((row) => row.source === "Live resources only" && row.priority !== "Low")
        .sort((a, b) => priorityScore(b.priority) - priorityScore(a.priority));

      return {
        id: client.id,
        name: client.name,
        currentTotal,
        hasRole: Boolean(client.awsRoleArn),
        billedServiceCount: billedServices.length,
        costDrivers: billedServices.slice(0, 8),
        otherCostDrivers: billedServices.slice(8),
        liveFindings,
      };
    })
    .sort((a, b) => b.currentTotal - a.currentTotal || a.name.localeCompare(b.name));
}

function costAgentFindings() {
  const clients = costAgentProjectClients();
  const monthIndex = state.currentMonth;
  const previousMonth = previousMonthIndex(monthIndex);
  const previousYear = previousMonthYear(monthIndex);
  const currentLabel = `${months[monthIndex]} ${state.selectedYear}`;
  const previousLabel = `${months[previousMonth]} ${previousYear}`;
  const findings = [];

  const projectRows = clients
    .map((client) => {
      const currentTotal = projectMonthTotal(client, monthIndex);
      const previousTotal = projectMonthTotalForYear(client, previousYear, previousMonth);
      const delta = currentTotal - previousTotal;
      const services = servicesForClient(client)
        .map((service) => {
          const current = serviceMonthAmount(service, monthIndex);
          const previous = serviceMonthAmountForYear(service, previousYear, previousMonth);
          return { service, current, previous, delta: current - previous };
        })
        .filter((row) => row.current > 0 || row.previous > 0)
        .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || b.current - a.current);

      return { client, currentTotal, previousTotal, delta, services };
    })
    .sort((a, b) => b.currentTotal - a.currentTotal || a.client.name.localeCompare(b.client.name));

  const monthTotal = projectRows.reduce((sum, row) => sum + row.currentTotal, 0);
  const previousTotal = projectRows.reduce((sum, row) => sum + row.previousTotal, 0);
  const totalDelta = monthTotal - previousTotal;
  const activeProjects = projectRows.filter((row) => row.currentTotal > 0).length;
  const monthlyBudgetTotal = clients.reduce((sum, client) => sum + numberValue(client.monthlyBudget), 0);
  const dailyBudgetTotal = clients.reduce((sum, client) => sum + numberValue(client.dailyBudget), 0);

  if (!monthTotal) {
    findings.push(buildFinding({
      type: "Setup",
      title: "No cost data for this review month",
      detail: `There are no ${currentProvider().name} costs saved for ${currentLabel}. Import or enter costs first so the agent can find savings.`,
      reason: "The agent needs monthly service-level cost data before it can find real savings opportunities.",
      steps: [state.selectedProvider === "aws" ? "Use Import AWS costs for projects with linked account IDs or role ARNs." : "Enter monthly service costs for the projects you want to review."],
      owner: "Billing admin",
      impact: "$0.00",
      tone: "needs-attention",
      priority: "High",
      evidence: "No billing data is available for this month.",
    }));
    return { monthTotal, previousTotal, totalDelta, activeProjects, monthlyBudgetTotal, dailyBudgetTotal, findings };
  }

  if (totalDelta > Math.max(10, previousTotal * 0.15)) {
    findings.push(buildFinding({
      type: "Spend spike",
      title: `${currentProvider().name} spend increased ${money(totalDelta)}`,
      detail: `${currentLabel} is ${money(monthTotal)} compared with ${money(previousTotal)} in ${previousLabel}.`,
      reason: "Overall provider spend increased compared with the previous month, so at least one project or service needs review.",
      steps: [
        "Open the highest priority project cards below.",
        "Review the main service driver shown in each card.",
        "Assign the owner and apply the listed cost reduction steps.",
      ],
      owner: "DevOps lead",
      impact: money(totalDelta),
      tone: "needs-attention",
      priority: costPriority(totalDelta, monthTotal),
      evidence: `Cost Explorer/service billing total changed from ${money(previousTotal)} to ${money(monthTotal)}.`,
    }));
  }

  projectRows
    .filter((row) => row.delta > Math.max(5, row.previousTotal * 0.2))
    .slice(0, 4)
    .forEach((row) => {
      const driver = row.services.find((service) => service.delta > 0) || row.services[0];
      const advice = driver ? serviceCostAdvice(driver.service.name) : serviceCostAdvice("");
      findings.push(buildFinding({
        type: "Project review",
        title: `${row.client.name} increased by ${money(row.delta)}`,
        detail: `${currentLabel}: ${money(row.currentTotal)}. ${previousLabel}: ${money(row.previousTotal)}.${driver ? ` Main driver: ${driver.service.name} (${money(driver.delta)}).` : ""}`,
        reason: advice.reason,
        steps: advice.steps,
        owner: advice.owner,
        impact: money(row.delta),
        tone: "needs-attention",
        priority: costPriority(row.delta, monthTotal),
        evidence: driver
          ? `Billing data shows ${driver.service.name} is the largest increasing service for this project.`
          : "Billing data shows this project increased, but no single service driver was found.",
      }));
    });

  projectRows
    .flatMap((row) =>
      row.services.map((service) => ({
        project: row.client,
        service: service.service,
        amount: service.current,
        delta: service.delta,
        share: monthTotal ? service.current / monthTotal : 0,
      }))
    )
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5)
    .forEach((row) => {
      if (row.share < 0.08 && row.delta <= 5) return;
      const advice = serviceCostAdvice(row.service.name);
      findings.push(buildFinding({
        type: "Top service",
        title: `${row.service.name} is ${money(row.amount)} on ${row.project.name}`,
        detail: `${Math.round(row.share * 100)}% of ${currentLabel} ${currentProvider().name} spend. Month-over-month change: ${money(row.delta)}.`,
        reason: advice.reason,
        steps: advice.steps,
        owner: advice.owner,
        impact: money(Math.max(row.delta, row.amount * 0.15)),
        tone: row.delta > 0 ? "needs-attention" : "",
        priority: costPriority(Math.max(row.delta, row.amount * 0.15), monthTotal),
        evidence: `Billing data shows this service is ${Math.round(row.share * 100)}% of the selected month spend.`,
      }));
    });

  projectRows
    .filter((row) => row.currentTotal > 0 && !numberValue(row.client.monthlyBudget))
    .slice(0, 4)
    .forEach((row) => {
      findings.push(buildFinding({
        type: "Control gap",
        title: `${row.client.name} has no monthly budget`,
        detail: `${currentLabel} spend is ${money(row.currentTotal)} with no monthly alert budget configured.`,
        reason: "Without a monthly budget, the team will not get an early warning when this project starts overspending.",
        steps: [
          `Set a monthly budget slightly above expected spend, for example ${money(Math.ceil(row.currentTotal * 1.25))}.`,
          "Add Slack or email alert recipients.",
          "Review the alert when spend crosses the budget instead of waiting for month-end billing.",
        ],
        owner: "DevOps or billing admin",
        impact: money(row.currentTotal),
        tone: "needs-attention",
        priority: "Medium",
        evidence: "Project has monthly spend, but no monthly alert budget is saved in the billing console.",
      }));
    });

  projectRows
    .filter((row) => row.currentTotal === 0 && row.previousTotal > 0)
    .slice(0, 3)
    .forEach((row) => {
      findings.push(buildFinding({
        type: "Inactive check",
        title: `${row.client.name} dropped to zero cost`,
        detail: `${previousLabel} had ${money(row.previousTotal)} but ${currentLabel} is $0.00.`,
        reason: "A project with zero cloud cost may be intentionally stopped, or it may still have old settings/subscriptions that should be cleaned up.",
        steps: [
          "Confirm with the project owner whether this project is inactive.",
          "Remove stale import settings and budgets if the project is closed.",
          "Check third-party tools for matching subscriptions that may still be billing separately.",
        ],
        owner: "Project manager with DevOps",
        impact: money(row.previousTotal),
        tone: "is-clear",
        priority: "Low",
        evidence: `Billing data shows ${money(row.previousTotal)} in the previous month and $0.00 in the selected month.`,
      }));
    });

  if (!findings.length) {
    findings.push(buildFinding({
      type: "Stable spend",
      title: "No major savings issue detected",
      detail: `${currentLabel} spend is ${money(monthTotal)}, with no large month-over-month spike in the saved data.`,
      reason: "The saved data does not show a major cost increase for this provider and month.",
      steps: [
        "Keep monthly budgets configured.",
        "Review top services once a month.",
        "Re-run the agent after importing the latest billing data.",
      ],
      owner: "Billing admin",
      impact: "$0.00",
      tone: "is-clear",
      priority: "Low",
      evidence: "Billing data does not show a major month-over-month increase.",
    }));
  }

  const liveFindings = liveAuditFindings(monthTotal);

  return {
    monthTotal,
    previousTotal,
    totalDelta,
    activeProjects,
    monthlyBudgetTotal,
    dailyBudgetTotal,
    findings: [...liveFindings, ...findings].slice(0, 16),
  };
}

function costAgentSummaryCards() {
  const projects = costAgentProjectSummaries(realTimeCostRows());
  const monthTotal = projects.reduce((sum, project) => sum + project.currentTotal, 0);
  const billedServices = projects.reduce((sum, project) => sum + project.billedServiceCount, 0);
  const liveIssues = projects.reduce((sum, project) => sum + project.liveFindings.length, 0);

  return [
    {
      label: "Selected month cost",
      value: money(monthTotal),
      detail: `${projects.filter((project) => project.currentTotal > 0).length} active project${projects.filter((project) => project.currentTotal > 0).length === 1 ? "" : "s"}`,
      tone: monthTotal > 0 ? "is-clear" : "",
    },
    {
      label: "Services checked",
      value: billedServices,
      detail: `${liveIssues} live AWS issue${liveIssues === 1 ? "" : "s"}`,
      tone: liveIssues ? "needs-attention" : "is-clear",
    },
  ];
}

function renderCostAgentBoard() {
  const serviceRows = realTimeCostRows();
  const projects = costAgentProjectSummaries(serviceRows);
  const projectClients = costAgentProjectClients();
  const scopedProjectIds = new Set(projectClients.map((client) => client.id));
  const currentLabel = `${months[state.currentMonth]} ${state.selectedYear}`;
  const audit = state.awsResourceAudit;
  const liveProviderId = costAgentLiveProviderId();
  const auditMatchesProvider =
    audit?.providerId === liveProviderId && audit.reviewYear === state.selectedYear && audit.reviewMonth === state.currentMonth;
  const auditedProjects = auditMatchesProvider ? (audit.projects || []).filter((project) => scopedProjectIds.has(project.projectId)) : [];
  const selectedId = projects.some((project) => project.id === state.selectedCostAgentProjectId)
    ? state.selectedCostAgentProjectId
    : projects[0]?.id;
  const selectedProject = projects.find((project) => project.id === selectedId);
  const selectedAuditProject = auditedProjects.find((project) => project.projectId === selectedId);
  const selectedAiLabel = selectedAuditProject?.aiAnalysis?.provider || "AI";
  const selectedReductionPlan = projectReductionPlan(selectedAuditProject);
  const selectedSummary = readableText(selectedAuditProject?.aiAnalysis?.summary);
  const selectedPlainSummary = projectPlainEnglishSummary(selectedAuditProject, selectedReductionPlan.length);

  els.costAgentBoard.innerHTML = `
    <section class="agent-project-panel agent-project-panel--clean">
      <div class="agent-project-list">
        ${
          projects.length
            ? projects
                .map(
                  (project) => `
                    <article class="agent-project ${project.id === selectedId ? "is-open" : ""}">
                      <button class="agent-project-toggle" type="button" data-agent-project="${escapeHtml(project.id)}" aria-expanded="${project.id === selectedId}">
                        <span>
                          <strong>${escapeHtml(project.name)}</strong>
                          <small>${money(project.currentTotal)} in ${escapeHtml(currentLabel)}</small>
                        </span>
                        <span class="agent-project-change">
                          ${project.billedServiceCount} service${project.billedServiceCount === 1 ? "" : "s"}
                          <small>checked for this month</small>
                        </span>
                      </button>
                      ${
                        project.id === selectedId
                          ? `<div class="agent-project-detail">
                              <div class="agent-project-summary">
                                <div>
                                  <span class="summary-label">${escapeHtml(currentLabel)}</span>
                                  <strong>${escapeHtml(selectedProject?.name || project.name)}</strong>
                                  <p>${escapeHtml(selectedPlainSummary)}</p>
                                </div>
                                <span>${selectedReductionPlan.length ? `${selectedReductionPlan.length} action${selectedReductionPlan.length === 1 ? "" : "s"}` : selectedAuditProject ? "Checked" : "Needs refresh"}</span>
                              </div>
                              <div class="agent-project-overview">
                                <div>
                                  <span class="summary-label">Monthly spend</span>
                                  <strong>${money(project.currentTotal)}</strong>
                                  <small>${escapeHtml(currentLabel)}</small>
                                </div>
                                <div>
                                  <span class="summary-label">Services with cost</span>
                                  <strong>${project.billedServiceCount}</strong>
                                  <small>${project.liveFindings.length} action${project.liveFindings.length === 1 ? "" : "s"} from live AWS</small>
                                </div>
                                <div>
                                  <span class="summary-label">Live audit</span>
                                  <strong>${projectLiveVerifiedText(auditedProjects.find((auditProject) => auditProject.projectId === project.id))}</strong>
                                  <small>${project.hasRole ? "Live AWS inventory for selected month" : "Add project role ARN"}</small>
                                </div>
                              </div>
                              ${
                                auditedProjects.find((auditProject) => auditProject.projectId === project.id)?.counts
                                  ? `<div class="agent-inventory-grid">
                                      ${projectInventorySummary(auditedProjects.find((auditProject) => auditProject.projectId === project.id))
                                        .map(
                                          (item) => `<div class="${item.tone || ""}">
                                            <span>${escapeHtml(item.label)}</span>
                                            <strong>${escapeHtml(item.value)}</strong>
                                            <small>${escapeHtml(item.detail)}</small>
                                          </div>`
                                        )
                                        .join("")}
                                    </div>`
                                  : `<p class="agent-live-status">${project.hasRole ? "Run the Cost Agent to get running, stopped, and delete-candidate resource counts." : "Add this project's AWS role ARN, then run the Cost Agent to verify live resources."}</p>`
                              }
                              ${
                                selectedSummary && project.id === selectedId
                                  ? `<div class="agent-ai-summary">
                                      <strong>${escapeHtml(selectedAiLabel)} notes</strong>
                                      <p>${escapeHtml(selectedSummary)}</p>
                                    </div>`
                                  : ""
                              }
                              ${
                                projectReductionPlan(auditedProjects.find((auditProject) => auditProject.projectId === project.id)).length
                                  ? `<div class="agent-section-heading">
                                      <strong>Actions to reduce cost</strong>
                                      <span>Verified by live AWS evidence</span>
                                    </div>
                                    <div class="agent-reduction-plan">
                                      ${projectReductionPlan(auditedProjects.find((auditProject) => auditProject.projectId === project.id))
                                        .map(
                                          (item) => `<article>
                                            <div class="agent-action-title">
                                              <span>${escapeHtml(item.priority)} priority</span>
                                              <strong>${escapeHtml(item.problem)}</strong>
                                              <small>${escapeHtml(item.service)} - ${escapeHtml(item.resource)}</small>
                                            </div>
                                            <div class="agent-action-body">
                                              <p><b>Do this:</b> ${escapeHtml(item.action)}</p>
                                              <p><b>Check first:</b> ${escapeHtml(item.safetyCheck)}</p>
                                              <p><b>Why:</b> ${escapeHtml(item.evidence)}</p>
                                            </div>
                                            <div class="agent-action-owner-line">
                                              <span>Owner</span>
                                              <strong>${escapeHtml(item.owner)}</strong>
                                            </div>
                                          </article>`
                                        )
                                        .join("")}
                                    </div>`
                                  : ""
                              }
                              ${
                                project.costDrivers.length
                                  ? `<div class="agent-section-heading">
                                      <strong>Billing review</strong>
                                      <span>Lower-priority services to inspect</span>
                                    </div>
                                    <div class="agent-increase-list">
                                      ${project.costDrivers
                                        .map(
                                          (row) => `<article class="agent-increase-row">
                                            <div class="agent-increase-heading">
                                              <div>
                                                <strong>${escapeHtml(row.service)}</strong>
                                                <small>${escapeHtml(row.liveResources)} / ${escapeHtml(row.status)}</small>
                                              </div>
                                              <span><b>${money(row.cost)}</b></span>
                                            </div>
                                            <p class="agent-primary-action">${escapeHtml(row.action)}</p>
                                            <div class="agent-row-meta">
                                              <span>${escapeHtml(row.priority)} priority</span>
                                              <span>${escapeHtml(row.shareText)}</span>
                                              <span>${escapeHtml(row.trend)}</span>
                                            </div>
                                            <details class="agent-row-details">
                                              <summary>Why and evidence</summary>
                                              <p><strong>What AWS found:</strong> ${escapeHtml(row.reason)}</p>
                                              <p><strong>Evidence used:</strong> Billing ${money(row.cost)}. ${escapeHtml(row.evidence)} ${escapeHtml(row.confidence || "")}</p>
                                            </details>
                                          </article>`
                                        )
                                        .join("")}
                                      ${
                                        project.billedServiceCount > project.costDrivers.length
                                          ? `<details class="agent-other-services">
                                              <summary>Show ${project.billedServiceCount - project.costDrivers.length} other billed service${project.billedServiceCount - project.costDrivers.length === 1 ? "" : "s"}</summary>
                                              <div>
                                                ${project.otherCostDrivers
                                                  .map(
                                                    (row) => `<p>
                                                      <span>${escapeHtml(row.service)}</span>
                                                      <strong>${money(row.cost)}</strong>
                                                      <small>${escapeHtml(row.action)}</small>
                                                    </p>`
                                                  )
                                                  .join("")}
                                              </div>
                                            </details>`
                                          : ""
                                      }
                                    </div>`
                                  : `<div class="agent-empty-state">No billed service cost was found for ${escapeHtml(currentLabel)}.</div>`
                              }
                              ${
                                project.liveFindings.length
                                  ? `<div class="agent-live-findings">
                                      <strong>Live AWS issues</strong>
                                      ${project.liveFindings
                                        .map(
                                          (row) => `<p><b>${escapeHtml(row.service)}:</b> ${escapeHtml(row.action)} <span>${escapeHtml(row.liveResources)}</span></p>`
                                        )
                                        .join("")}
                                    </div>`
                                  : `<p class="agent-live-status">${project.hasRole ? "No separate live resource issue was returned in the latest check." : "Add this project's AWS role ARN, then run the Cost Agent for continuous live resource checks."}</p>`
                              }
                            </div>`
                          : ""
                      }
                    </article>
                  `
                )
                .join("")
            : `<div class="agent-empty-state">No projects found. Add an AWS project and import billing first.</div>`
        }
      </div>
    </section>
  `;
}

function visibleProjectEntries() {
  return providerClients()
    .map((client) => ({
      client,
      clientIndex: state.clients.indexOf(client),
      currentTotal: projectMonthTotal(client, state.currentMonth),
    }))
    .sort((a, b) => b.currentTotal - a.currentTotal || a.client.name.localeCompare(b.client.name));
}

function renderServicesTable() {
  const projectEntries = visibleProjectEntries();
  const emptyText =
    state.selectedProvider === "aws"
      ? "No AWS services imported yet. Use Import AWS to start."
      : `No ${currentProvider().name} services available yet.`;
  els.servicesTable.innerHTML = `
    <thead>
      <tr>
        <th>Project / service</th>
        ${months.map((month) => `<th>${month}</th>`).join("")}
      </tr>
    </thead>
    <tbody>
      ${
        projectEntries.length
          ? projectEntries
              .map(({ client, clientIndex, currentTotal }) => {
                const services = projectServiceEntries(client);
                const isExpanded = state.expandedProjectIds.includes(client.id);
                const projectRow = `
                  <tr class="project-total-row" data-project-toggle="${client.id}" data-client-id="${client.id}">
                    <td>
                      <div class="project-row-title">
                        <button class="expand-btn" type="button" aria-expanded="${isExpanded}" aria-label="${isExpanded ? "Collapse" : "Expand"} ${client.name}">
                          ${isExpanded ? "-" : "+"}
                        </button>
                        <span>${client.name}</span>
                        <strong>${money(currentTotal)}</strong>
                        ${
                          providerIdForClient(client) === "aws"
                            ? `<button class="row-import-btn" type="button" data-import-project="${client.id}" title="Import ${months[state.currentMonth]} AWS costs for ${client.name}">Import</button>`
                            : ""
                        }
                      </div>
                    </td>
                    ${months.map((_, monthIndex) => `<td class="amount-cell">${money(projectMonthTotal(client, monthIndex))}</td>`).join("")}
                  </tr>
                `;
                const serviceRows =
                  isExpanded && services.length
                    ? services
                        .map(({ service, serviceIndex }) => {
                          const data = entryYearData(service);
                          return `
                            <tr class="project-service-row">
                              <td><span class="child-row-title">${service.name}</span></td>
                              ${months
                                .map(
                                  (month, monthIndex) => `
                                    <td>
                                      <input class="cell-input" type="number" min="0" step="0.01"
                                        value="${amountInputValue(data.months[monthIndex])}"
                                        placeholder="0.00"
                                        aria-label="${client.name} ${service.name} ${month}"
                                        data-kind="service" data-client-index="${clientIndex}" data-row="${serviceIndex}" data-month="${monthIndex}" />
                                    </td>
                                  `
                                )
                                .join("")}
                            </tr>
                          `;
                        })
                        .join("")
                    : "";
                const emptyServiceRow =
                  isExpanded && !services.length
                    ? `<tr class="project-service-row"><td class="empty-row" colspan="13">No service costs saved for ${client.name} yet.</td></tr>`
                    : "";
                return `
                  ${projectRow}
                  ${serviceRows}
                  ${emptyServiceRow}
                `;
              })
              .join("")
          : `<tr><td class="empty-row" colspan="13">${emptyText}</td></tr>`
      }
    </tbody>
    <tfoot>
      <tr>
        <td>Total</td>
        ${months
          .map((_, monthIndex) => {
            const total = providerClients().reduce((sum, client) => sum + projectMonthTotal(client, monthIndex), 0);
            return `<td>${money(total)}</td>`;
          })
          .join("")}
      </tr>
    </tfoot>
  `;
}

function renderComparisonTable() {
  const comparison = currentDateComparison();
  if (comparison) {
    const rows = dateComparisonRows();
    const reasonThreshold = numberValue(state.threshold);
    const fromLabel = dateRangeLabel(comparison.fromStart, comparison.fromEnd);
    const toLabel = dateRangeLabel(comparison.toStart, comparison.toEnd);
    els.comparisonTable.innerHTML = `
      <thead>
        <tr>
          <th>Service name</th>
          <th>${fromLabel}</th>
          <th>${toLabel}</th>
          <th>Comparison</th>
          <th>Reason</th>
          <th>Active</th>
        </tr>
      </thead>
      <tbody>
        ${
          rows.length
            ? rows
                .map((row) => {
                  const needsReason = row.difference >= reasonThreshold;
                  return `
                    <tr class="${needsReason ? "is-warning" : ""}">
                      <td>${escapeHtml(row.name)}</td>
                      <td class="amount-cell">${money(row.from)}</td>
                      <td class="amount-cell">${money(row.to)}</td>
                      <td class="${row.difference >= 0 ? "is-negative" : "is-positive"} center-cell">${money(row.difference)}</td>
                      <td>${needsReason ? escapeHtml(reasonTemplate(row.name, row.from, row.to, { from: fromLabel, to: toLabel })) : ""}</td>
                      <td class="center-cell">${needsReason ? "Review" : ""}</td>
                    </tr>
                  `;
                })
                .join("")
            : `<tr><td class="empty-row" colspan="6">No AWS costs found for the selected date ranges.</td></tr>`
        }
      </tbody>
    `;
    return;
  }

  const serviceEntries = visibleServiceEntries();
  const reasonThreshold = numberValue(state.threshold);
  const emptyText =
    state.selectedProvider === "aws"
      ? "No AWS services imported for this project yet. Use Import AWS to start."
      : `No ${currentProvider().name} services available for comparison yet.`;
  els.comparisonTable.innerHTML = `
    <thead>
      <tr>
        <th>Service name</th>
        <th>${comparisonMonthLabel(state.compareFrom)}</th>
        <th>${comparisonMonthLabel(state.compareTo)}</th>
        <th>Comparison</th>
        <th>Reason</th>
        <th>Active</th>
      </tr>
    </thead>
    <tbody>
      ${
        serviceEntries.length
          ? serviceEntries
              .map(({ service, serviceIndex }) => {
                const data = entryYearData(service);
                const from = data.months[state.compareFrom] || 0;
                const to = data.months[state.compareTo] || 0;
                const delta = to - from;
                const needsReason = delta >= reasonThreshold;
                return `
                  <tr class="${needsReason ? "is-warning" : ""}">
                    <td>${escapeHtml(service.name)}</td>
                    <td><input class="cell-input" type="number" min="0" step="0.01" value="${amountInputValue(from)}" placeholder="0.00" data-kind="service" data-row="${serviceIndex}" data-month="${state.compareFrom}" /></td>
                    <td><input class="cell-input" type="number" min="0" step="0.01" value="${amountInputValue(to)}" placeholder="0.00" data-kind="service" data-row="${serviceIndex}" data-month="${state.compareTo}" /></td>
                    <td class="${delta >= 0 ? "is-negative" : "is-positive"} center-cell">${money(delta)}</td>
                    <td>${
                      needsReason
                        ? `<textarea class="note-input" data-row="${serviceIndex}" data-note-month="${state.compareTo}" placeholder="Reason">${escapeHtml(data.notes[state.compareTo] || "")}</textarea>`
                        : ""
                    }</td>
                    <td class="center-cell">${
                      needsReason
                        ? `<input class="checkbox-cell" type="checkbox" data-row="${serviceIndex}" data-active-month="${state.compareTo}" ${data.active[state.compareTo] ? "checked" : ""} />`
                        : ""
                    }</td>
                  </tr>
                `;
              })
              .join("")
          : `<tr><td class="empty-row" colspan="6">${emptyText}</td></tr>`
      }
    </tbody>
  `;
}

function renderThirdPartyTable() {
  const vendor = currentVendor();
  if (!vendor) {
    els.thirdPartyPaymentSummary.innerHTML = "";
    els.thirdPartyTable.innerHTML = `<tbody><tr><td class="empty-row">No vendors added yet. Use Add Vendor to start.</td></tr></tbody>`;
    return;
  }

  renderThirdPartyPaymentSummary(vendor);

  els.thirdPartyTable.innerHTML = `
    <thead>
      <tr class="year-banner-row">
        <th></th>
        <th colspan="36" class="year-banner">
          <button class="year-nav-btn" type="button" data-year-offset="-1">&#8592;</button>
          <span>${state.selectedYear}</span>
          <button class="year-nav-btn" type="button" data-year-offset="1">&#8594;</button>
        </th>
      </tr>
      <tr>
        <th>Account details</th>
        ${months.map((month) => `<th colspan="3">${month}</th>`).join("")}
      </tr>
      <tr>
        <th>${vendor.name}</th>
        ${months.map(() => `<th>Amount</th><th>Status</th><th>Period</th>`).join("")}
      </tr>
    </thead>
    <tbody>
      ${
        vendor.accounts.length
          ? vendor.accounts
              .map((account, accountIndex) => {
                const accountRows = account.items.length
                  ? account.items
                      .map((item, itemIndex) => {
                        const data = thirdPartyYearData(item);
                        return `
                          <tr>
                            <td>
                              <div class="row-title child-row-title">
                                <span>${item.name}</span>
                              </div>
                            </td>
                            ${months
                              .map((month, monthIndex) => {
                                const monthData = data.months[monthIndex];
                                return `
                                  <td>
                                    <input class="cell-input" type="number" min="0" step="0.01"
                                      value="${monthData.amount || ""}"
                                      placeholder="0.00"
                                      aria-label="${item.name} ${month} amount"
                                      data-third-amount="${accountIndex}" data-item-index="${itemIndex}" data-month="${monthIndex}" />
                                  </td>
                                  <td class="third-status-cell">
                                    <select class="status-select ${monthData.status === "Unpaid" ? "is-unpaid-status" : ""}" aria-label="${item.name} ${month} status" data-third-status="${accountIndex}" data-item-index="${itemIndex}" data-month="${monthIndex}">
                                      <option value="" ${!monthData.status ? "selected" : ""}>-</option>
                                      <option value="Paid" ${monthData.status === "Paid" ? "selected" : ""}>Paid</option>
                                      <option value="Unpaid" ${monthData.status === "Unpaid" ? "selected" : ""}>Unpaid</option>
                                      <option value="Free Plan" ${monthData.status === "Free Plan" ? "selected" : ""}>Free Plan</option>
                                      <option value="No Usage" ${monthData.status === "No Usage" ? "selected" : ""}>No Usage</option>
                                    </select>
                                  </td>
                                  <td class="third-period-cell">
                                    <select class="period-input"
                                      aria-label="${item.name} ${month} billed period"
                                      data-third-period="${accountIndex}" data-item-index="${itemIndex}" data-month="${monthIndex}">
                                      ${periodOptions(monthIndex, monthData.period)}
                                    </select>
                                  </td>
                                `;
                              })
                              .join("")}
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td class="empty-row child-empty" colspan="37">No rows inside ${account.name} yet. Use Add Row.</td></tr>`;

                return `
                  <tr class="account-group-row">
                    <td>
                      <div class="row-title">
                        <span>Account Details: ${account.name}</span>
                        <span class="row-actions">
                          <button class="mini-action" type="button" data-add-third-item="${accountIndex}">Add Row</button>
                        </span>
                      </div>
                    </td>
                    <td colspan="36"></td>
                  </tr>
                  ${accountRows}
                `;
              })
              .join("")
          : `<tr><td class="empty-row" colspan="37">No account details added for ${vendor.name} yet. Use Add Account Detail to start.</td></tr>`
      }
    </tbody>
    <tfoot>
      <tr>
        <td>Total</td>
        ${months
          .map((_, monthIndex) => {
            const total = thirdPartyVendorTotal(vendor, monthIndex);
            return `<td>${moneyUsd(total)}</td><td></td><td></td>`;
          })
          .join("")}
      </tr>
    </tfoot>
  `;
}

function liveStatusTone(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized.includes("not configured") || normalized.includes("error") || normalized.includes("due") || normalized.includes("unpaid")) {
    return "needs-attention";
  }
  if (normalized.includes("paid") || normalized.includes("open") || normalized.includes("available")) return "is-clear";
  return "";
}

function renderLiveBillingStatus() {
  const result = state.liveBillingStatus;
  if (!result) {
    els.liveBillingStatus.innerHTML = `
      <div class="live-status-empty">Use Check Live Status to query Azure, GCP, SendGrid, and Twilio from their billing APIs.</div>
    `;
    return;
  }

  const checkedAt = result.checkedAt ? new Date(result.checkedAt).toLocaleString() : "";
  const range = result.range ? `${result.range.start} to ${result.range.end}` : "";
  const providers = result.providers || [];
  els.liveBillingStatus.innerHTML = `
    <div class="live-status-header">
      <strong>Live provider billing status</strong>
      <span>${escapeHtml([range, checkedAt && `checked ${checkedAt}`].filter(Boolean).join(" / "))}</span>
    </div>
    <div class="live-status-grid">
      ${providers
        .map(
          (provider) => `
            <div class="live-status-card ${liveStatusTone(provider.status)}">
              <span class="summary-label">${escapeHtml(provider.provider)}</span>
              <strong>${escapeHtml(provider.status || "Unknown")}</strong>
              ${provider.amount ? `<span class="live-status-line">Amount: ${escapeHtml(provider.amount)}</span>` : ""}
              ${provider.period ? `<span class="live-status-line">Period: ${escapeHtml(provider.period)}</span>` : ""}
              ${provider.dueDate ? `<span class="live-status-line">Due: ${escapeHtml(provider.dueDate)}</span>` : ""}
              ${provider.invoiceId ? `<span class="live-status-line">Ref: ${escapeHtml(provider.invoiceId)}</span>` : ""}
              <p>${escapeHtml(provider.detail || "")}</p>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

function renderThirdPartyPaymentSummary(vendor) {
  const summary = thirdPartyPaymentSummary(vendor, state.currentMonth);
  const month = months[state.currentMonth];
  const statusClass = summary.unpaid || summary.notMarked ? "needs-attention" : "is-clear";
  const statusText = summary.total
    ? `${summary.unpaid + summary.notMarked} need attention`
    : "No manual bills entered";

  els.thirdPartyPaymentSummary.innerHTML = `
    <div class="payment-summary-card ${statusClass}">
      <span class="summary-label">Manual tracker: ${escapeHtml(vendor.name)} ${month}</span>
      <strong>${escapeHtml(statusText)}</strong>
    </div>
    <div class="payment-summary-card">
      <span class="summary-label">Total billed</span>
      <strong>${moneyUsd(summary.amount)}</strong>
    </div>
    <div class="payment-summary-card">
      <span class="summary-label">Paid</span>
      <strong>${summary.paid}</strong>
    </div>
    <div class="payment-summary-card needs-attention">
      <span class="summary-label">Unpaid</span>
      <strong>${summary.unpaid} / ${moneyUsd(summary.unpaidAmount)}</strong>
    </div>
    <div class="payment-summary-card ${summary.notMarked ? "needs-attention" : ""}">
      <span class="summary-label">Not marked</span>
      <strong>${summary.notMarked} / ${moneyUsd(summary.notMarkedAmount)}</strong>
    </div>
    <div class="payment-summary-card">
      <span class="summary-label">Free or no usage</span>
      <strong>${summary.freeOrNoUsage}</strong>
    </div>
  `;
}

function servicesSummary() {
  const monthIndex = state.currentMonth;
  const clients = providerClients();
  const monthTotal = clients.reduce((sum, client) => sum + projectMonthTotal(client, monthIndex), 0);
  const activeProjects = clients.filter((client) => projectMonthTotal(client, monthIndex) > 0).length;

  return [
    {
      label: `${months[monthIndex]} total`,
      value: money(monthTotal),
      detail: `${activeProjects} project${activeProjects === 1 ? "" : "s"} with costs`,
      tone: monthTotal > 0 ? "is-clear" : "",
    },
  ];
}

function comparisonSummary() {
  const services = currentDateComparison()
    ? dateComparisonRows()
    : visibleServiceEntries().map(({ service }) => {
        const data = entryYearData(service);
        const from = data.months[state.compareFrom] || 0;
        const to = data.months[state.compareTo] || 0;
        return { name: service.name, from, to, difference: to - from };
      });
  const threshold = numberValue(state.threshold);
  const increases = services.filter((service) => service.difference >= threshold);
  const biggestChange = services
    .filter((service) => service.from > 0 || service.to > 0)
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference))[0];
  const fromTotal = services.reduce((sum, service) => sum + numberValue(service.from), 0);
  const toTotal = services.reduce((sum, service) => sum + numberValue(service.to), 0);
  const delta = toTotal - fromTotal;

  return [
    {
      label: "Older period",
      value: money(fromTotal),
      detail: months[state.compareFrom],
    },
    {
      label: "Newer period",
      value: money(toTotal),
      detail: months[state.compareTo],
      tone: delta > 0 ? "needs-attention" : "is-clear",
    },
    {
      label: "Needs reason",
      value: increases.length,
      detail: `increases above ${money(threshold)}`,
      tone: increases.length ? "needs-attention" : "is-clear",
    },
    {
      label: "Biggest change",
      value: biggestChange ? money(biggestChange.difference) : "$0.00",
      detail: biggestChange ? biggestChange.name : "No comparison data yet",
    },
  ];
}

function thirdPartySummaryCards() {
  const vendor = currentVendor();
  const summary = thirdPartyPaymentSummary(vendor, state.currentMonth);
  const liveProviders = state.liveBillingStatus?.providers?.length || 0;
  const checkedAt = state.liveBillingStatus?.checkedAt ? new Date(state.liveBillingStatus.checkedAt).toLocaleString() : "Not checked yet";

  return [
    {
      label: `${vendor?.name || "Vendor"} total`,
      value: moneyUsd(summary.amount),
      detail: months[state.currentMonth],
      tone: summary.amount > 0 ? "is-clear" : "",
    },
    {
      label: "Unpaid",
      value: `${summary.unpaid} / ${moneyUsd(summary.unpaidAmount)}`,
      detail: "manual tracker",
      tone: summary.unpaid ? "needs-attention" : "is-clear",
    },
    {
      label: "Not marked",
      value: `${summary.notMarked} / ${moneyUsd(summary.notMarkedAmount)}`,
      detail: "missing payment status",
      tone: summary.notMarked ? "needs-attention" : "is-clear",
    },
    {
      label: "Live status",
      value: liveProviders ? `${liveProviders} providers` : "Not checked",
      detail: checkedAt,
    },
  ];
}

function providerSpendRows(monthIndex = state.currentMonth) {
  return cloudProviders
    .map((provider) => {
      const projects = state.clients.filter((client) => providerIdForClient(client) === provider.id);
      const spend = projects.reduce((sum, client) => sum + toUsdEquivalent(projectMonthTotalForProvider(client, provider.id, monthIndex), provider.id), 0);
      return { ...provider, spend, projects: projects.length };
    })
    .filter((row) => row.spend > 0 || row.projects > 0)
    .sort((a, b) => b.spend - a.spend || a.name.localeCompare(b.name));
}

function clientSpendRows(monthIndex = state.currentMonth) {
  return state.clients
    .map((client) => ({
      client,
      providerId: providerIdForClient(client),
      spend: cloudProjectMonthTotal(client, monthIndex),
      previous: cloudProjectMonthTotal(client, previousMonthIndex(monthIndex)),
    }))
    .filter((row) => row.spend > 0 || row.previous > 0)
    .sort((a, b) => b.spend - a.spend || a.client.name.localeCompare(b.client.name));
}

function serviceSpendRows(monthIndex = state.currentMonth) {
  return state.clients
    .flatMap((client) => {
      const providerId = providerIdForClient(client);
      return servicesForClientProvider(client, providerId).map((service) => ({
        client,
        providerId,
        service,
        spend: toUsdEquivalent(serviceMonthAmountFromState(service, monthIndex), providerId),
      }));
    })
    .filter((row) => row.spend > 0)
    .sort((a, b) => b.spend - a.spend || a.service.name.localeCompare(b.service.name));
}

function thirdPartyMonthTotal(monthIndex = state.currentMonth) {
  return (state.thirdPartyVendors || []).reduce(
    (vendorTotal, vendor) =>
      vendorTotal +
      (vendor.accounts || []).reduce(
        (accountTotal, account) =>
          accountTotal +
          (account.items || []).reduce((itemTotal, item) => itemTotal + numberValue(thirdPartyYearData(item).months[monthIndex]?.amount), 0),
        0
      ),
    0
  );
}

function savingsCategoryRows(topServices, totalSpend) {
  const categories = [
    { name: "Idle resources", match: /ec2|compute|cloud server|load balanc|elastic/i, rate: 0.16 },
    { name: "Rightsizing", match: /database|rds|sql|container|kubernetes|ecs|aks|gke/i, rate: 0.12 },
    { name: "Storage optimization", match: /storage|snapshot|s3|bucket|volume|efs|backup/i, rate: 0.1 },
    { name: "Savings plans / RI", match: /ec2|compute|cloud server|rds|database/i, rate: 0.08 },
  ].map((category) => {
    const base = topServices.filter((row) => category.match.test(row.service.name)).reduce((sum, row) => sum + row.spend, 0);
    return { ...category, savings: base * category.rate };
  });
  const estimated = categories.reduce((sum, row) => sum + row.savings, 0);
  categories.push({ name: "Other", savings: Math.max(0, totalSpend * 0.04 - estimated * 0.1) });
  return categories.filter((row) => row.savings > 0).sort((a, b) => b.savings - a.savings);
}

function totalSpendForMonth(monthIndex) {
  return providerSpendRows(monthIndex).reduce((sum, row) => sum + row.spend, 0) + thirdPartyMonthTotal(monthIndex);
}

function spendTrendSeries() {
  const upTo = state.currentMonth;
  const start = Math.max(0, upTo - 5);
  const idxs = [];
  for (let i = start; i <= upTo; i++) idxs.push(i);
  return idxs.map((monthIndex) => ({ label: months[monthIndex].slice(0, 3), value: totalSpendForMonth(monthIndex) }));
}

function trendChartMarkup(series) {
  const width = 640;
  const height = 200;
  const padX = 20;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const max = Math.max(...series.map((point) => point.value), 1);
  const stepX = series.length > 1 ? innerW / (series.length - 1) : 0;
  const points = series.map((point, index) => ({
    ...point,
    x: padX + stepX * index,
    y: padY + innerH - (point.value / max) * innerH,
  }));
  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const lastPoint = points[points.length - 1];
  const firstPoint = points[0];
  const areaPath = points.length > 1 ? `${linePath} L${lastPoint.x.toFixed(1)},${(padY + innerH).toFixed(1)} L${firstPoint.x.toFixed(1)},${(padY + innerH).toFixed(1)} Z` : "";
  const gridLines = [0.25, 0.5, 0.75, 1]
    .map((fraction) => {
      const y = (padY + innerH - innerH * fraction).toFixed(1);
      return `<line x1="${padX}" y1="${y}" x2="${width - padX}" y2="${y}" class="chart-grid" />`;
    })
    .join("");
  const dots = points
    .map(
      (point) => `
        <g class="chart-point">
          <circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="10" fill="transparent" />
          <circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="4" class="chart-dot" />
          <title>${escapeHtml(point.label)}: ${money(point.value)}</title>
        </g>
      `
    )
    .join("");
  const labels = points
    .map((point) => `<text x="${point.x.toFixed(1)}" y="${height - 3}" class="chart-axis-label" text-anchor="middle">${escapeHtml(point.label)}</text>`)
    .join("");
  return `
    <svg class="trend-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Monthly spend trend">
      ${gridLines}
      ${areaPath ? `<path d="${areaPath}" class="chart-area" />` : ""}
      ${points.length > 1 ? `<path d="${linePath}" class="chart-line" />` : ""}
      ${dots}
      ${labels}
    </svg>
  `;
}

function donutChartMarkup(segments, { size = 168, thickness = 22, centerValue = "", centerLabel = "" } = {}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  let cursor = 0;
  const stops = segments.length
    ? segments
        .map((segment) => {
          const pct = total ? (segment.value / total) * 100 : 0;
          const start = cursor;
          cursor += pct;
          return `${segment.color} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`;
        })
        .join(", ")
    : "#e8eef6 0% 100%";
  return `
    <div class="donut-chart" style="width:${size}px;height:${size}px;background:conic-gradient(${stops});">
      <div class="donut-hole" style="inset:${thickness}px;">
        <strong>${escapeHtml(centerValue)}</strong>
        <span>${escapeHtml(centerLabel)}</span>
      </div>
    </div>
  `;
}

function donutLegendMarkup(segments) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  return `
    <ul class="donut-legend">
      ${segments
        .map((segment) => {
          const pct = total ? Math.round((segment.value / total) * 100) : 0;
          return `<li><i style="background:${segment.color}"></i><span>${escapeHtml(segment.name)}</span><b>${money(segment.value)}</b><small>${pct}%</small></li>`;
        })
        .join("")}
    </ul>
  `;
}

function cloudSpendSegments(summary) {
  return [
    ...summary.providerRows.map((row) => ({ name: row.name, value: row.spend, color: providerColor(row.id) })),
    ...(summary.totalThirdPartySpend ? [{ name: "SaaS / third-party", value: summary.totalThirdPartySpend, color: providerColor("saas") }] : []),
  ]
    .filter((segment) => segment.value > 0)
    .sort((a, b) => b.value - a.value);
}

function serviceTrendValues(service, monthIndex, span = 4) {
  const values = [];
  for (let offset = span - 1; offset >= 0; offset--) {
    const targetIndex = monthIndex - offset;
    if (targetIndex < 0) {
      values.push(0);
      continue;
    }
    values.push(serviceMonthAmountFromState(service, targetIndex));
  }
  return values;
}

function sparklineMarkup(values) {
  const width = 70;
  const height = 24;
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);
  const stepX = values.length > 1 ? width / (values.length - 1) : 0;
  const points = values.map((value, index) => `${(index * stepX).toFixed(1)},${(height - ((value - min) / range) * height).toFixed(1)}`).join(" ");
  const trendingUp = values[values.length - 1] >= values[0];
  return `<svg class="sparkline ${trendingUp ? "is-up" : "is-down"}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"><polyline points="${points}" /></svg>`;
}

function overviewAlerts(clientRows, budgetRows, totalSpend, previousSpend) {
  const alerts = [];
  const delta = totalSpend - previousSpend;
  if (delta > Math.max(20, previousSpend * 0.2)) {
    alerts.push({ type: "Critical", title: "Cost spike detected", detail: `${moneyUsd(delta)} higher than ${months[previousMonthIndex(state.currentMonth)]}` });
  }
  budgetRows
    .filter((row) => row.budget > 0 && row.spend > row.budget)
    .slice(0, 2)
    .forEach((row) => alerts.push({ type: "Warning", title: "Budget exceeded", detail: row.client.name }));
  clientRows
    .filter((row) => row.previous > 0 && row.spend === 0)
    .slice(0, 2)
    .forEach((row) => alerts.push({ type: "Info", title: "Spend dropped to zero", detail: row.client.name }));
  if (!alerts.length) alerts.push({ type: "Good", title: "No active cost alerts", detail: "Current month looks stable" });
  return alerts;
}

function overviewSummary() {
  const monthIndex = state.currentMonth;
  const previousMonth = previousMonthIndex(monthIndex);
  const today = new Date();
  const selectedYear = Number(state.selectedYear);
  const daysInSelectedMonth = daysInMonth(selectedYear, monthIndex);
  const isCurrentMonth = selectedYear === today.getFullYear() && monthIndex === today.getMonth();
  const elapsedDays = isCurrentMonth ? Math.max(1, today.getDate()) : daysInSelectedMonth;
  const providerRows = providerSpendRows(monthIndex);
  const clientRows = clientSpendRows(monthIndex);
  const serviceRows = serviceSpendRows(monthIndex);
  const totalCloudSpend = providerRows.reduce((sum, row) => sum + row.spend, 0);
  const totalThirdPartySpend = thirdPartyMonthTotal(monthIndex);
  const totalSpend = totalCloudSpend + totalThirdPartySpend;
  const previousCloudSpend = providerSpendRows(previousMonth).reduce((sum, row) => sum + row.spend, 0);
  const previousThirdPartySpend = thirdPartyMonthTotal(previousMonth);
  const previousSpend = previousCloudSpend + previousThirdPartySpend;
  const budgetRows = state.clients.map((client) => ({
    client,
    spend: cloudProjectMonthTotal(client, monthIndex),
    budget: numberValue(client.monthlyBudget),
  }));
  const budgetTotal = budgetRows.reduce((sum, row) => sum + row.budget, 0);
  const activeProjects = clientRows.filter((row) => row.spend > 0).length;
  const savingsRows = savingsCategoryRows(serviceRows.slice(0, 20), totalCloudSpend);
  const potentialSavings = savingsRows.reduce((sum, row) => sum + row.savings, 0);
  const alerts = overviewAlerts(clientRows, budgetRows, totalSpend, previousSpend);
  const budgetUtilization = budgetTotal ? Math.round((totalCloudSpend / budgetTotal) * 100) : 0;
  const scorePenalty = Math.min(45, Math.round(budgetUtilization > 100 ? (budgetUtilization - 100) / 2 : 0) + alerts.filter((a) => a.type !== "Good").length * 6);
  const finopsScore = Math.max(45, Math.min(100, 88 - scorePenalty + (budgetTotal ? 4 : 0)));
  const forecastEom = isCurrentMonth ? (totalSpend / elapsedDays) * daysInSelectedMonth : totalSpend;

  return {
    monthIndex,
    forecastEom,
    providerRows,
    clientRows,
    serviceRows,
    totalCloudSpend,
    totalThirdPartySpend,
    totalSpend,
    previousSpend,
    budgetTotal,
    budgetRows,
    budgetUtilization,
    activeProjects,
    savingsRows,
    potentialSavings,
    alerts,
    finopsScore,
  };
}

function overviewSummaryCards() {
  const summary = overviewSummary();
  const delta = summary.totalSpend - summary.previousSpend;
  const activeAlerts = summary.alerts.filter((alert) => alert.type !== "Good").length;
  return [
    { label: "Total monthly spend", value: moneyUsd(summary.totalSpend), detail: `${delta >= 0 ? "+" : "-"}${moneyUsd(Math.abs(delta))} vs previous month`, tone: delta > 0 ? "needs-attention" : "is-clear", icon: "💰", accent: providerColors.azure },
    { label: "Forecast (EOM)", value: moneyUsd(summary.forecastEom), detail: `${months[summary.monthIndex]} projection`, tone: summary.forecastEom > summary.totalSpend ? "needs-attention" : "is-clear", icon: "📈", accent: providerColors.hetzner },
    { label: "Potential savings", value: moneyUsd(summary.potentialSavings), detail: "estimated from service mix", tone: summary.potentialSavings > 0 ? "needs-attention" : "is-clear", icon: "💡", accent: providerColors.gcp },
    { label: "Budget utilization", value: summary.budgetTotal ? `${summary.budgetUtilization}%` : "No budgets", detail: summary.budgetTotal ? `${moneyUsd(summary.totalCloudSpend)} of ${moneyUsd(summary.budgetTotal)}` : "add monthly budgets", tone: summary.budgetUtilization > 100 ? "needs-attention" : "is-clear", icon: "🎯", accent: providerColors.aws },
    { label: "FinOps score", value: `${summary.finopsScore} / 100`, detail: summary.finopsScore >= 80 ? "healthy" : "needs review", tone: summary.finopsScore >= 80 ? "is-clear" : "needs-attention", icon: "⭐", accent: providerColors.saas },
    { label: "Active alerts", value: String(activeAlerts), detail: `${summary.activeProjects} active project${summary.activeProjects === 1 ? "" : "s"}`, tone: activeAlerts ? "needs-attention" : "is-clear", icon: "🔔", accent: alertToneColors.Critical },
  ];
}

function renderInsightStrip() {
  const summaryByView = {
    overview: overviewSummaryCards,
    services: servicesSummary,
    comparison: comparisonSummary,
    costAgent: costAgentSummaryCards,
    thirdParty: thirdPartySummaryCards,
  };
  const cards = summaryByView[state.activeView]();

  els.insightStrip.innerHTML = cards
    .map(
      (card) => `
        <article class="insight-card ${card.tone || ""}">
          ${card.icon ? `<i class="insight-icon" style="background:${card.accent}22;color:${card.accent}">${card.icon}</i>` : ""}
          <div class="insight-copy">
            <span>${escapeHtml(card.label)}</span>
            <strong>${escapeHtml(card.value)}</strong>
            <p>${escapeHtml(card.detail)}</p>
          </div>
        </article>
      `
    )
    .join("");
}

function barWidth(value, max) {
  if (!max) return 0;
  return Math.max(3, Math.min(100, Math.round((value / max) * 100)));
}

function providerName(providerId) {
  return cloudProviders.find((provider) => provider.id === providerId)?.name || providerId.toUpperCase();
}

function clientStatusRows(summary) {
  return summary.clientRows.map((row) => {
    const budget = numberValue(row.client.monthlyBudget);
    const forecast = summary.totalSpend ? (row.spend / summary.totalSpend) * summary.forecastEom : row.spend;
    const utilization = budget ? Math.round((row.spend / budget) * 100) : 0;
    const statusKey = budget && row.spend > budget ? "over" : budget && utilization > 80 ? "risk" : "healthy";
    const status = statusKey === "over" ? "Over budget" : statusKey === "risk" ? "At risk" : "Healthy";
    return { ...row, budget, forecast, utilization, status, statusKey };
  });
}

const overviewClientFilters = [
  { key: "all", label: "All clients" },
  { key: "over", label: "Over budget" },
  { key: "risk", label: "At risk" },
  { key: "healthy", label: "Healthy" },
];

function renderOverviewBoard() {
  const summary = overviewSummary();
  const cloudSegments = cloudSpendSegments(summary);
  const maxProvider = Math.max(...summary.providerRows.map((row) => row.spend), summary.totalThirdPartySpend, 1);
  const maxClient = Math.max(...summary.clientRows.map((row) => row.spend), 1);
  const maxService = Math.max(...summary.serviceRows.map((row) => row.spend), 1);
  const maxSavings = Math.max(...summary.savingsRows.map((row) => row.savings), 1);
  const budgetWithin = summary.budgetRows.filter((row) => row.budget > 0 && row.spend <= row.budget).length;
  const budgetAtRisk = summary.budgetRows.filter((row) => row.budget > 0 && row.spend > row.budget).length;
  const noBudget = summary.budgetRows.filter((row) => row.spend > 0 && !row.budget).length;
  const budgetSegments = summary.budgetTotal
    ? [
        { name: "Spent", value: Math.min(summary.totalCloudSpend, summary.budgetTotal), color: providerColors.azure },
        ...(summary.totalCloudSpend > summary.budgetTotal
          ? [{ name: "Over budget", value: summary.totalCloudSpend - summary.budgetTotal, color: alertToneColors.Critical }]
          : [{ name: "Remaining", value: summary.budgetTotal - summary.totalCloudSpend, color: "#e3ecf7" }]),
      ]
    : [];

  const statusRows = clientStatusRows(summary);
  const filterCounts = {
    all: statusRows.length,
    over: statusRows.filter((row) => row.statusKey === "over").length,
    risk: statusRows.filter((row) => row.statusKey === "risk").length,
    healthy: statusRows.filter((row) => row.statusKey === "healthy").length,
  };
  const activeFilter = overviewClientFilters.some((filter) => filter.key === state.overviewClientFilter) ? state.overviewClientFilter : "all";
  const visibleRows = (activeFilter === "all" ? statusRows : statusRows.filter((row) => row.statusKey === activeFilter)).slice(0, 8);

  els.overviewBoard.innerHTML = `
    <section class="finops-grid">
      <article class="finops-panel finops-wide">
        <div class="panel-heading">
          <div>
            <h3>Spend trend</h3>
            <p>Year to date through ${months[summary.monthIndex]} ${state.selectedYear}</p>
          </div>
          <strong class="${summary.totalSpend - summary.previousSpend > 0 ? "trend-up" : "trend-down"}">${summary.totalSpend - summary.previousSpend >= 0 ? "+" : "-"}${moneyUsd(Math.abs(summary.totalSpend - summary.previousSpend))}</strong>
        </div>
        ${trendChartMarkup(spendTrendSeries())}
      </article>

      <article class="finops-panel">
        <div class="panel-heading"><div><h3>Spend by cloud</h3><p>${moneyUsd(summary.totalSpend)} tracked spend</p></div></div>
        ${donutChartMarkup(cloudSegments, { centerValue: moneyUsd(summary.totalSpend), centerLabel: "Total" })}
        ${donutLegendMarkup(cloudSegments)}
      </article>

      <article class="finops-panel">
        <div class="panel-heading"><div><h3>Spend by client</h3><p>Top active projects</p></div></div>
        <div class="metric-list">
          ${summary.clientRows
            .slice(0, 8)
            .map(
              (row) =>
                `<div class="metric-row"><span>${escapeHtml(row.client.name)} <small>${escapeHtml(providerName(row.providerId))}</small></span><div><i style="width:${barWidth(row.spend, maxClient)}%;background:${providerColor(row.providerId)}"></i></div><b>${moneyUsd(row.spend)}</b></div>`
            )
            .join("") || `<p class="empty-state">No project spend saved for ${months[summary.monthIndex]}.</p>`}
        </div>
      </article>

      <article class="finops-panel">
        <div class="panel-heading"><div><h3>Top services</h3><p>Largest cost drivers</p></div></div>
        <div class="service-trend-list">
          ${summary.serviceRows
            .slice(0, 8)
            .map((row) => {
              const trendValues = serviceTrendValues(row.service, summary.monthIndex);
              return `
                <div class="service-trend-row">
                  <div class="service-trend-name">
                    <span style="background:${providerColor(row.providerId)}"></span>
                    <div><b>${escapeHtml(row.service.name)}</b><small>${escapeHtml(row.client.name)}</small></div>
                  </div>
                  <div class="service-bar"><div><i style="width:${barWidth(row.spend, maxService)}%;background:${providerColor(row.providerId)}"></i></div><b>${moneyUsd(row.spend)}</b></div>
                  ${sparklineMarkup(trendValues)}
                </div>
              `;
            })
            .join("") || `<p class="empty-state">No service spend saved for ${months[summary.monthIndex]}.</p>`}
        </div>
      </article>

      <article class="finops-panel">
        <div class="panel-heading"><div><h3>Potential savings</h3><p>Estimated by category</p></div><strong>${moneyUsd(summary.potentialSavings)}</strong></div>
        <div class="metric-list savings-list">
          ${summary.savingsRows
            .slice(0, 5)
            .map((row) => `<div class="metric-row"><span>${escapeHtml(row.name)}</span><div><i style="width:${barWidth(row.savings, maxSavings)}%"></i></div><b>${moneyUsd(row.savings)}</b></div>`)
            .join("") || `<p class="empty-state">No savings estimate yet.</p>`}
        </div>
      </article>

      <article class="finops-panel">
        <div class="panel-heading"><div><h3>Cost vs budget</h3><p>Configured monthly controls</p></div></div>
        ${
          summary.budgetTotal
            ? donutChartMarkup(budgetSegments, { centerValue: `${summary.budgetUtilization}%`, centerLabel: `${moneyUsd(summary.totalCloudSpend)} / ${moneyUsd(summary.budgetTotal)}` })
            : `<div class="donut-chart donut-chart-empty"><div class="donut-hole" style="inset:22px;"><strong>--</strong><span>No budgets set</span></div></div>`
        }
        <div class="status-pills">
          <span class="pill-good">${budgetWithin} within budget</span>
          <span class="pill-critical">${budgetAtRisk} over budget</span>
          <span class="pill-muted">${noBudget} no budget</span>
        </div>
      </article>

      <article class="finops-panel">
        <div class="panel-heading"><div><h3>Recent alerts</h3><p>Based on saved billing data</p></div></div>
        <div class="alert-list">
          ${summary.alerts
            .map(
              (alert) =>
                `<div class="alert-row ${alert.type.toLowerCase()}" style="--alert-color:${alertToneColors[alert.type] || alertToneColors.Info}"><span>${escapeHtml(alert.type)}</span><strong>${escapeHtml(alert.title)}</strong><p>${escapeHtml(alert.detail)}</p></div>`
            )
            .join("")}
        </div>
      </article>

      <article class="finops-panel finops-table-panel finops-wide">
        <div class="panel-heading"><div><h3>Client overview</h3><p>Current spend, forecast, budget and status</p></div></div>
        <div class="overview-tabs" role="tablist">
          ${overviewClientFilters
            .map(
              (filter) =>
                `<button type="button" class="overview-tab ${activeFilter === filter.key ? "is-active" : ""}" data-client-filter="${filter.key}">${escapeHtml(filter.label)} <b>${filterCounts[filter.key]}</b></button>`
            )
            .join("")}
        </div>
        <div class="client-overview-table">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Provider</th>
                <th>Spend</th>
                <th>Forecast</th>
                <th>Budget</th>
                <th>Utilization</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${visibleRows
                .map(
                  (row) => `
                    <tr>
                      <td>${escapeHtml(row.client.name)}</td>
                      <td><span class="provider-chip" style="--chip-color:${providerColor(row.providerId)}">${escapeHtml(providerName(row.providerId))}</span></td>
                      <td>${moneyUsd(row.spend)}</td>
                      <td>${moneyUsd(row.forecast)}</td>
                      <td>${row.budget ? moneyUsd(row.budget) : "--"}</td>
                      <td>${row.budget ? `${row.utilization}%` : "--"}</td>
                      <td><span class="status-badge ${slugify(row.status)}">${row.status}</span></td>
                    </tr>
                  `
                )
                .join("") || `<tr><td colspan="7">No clients match this filter for ${months[summary.monthIndex]}.</td></tr>`}
            </tbody>
          </table>
        </div>
      </article>

      <article class="finops-panel">
        <div class="panel-heading"><div><h3>Cloud distribution</h3><p>Share of tracked monthly spend</p></div></div>
        ${donutChartMarkup(cloudSegments, { size: 150, thickness: 20, centerValue: moneyUsd(summary.totalSpend), centerLabel: "Total spend" })}
        ${donutLegendMarkup(cloudSegments)}
      </article>
    </section>
  `;
}

function liveItemMatchScore(liveItem, rowName) {
  const liveKey = slugify(liveItem.name || "");
  const rowKey = slugify(rowName || "");
  const compactLiveKey = liveKey.replace(/-/g, "");
  const compactRowKey = rowKey.replace(/-/g, "");
  if (liveKey === rowKey) return 100;
  if (compactLiveKey === compactRowKey) return 90;
  if (compactLiveKey.includes(compactRowKey) || compactRowKey.includes(compactLiveKey)) return Math.min(compactLiveKey.length, compactRowKey.length);
  return 0;
}

function findLiveItemForRow(liveItems, rowName) {
  return liveItems
    .map((item) => ({ item, score: liveItemMatchScore(item, rowName) }))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)[0]?.item;
}

function applyLiveAmountToSelectedVendor(result) {
  const vendor = currentVendor();
  if (!vendor) return false;

  const provider = (result.providers || []).find((item) => slugify(item.provider || "") === vendor.id);
  if (!provider || !Number.isFinite(Number(provider.amountValue))) return false;

  let changed = false;
  const liveItems = Array.isArray(provider.items) ? provider.items : [];

  vendor.accounts.forEach((account) => {
    account.items.forEach((item) => {
      const liveItem = findLiveItemForRow(liveItems, item.name);
      if (!liveItem || !Number.isFinite(Number(liveItem.amountValue))) return;
      const monthData = thirdPartyYearData(item).months[state.currentMonth];
      if (numberValue(monthData.amount) > 0) return;
      monthData.amount = Number(liveItem.amountValue);
      monthData.period = liveItem.period || provider.period || monthDateRange(state.currentMonth);
      changed = true;
    });
  });

  if (changed) return true;

  const account = vendor.accounts[0];
  const item = account?.items[0];
  if (!item) return false;

  const monthData = thirdPartyYearData(item).months[state.currentMonth];
  if (numberValue(monthData.amount) > 0) return false;

  monthData.amount = Number(provider.amountValue);
  monthData.period = provider.period || monthDateRange(state.currentMonth);
  return true;
}

function render() {
  normalizeState();
  const provider = currentProvider();
  renderSelects();
  renderOverviewBoard();
  renderServicesTable();
  renderComparisonTable();
  renderCostAgentBoard();
  renderLiveBillingStatus();
  renderThirdPartyTable();
  renderInsightStrip();

  els.tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.view === state.activeView));
  Object.entries(els.views).forEach(([view, element]) => element.classList.toggle("is-active", view === state.activeView));
  els.viewTitle.textContent = {
    overview: "Executive Overview",
    services: `${provider.name} Project Billing`,
    comparison: `${provider.name} Cost Comparison`,
    costAgent: `${provider.name} Cost Reduction Action Plan`,
    thirdParty: "Third-party Billing",
  }[state.activeView];
  els.brandSubtitle.textContent = provider.subtitle;
  const importProviderId = currentClientImportProviderId();
  const importProviderLabels = { azure: "Azure", gcp: "GCP" };
  const importProviderLabel = importProviderLabels[importProviderId] || "AWS";
  els.importAwsBtn.textContent = `Import ${importProviderLabel} costs`;
  els.importAwsBtn.hidden = !importProviderId || !["services", "comparison"].includes(state.activeView);
  els.importAwsBtn.disabled = false;
  els.importAwsBtn.title = `Import ${importProviderLabel} billing`;
  els.runAwsAuditBtn.hidden = !canRunAwsCostAgent();
  els.runAwsAuditBtn.textContent = "Refresh AWS Check";
  els.runAwsAuditBtn.disabled = !apiBase;
  els.runAwsAuditBtn.title = apiBase ? "Manually refresh the selected project and month" : "Cost Agent requires the backend API";
  const accountProvider = cloudProviders.find((item) => item.id === providerIdForClient(currentClient())) || provider;
  els.awsAccountFields.hidden = !isCurrentClientAws();
  els.providerNote.hidden = true;
  els.providerNote.textContent = provider.note;
  els.linkedAccountLabel.textContent = `${accountProvider.name} linked account ID`;
  els.roleArnLabel.textContent = `${accountProvider.name} role ARN`;
  els.awsAccountInput.title = "Required when using a payer/main AWS role. Leave blank only when the role ARN already belongs to this exact project account.";
  els.autoReasonsBtn.hidden = state.activeView !== "comparison";
  els.addProjectBtn.hidden = state.selectedProvider === "all" || ["overview", "costAgent", "thirdParty"].includes(state.activeView);
  els.exportProjectField.hidden = !["services", "costAgent"].includes(state.activeView);
  els.projectPanel.hidden = !["comparison", "costAgent"].includes(state.activeView);
  els.thresholdPanel.hidden = state.activeView === "thirdParty";
  els.comparisonThresholdPanel.hidden = state.activeView !== "comparison";
  els.addVendorAccountBtn.disabled = !currentVendor();
  els.checkLiveBillingBtn.disabled = !apiBase;
  els.checkLiveBillingBtn.title = apiBase ? "Query live provider billing APIs" : "Live provider checks require the backend API";
  els.downloadLiveBillingBtn.disabled = !state.liveBillingStatus;
  els.downloadLiveBillingBtn.title = state.liveBillingStatus ? "Download the latest live provider status CSV" : "Run Check provider status first";
  els.removeProjectBtn.hidden = providerClients().length <= 1;
  els.servicesHeading.textContent = `${provider.name} Project Billing`;
  els.servicesHelpText.textContent = `Review all projects sorted by ${months[state.currentMonth]} cost. Expand a project to see its service breakdown.`;
  els.comparisonHeading.textContent = `${provider.name} Cost Change Review`;
  els.comparisonHelpText.textContent = `Choose two months. The full-month start and end dates are filled automatically.`;
  els.costAgentHeading.textContent = `${provider.name} Cost Reduction Action Plan`;
  els.costAgentHelpText.textContent = `Select a month, refresh live AWS evidence, and assign the recommended cost-saving actions.`;
}

function deleteCurrentVendor() {
  const vendor = currentVendor();
  if (!vendor) return;
  const confirmed = window.confirm(`Delete vendor "${vendor.name}" and all its accounts?`);
  if (!confirmed) return;

  state.thirdPartyVendors = state.thirdPartyVendors.filter((item) => item.id !== vendor.id);
  state.selectedVendorId = state.thirdPartyVendors[0]?.id || "";
  saveState();
  render();
}

function deleteCurrentProject() {
  const client = currentClient();
  const clients = providerClients();
  if (!client || clients.length <= 1) return;

  const typedName = window.prompt(`Type "${client.name}" to remove this project and all saved billing data for it.`);
  if (typedName !== client.name) {
    if (typedName !== null) window.alert("Project was not removed because the name did not match.");
    return;
  }

  const selectedIndex = clients.findIndex((item) => item.id === client.id);
  state.clients = state.clients.filter((item) => item.id !== client.id);
  const remainingClients = providerClients();
  const nextIndex = Math.min(Math.max(selectedIndex, 0), remainingClients.length - 1);
  state.selectedClientId = remainingClients[nextIndex]?.id || state.clients[0]?.id || "";
  saveState();
  render();
}

function deleteVendorAccount(accountIndex) {
  const vendor = currentVendor();
  const account = vendor?.accounts[accountIndex];
  if (!vendor || !account) return;
  const confirmed = window.confirm(`Delete account detail "${account.name}" from ${vendor.name}?`);
  if (!confirmed) return;

  vendor.accounts.splice(accountIndex, 1);
  saveState();
  render();
}

function deleteThirdPartyItem(accountIndex, itemIndex) {
  const vendor = currentVendor();
  const account = vendor?.accounts[accountIndex];
  const item = account?.items[itemIndex];
  if (!account || !item) return;
  const confirmed = window.confirm(`Delete row "${item.name}" from ${account.name}?`);
  if (!confirmed) return;

  account.items.splice(itemIndex, 1);
  saveState();
  render();
}

function updateAmount(target) {
  const client = Number.isInteger(Number(target.dataset.clientIndex)) ? state.clients[Number(target.dataset.clientIndex)] : currentClient();
  const list = target.dataset.kind === "vendor" ? client.vendors : servicesForClient(client);
  const row = Number(target.dataset.row);
  const month = Number(target.dataset.month);
  entryYearData(list[row]).months[month] = numberValue(target.value);
  if (target.dataset.kind !== "vendor" && (month === state.compareFrom || month === state.compareTo)) {
    autoFillComparisonReasons();
  } else {
    saveState();
  }
}

function openDialog(mode, context = null) {
  activeDialogMode = mode;
  activeDialogContext = context;
  els.dialogTitle.textContent = {
    client: "Add project / account",
    vendor: "Add third-party vendor",
    vendorAccount: "Add account detail",
    vendorAccountItem: "Add row inside account detail",
  }[mode];
  els.dialogNameInput.value = "";
  els.entryDialog.showModal();
  els.dialogNameInput.focus();
}

function addEntry(name) {
  if (!name.trim()) return;
  if (activeDialogMode === "client") {
    const baseId = slugify(name);
    let id = baseId;
    let suffix = 2;
    while (state.clients.some((client) => client.id === id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    state.clients.push({
      id,
      name: name.trim(),
      providerId: state.selectedProvider === "all" ? "aws" : state.selectedProvider,
      cloudServices: createProviderServices(),
      services: [],
      vendors: [],
      years: {},
      dailyBudget: 0,
      monthlyBudget: 0,
    });
    state.selectedClientId = id;
  }
  if (activeDialogMode === "vendor") {
    const baseId = slugify(name);
    let id = baseId;
    let suffix = 2;
    while (state.thirdPartyVendors.some((vendor) => vendor.id === id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    state.thirdPartyVendors.push({ id, name: name.trim(), years: {}, accounts: [] });
    state.selectedVendorId = id;
  }
  if (activeDialogMode === "vendorAccount") {
    const vendor = currentVendor();
    const baseId = slugify(name);
    let id = baseId;
    let suffix = 2;
    while (vendor.accounts.some((account) => account.id === id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    vendor.accounts.push({ id, name: name.trim(), items: [] });
  }
  if (activeDialogMode === "vendorAccountItem") {
    const account = currentVendor().accounts[activeDialogContext.accountIndex];
    const baseId = slugify(name);
    let id = baseId;
    let suffix = 2;
    while (account.items.some((item) => item.id === id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    account.items.push({ id, name: name.trim(), years: {} });
  }
  saveState();
  render();
}

function exportMonthIndexes() {
  return [state.currentMonth];
}

function exportRangeLabel(monthIndexes) {
  if (monthIndexes.length === 1) return months[monthIndexes[0]];
  return `${months[monthIndexes[0]]} to ${months[monthIndexes.length - 1]}`;
}

function exportRangeFilename(monthIndexes) {
  return monthIndexes.length === 1 ? months[monthIndexes[0]] : `${months[monthIndexes[0]]}-to-${months[monthIndexes.length - 1]}`;
}

async function exportCsv() {
  const client = currentClient();
  const services = currentServices();
  const monthIndexes = exportMonthIndexes();
  const rangeLabel = exportRangeLabel(monthIndexes);
  const rangeFilename = exportRangeFilename(monthIndexes);
  let rows = [];
  let filename = `client-billing-${client.name}-${currentProvider().name}-${state.selectedYear}-${rangeFilename}.csv`;

  if (state.activeView === "services") {
    const selectedExportProject = providerClients().find((project) => project.id === state.exportProjectId);
    const exportAllProjects = state.exportProjectId === "all" || !selectedExportProject;
    const projectRows = exportAllProjects
      ? visibleProjectEntries()
      : [
          {
            client: selectedExportProject,
            clientIndex: state.clients.indexOf(selectedExportProject),
            currentTotal: projectMonthTotal(selectedExportProject, state.currentMonth),
          },
        ];
    filename = exportAllProjects
      ? `client-billing-all-projects-${currentProvider().name}-${state.selectedYear}-${rangeFilename}.csv`
      : `client-billing-${selectedExportProject.name}-${currentProvider().name}-${state.selectedYear}-${rangeFilename}.csv`;
    const csvRows = projectRows.flatMap(({ client: project }) => {
      const projectAmounts = monthIndexes.map((monthIndex) => projectMonthTotal(project, monthIndex));
      const projectTotal = projectAmounts.reduce((sum, amount) => sum + amount, 0);
      const serviceRows = projectServiceEntries(project).map(({ service }) => {
        const amounts = monthIndexes.map((monthIndex) => serviceMonthAmount(service, monthIndex));
        return {
          project: project.name,
          service: service.name,
          amounts,
          total: amounts.reduce((sum, amount) => sum + amount, 0),
        };
      });
      return [{ project: project.name, service: "Project total", amounts: projectAmounts, total: projectTotal }, ...serviceRows];
    });
    const monthlyTotals = monthIndexes.map((monthIndex) =>
      projectRows.reduce((sum, { client: project }) => sum + projectMonthTotal(project, monthIndex), 0)
    );
    const total = monthlyTotals.reduce((sum, amount) => sum + amount, 0);

    rows = [
      ["Cloud", currentProvider().name],
      ["View", "Project Billing"],
      ["Range", rangeLabel],
      ["Year", state.selectedYear],
      [],
      ["Project", "Service", ...monthIndexes.map((monthIndex) => months[monthIndex]), "Total"],
      ...csvRows.map((row) => [row.project, row.service, ...row.amounts, row.total]),
      ["Total", "", ...monthlyTotals, total],
    ];
  }

  if (state.activeView === "comparison") {
    const comparison = currentDateComparison();
    if (comparison) {
      const fromLabel = dateRangeLabel(comparison.fromStart, comparison.fromEnd);
      const toLabel = dateRangeLabel(comparison.toStart, comparison.toEnd);
      const comparisonRows = dateComparisonRows().map((row) => {
        const needsReason = row.difference >= state.threshold;
        return {
          ...row,
          reason: needsReason ? reasonTemplate(row.name, row.from, row.to, { from: fromLabel, to: toLabel }) : "",
          active: needsReason ? "Review" : "",
        };
      });

      filename = `client-billing-${client.name}-${currentProvider().name}-${comparison.fromStart}-to-${comparison.toEnd}-date-comparison.csv`;
      rows = [
        ["Client", client.name],
        ["Cloud", currentProvider().name],
        ["View", "Date Cost Comparison"],
        ["From", fromLabel],
        ["To", toLabel],
        ["Imported At", comparison.importedAt || ""],
        [],
        ["Service", fromLabel, toLabel, "Difference", "Reason", "Active"],
        ...comparisonRows.map((service) => [service.name, service.from, service.to, service.difference, service.reason, service.active]),
      ];
    } else {
      const comparisonRows = services
        .map((service) => {
          const data = entryYearData(service);
          const from = data.months[state.compareFrom] || 0;
          const to = data.months[state.compareTo] || 0;
          const difference = to - from;
          const needsReason = difference >= state.threshold;
          return {
            name: service.name,
            from,
            to,
            difference,
            reason: needsReason ? data.notes[state.compareTo] || "" : "",
            active: needsReason && data.active[state.compareTo] ? "Yes" : "No",
          };
        })
        .filter((service) => service.from > 0 || service.to > 0 || service.reason);

      filename = `client-billing-${client.name}-${currentProvider().name}-${state.selectedYear}-${months[state.compareFrom]}-to-${months[state.compareTo]}.csv`;
      rows = [
        ["Client", client.name],
        ["Cloud", currentProvider().name],
        ["View", "Cost Comparison"],
        ["Year", state.selectedYear],
        ["From", comparisonMonthLabel(state.compareFrom)],
        ["To", comparisonMonthLabel(state.compareTo)],
        [],
        ["Service", comparisonMonthLabel(state.compareFrom), comparisonMonthLabel(state.compareTo), "Difference", "Reason", "Active"],
        ...comparisonRows.map((service) => [service.name, service.from, service.to, service.difference, service.reason, service.active]),
      ];
    }
  }

  if (state.activeView === "costAgent") {
    const analysis = costAgentFindings();
    const scopedProjectIds = new Set(costAgentProjectClients().map((client) => client.id));
    const reportRows = realTimeCostRows().filter((row) => scopedProjectIds.has(row.projectId));
    const previousMonth = previousMonthIndex(state.currentMonth);
    const previousYear = previousMonthYear(state.currentMonth);
    filename = `client-billing-cost-agent-${currentProvider().name}-${state.selectedYear}-${months[state.currentMonth]}.csv`;
    rows = [
      ["Cloud", currentProvider().name],
      ["View", "Cost Reduction Agent"],
      ["Current period", `${months[state.currentMonth]} ${state.selectedYear}`],
      ["Previous period", `${months[previousMonth]} ${previousYear}`],
      ["Current spend", analysis.monthTotal],
      ["Previous spend", analysis.previousTotal],
      ["Change", analysis.totalDelta],
      ["Active projects", analysis.activeProjects],
      ["Monthly budget coverage", analysis.monthlyBudgetTotal],
      [],
      ["Project real-time cost report"],
      ["Project", "Service", "Cost", "Live resources", "Status", "Evidence", "How to reduce", "Owner", "Source"],
      ...reportRows.map((row) => [row.project, row.service, row.cost, row.liveResources, row.status, row.evidence, row.action, row.owner, row.source]),
      [],
      ["Recommendations"],
      ["Type", "Priority", "Recommendation", "Problem", "Evidence used", "Why cost can increase", "How to reduce cost", "Owner", "Focus amount"],
      ...analysis.findings.map((finding) => [
        finding.type,
        finding.priority || "",
        finding.title,
        finding.detail,
        finding.evidence || "",
        finding.reason || "",
        (finding.steps || []).join(" | "),
        finding.owner || "",
        finding.impact,
      ]),
    ];
  }

  if (state.activeView === "thirdParty") {
    const vendor = currentVendor();
    const vendorRows = [];

    vendor?.accounts.forEach((account) => {
      account.items.forEach((item) => {
        const data = thirdPartyYearData(item);
        const monthValues = monthIndexes.map((monthIndex) => data.months[monthIndex]);
        const total = monthValues.reduce((sum, monthData) => sum + (monthData.amount || 0), 0);
        const details = monthValues
          .map((monthData) => [monthData.status, monthData.period].filter(Boolean).join(" "))
          .filter(Boolean)
          .join(" | ");
        if (total > 0 || details) vendorRows.push([account.name, item.name, vendor.name, ...monthValues.map((monthData) => monthData.amount || 0), total, details]);
      });
    });

    const monthlyTotals = monthIndexes.map((_, index) => vendorRows.reduce((sum, row) => sum + numberValue(row[3 + index]), 0));
    const total = monthlyTotals.reduce((sum, amount) => sum + amount, 0);
    filename = `client-billing-${vendor?.name || "third-party"}-${state.selectedYear}-${rangeFilename}.csv`;
    rows = [
      ["Vendor", vendor?.name || ""],
      ["View", "Third-party Billing"],
      ["Range", rangeLabel],
      ["Year", state.selectedYear],
      [],
      ["Account detail", "Row", "Vendor", ...monthIndexes.map((monthIndex) => months[monthIndex]), "Total", "Status / Period"],
      ...vendorRows,
      ["Total", "", "", ...monthlyTotals, total, ""],
    ];
  }

  if (!apiBase) {
    window.alert("Workbook export needs the backend. Please run npm start or use the deployed app.");
    return;
  }

  const response = await fetch(`${apiBase}/report-workbook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename,
      sheets: [{ name: `${currentProvider().name} report`, rows }],
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Workbook export failed.");
  }

  const blob = await response.blob();
  downloadBlob(filename, blob, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

function csvText(rows) {
  return rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
}

function downloadLiveBillingStatus() {
  const result = state.liveBillingStatus;
  if (!result) {
    window.alert("Run Check Live Status before downloading live billing data.");
    return;
  }

  const providers = result.providers || [];
  const liveItemRows = providers.flatMap((provider) =>
    (provider.items || []).map((item) => [
      provider.provider || "",
      item.name || "",
      item.amount || item.amountValue || "",
      item.period || provider.period || "",
      item.accountSid || "",
    ])
  );
  const filenameMonth = result.range ? `${result.range.year}-${String(result.range.month).padStart(2, "0")}` : new Date().toISOString().slice(0, 7);
  const rows = [
    ["View", "Live Third-party Billing Status"],
    ["Range", result.range ? `${result.range.start} to ${result.range.end}` : ""],
    ["Checked At", result.checkedAt || ""],
    [],
    ["Provider", "Status", "Amount / Balance", "Due Date", "Reference", "Detail"],
    ...providers.map((provider) => [
      provider.provider || "",
      provider.status || "",
      provider.amount || "",
      provider.dueDate || "",
      provider.invoiceId || "",
      provider.detail || "",
    ]),
    [],
    ["Provider", "Live account / row", "Amount", "Period", "Account SID"],
    ...liveItemRows,
  ];

  downloadFile(`client-billing-live-status-${filenameMonth}.csv`, csvText(rows), "text/csv");
}

function downloadBlob(filename, blob, type) {
  const downloadBlobValue = blob instanceof Blob ? blob : new Blob([blob], { type });
  const url = URL.createObjectURL(downloadBlobValue);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadFile(filename, content, type) {
  downloadBlob(filename, content instanceof Blob ? content : new Blob([content], { type }), type);
}

function findOrCreateService(client, serviceName, providerId = state.selectedProvider === "all" ? providerIdForClient(client) : state.selectedProvider) {
  const services = servicesForClientProvider(client, providerId);
  const normalizedName = serviceName.trim().toLowerCase();
  let service = services.find((item) => item.name.trim().toLowerCase() === normalizedName);

  if (!service) {
    service = { name: serviceName.trim(), years: {} };
    services.push(service);
  }

  return service;
}

function hasMeaningfulServiceData(service) {
  return Object.values(service.years || {}).some((data) => {
    const monthsValue = (data.months || []).some((amount) => numberValue(amount) > 0);
    const notesValue = Object.values(data.notes || {}).some(Boolean);
    const activeValue = Object.values(data.active || {}).some(Boolean);
    return monthsValue || notesValue || activeValue;
  });
}

function keepOnlyImportedAwsServices(client, importedNames, importYear, importMonth) {
  const importedNameSet = new Set(importedNames.map((name) => name.trim().toLowerCase()));
  const services = client.cloudServices?.aws || client.services || [];
  const filteredServices = services.filter(
    (service) => importedNameSet.has(service.name.trim().toLowerCase()) || hasMeaningfulServiceData(service)
  );

  if (client.cloudServices?.aws) client.cloudServices.aws = filteredServices;
  client.services = filteredServices;
}

function clearProviderImportMonth(client, providerId, importYear, importMonth) {
  const services = servicesForClientProvider(client, providerId);

  services.forEach((service) => {
    service.years[importYear] ||= { months: Array(12).fill(0), notes: {}, active: {} };
    service.years[importYear].months ||= Array(12).fill(0);
    service.years[importYear].notes ||= {};
    service.years[importYear].active ||= {};
    service.years[importYear].months[importMonth] = 0;
    if (service.years[importYear].quantities) service.years[importYear].quantities[importMonth] = 0;
    delete service.years[importYear].notes[importMonth];
    delete service.years[importYear].active[importMonth];
  });
}

function applyAwsImportData(client, data, importYear, importMonth) {
  clearProviderImportMonth(client, "aws", importYear, importMonth);
  data.services.forEach((item) => {
    const service = findOrCreateService(client, item.service, "aws");
    service.years[importYear] ||= { months: Array(12).fill(0), notes: {}, active: {} };
    service.years[importYear].months ||= Array(12).fill(0);
    service.years[importYear].notes ||= {};
    service.years[importYear].active ||= {};
    service.years[importYear].months[importMonth] = numberValue(item.amount);
  });
  keepOnlyImportedAwsServices(
    client,
    data.services.map((item) => item.service),
    importYear,
    importMonth
  );
}

function applyAzureImportData(client, data, importYear, importMonth) {
  clearProviderImportMonth(client, "azure", importYear, importMonth);
  data.services.forEach((item) => {
    const service = findOrCreateService(client, item.service, "azure");
    service.years[importYear] ||= { months: Array(12).fill(0), notes: {}, active: {}, quantities: Array(12).fill(0) };
    service.years[importYear].months ||= Array(12).fill(0);
    service.years[importYear].notes ||= {};
    service.years[importYear].active ||= {};
    service.years[importYear].quantities ||= Array(12).fill(0);
    service.years[importYear].months[importMonth] = numberValue(item.amount);
    service.years[importYear].quantities[importMonth] = numberValue(item.quantity);
  });
}

function applyGcpImportData(client, data, importYear, importMonth) {
  clearProviderImportMonth(client, "gcp", importYear, importMonth);
  data.services.forEach((item) => {
    const service = findOrCreateService(client, item.service, "gcp");
    service.years[importYear] ||= { months: Array(12).fill(0), notes: {}, active: {}, quantities: Array(12).fill(0) };
    service.years[importYear].months ||= Array(12).fill(0);
    service.years[importYear].notes ||= {};
    service.years[importYear].active ||= {};
    service.years[importYear].quantities ||= Array(12).fill(0);
    service.years[importYear].months[importMonth] = numberValue(item.amount);
    service.years[importYear].quantities[importMonth] = numberValue(item.quantity);
  });
}

// --- Hetzner: consumption-statement CSV import -----------------------------
// Hetzner has no ad hoc cost-explorer API, so costs come from the monthly
// consumption-statement CSV the user downloads and uploads here. One upload
// applies to whichever Hetzner account is currently selected in the Project
// dropdown — every row's "grouping" value gets bucketed by keyword into
// Staging / Production / Storage / Other, so the account's own Object
// Storage line (which Hetzner never ties to a Project) folds straight into
// the total without any manual per-client configuration.

// Quote-aware CSV parser (not a naive split-by-line/comma): Hetzner's own
// `condition` column embeds literal newlines and commas inside quoted
// fields (e.g. "$0.0010 per Hours, max. $0.60 per Months\nUsage: 709 Hours"),
// which a naive parser would silently miscount rows/columns on.
function parseCsvTable(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const len = text.length;

  while (i < len) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += char;
      i += 1;
      continue;
    }
    if (char === '"' && field === "") {
      // A quote only opens CSV-quoted-field mode when it's the very first
      // character of the field. Hetzner's own grouping names can contain
      // literal quote characters mid-field (e.g. Project "Bitcot Staging"),
      // and those must be preserved as text, not treated as an escape.
      inQuotes = true;
      i += 1;
      continue;
    }
    if (char === ",") {
      row.push(field);
      field = "";
      i += 1;
      continue;
    }
    if (char === "\r") {
      i += 1;
      continue;
    }
    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i += 1;
      continue;
    }
    field += char;
    i += 1;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || (r.length === 1 && r[0] !== ""));
}

function parseHetznerAmount(value) {
  const cleaned = String(value || "").replace(/[^0-9.-]/g, "");
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? amount : 0;
}

function parseHetznerCsv(text) {
  const table = parseCsvTable(text);
  if (!table.length) throw new Error("The CSV file appears to be empty.");

  const header = table[0].map((cell) => cell.trim().toLowerCase());
  const required = ["grouping", "product", "from", "until", "total"];
  const missing = required.filter((name) => !header.includes(name));
  if (missing.length) {
    throw new Error(`This doesn't look like a Hetzner consumption statement CSV — missing column(s): ${missing.join(", ")}.`);
  }

  const colIndex = (name) => header.indexOf(name);
  const groupingIdx = colIndex("grouping");
  const productIdx = colIndex("product");
  const fromIdx = colIndex("from");
  const untilIdx = colIndex("until");
  const totalIdx = colIndex("total");

  return table
    .slice(1)
    .filter((row) => row.some((cell) => cell.trim() !== ""))
    .map((row) => ({
      grouping: (row[groupingIdx] || "").trim(),
      product: (row[productIdx] || "").trim(),
      from: (row[fromIdx] || "").trim(),
      until: (row[untilIdx] || "").trim(),
      total: parseHetznerAmount(row[totalIdx]),
    }));
}

// Buckets by ENVIRONMENT keyword found in the CSV's own grouping name, not by
// product name — Hetzner's CSV groups everything into "Project X" and a
// separate account-wide "Storage" line, and the env (Staging/Production) is
// baked into the project's own name (e.g. "Stonehenge Production"). Anything
// that doesn't say staging/production/storage still counts (Other), so a
// stray project on the account never silently vanishes from the total.
function bucketForHetznerGrouping(grouping) {
  const name = String(grouping || "").toLowerCase();
  if (name.includes("storage")) return "Storage";
  if (name.includes("staging")) return "Staging";
  if (name.includes("production") || name.includes("prod")) return "Production";
  return "Other";
}

// The CSV has no explicit "billing month" header — derive it from the
// from/until date columns (majority YYYY-MM across all rows), so a
// mixed/partial file doesn't get silently misfiled under the wrong month.
function detectHetznerBillingMonth(rows) {
  const counts = new Map();
  rows.forEach((row) => {
    const key = (row.until || row.from || "").slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) return;
    counts.set(key, (counts.get(key) || 0) + 1);
  });

  let bestKey = null;
  let bestCount = 0;
  counts.forEach((count, key) => {
    if (count > bestCount) {
      bestKey = key;
      bestCount = count;
    }
  });

  if (!bestKey) return null;
  const [year, month] = bestKey.split("-").map(Number);
  return { year, monthIndex: month - 1, rowsInMonth: bestCount, totalRows: rows.length };
}

// One CSV = one account = the client currently selected in the dropdown.
// No name-matching, no per-client config — every grouping in the file gets
// summed by product total, bucketed by keyword, and written straight in.
function applyHetznerCsvToClient(csvText, client) {
  const rows = parseHetznerCsv(csvText);
  const billingMonth = detectHetznerBillingMonth(rows);
  if (!billingMonth) {
    throw new Error("Could not determine the billing month from the CSV's from/until columns.");
  }

  const groupingTotals = new Map(); // raw grouping name -> total, for the confirmation report
  const bucketTotals = { Staging: 0, Production: 0, Storage: 0, Other: 0 };

  rows.forEach((row) => {
    const grouping = row.grouping.trim() || "(ungrouped)";
    groupingTotals.set(grouping, (groupingTotals.get(grouping) || 0) + row.total);
    bucketTotals[bucketForHetznerGrouping(grouping)] += row.total;
  });

  clearProviderImportMonth(client, "hetzner", billingMonth.year, billingMonth.monthIndex);
  Object.entries(bucketTotals).forEach(([bucket, amount]) => {
    const service = findOrCreateService(client, bucket, "hetzner");
    service.years[billingMonth.year] ||= { months: Array(12).fill(0), notes: {}, active: {}, quantities: Array(12).fill(0) };
    service.years[billingMonth.year].months ||= Array(12).fill(0);
    service.years[billingMonth.year].months[billingMonth.monthIndex] = Number(amount.toFixed(2));
  });

  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return {
    billingMonth,
    total: Number(total.toFixed(2)),
    bucketTotals,
    groupings: [...groupingTotals.entries()].map(([grouping, amount]) => ({ grouping, amount: Number(amount.toFixed(2)) })),
    rowCount: rows.length,
  };
}

async function uploadHetznerCsv(file) {
  if (!file) return;

  const client = currentClient();
  if (!client || providerIdForClient(client) !== "hetzner") {
    window.alert("Select a Hetzner account from the Project dropdown before uploading.");
    return;
  }

  let text;
  try {
    text = await file.text();
  } catch (error) {
    window.alert(`Could not read the file: ${error.message}`);
    return;
  }

  let report;
  try {
    report = applyHetznerCsvToClient(text, client);
  } catch (error) {
    window.alert(error.message);
    return;
  }

  const saveResult = await saveState();
  render();

  const monthLabel = `${months[report.billingMonth.monthIndex]} ${report.billingMonth.year}`;
  const bucketLines = Object.entries(report.bucketTotals)
    .filter(([, amount]) => amount)
    .map(([bucket, amount]) => `${bucket}: ${money(amount)}`)
    .join("\n");
  const groupingLines = report.groupings.map((entry) => `${entry.grouping}: ${money(entry.amount)}`).join("\n");

  window.alert(
    `Imported ${client.name} costs for ${monthLabel} from ${report.rowCount} line items.\nTotal: ${money(report.total)}\n\nBy environment:\n${bucketLines}\n\nBy project grouping found in the CSV:\n${groupingLines}\n\nSaved to ${saveStorageLabel(saveResult)}.`
  );
}


async function fetchAwsCostsForMonth(client, importYear, importMonth, throughDay = null) {
  const params = new URLSearchParams({
    year: String(importYear),
    month: String(importMonth + 1),
  });

  if (throughDay) params.set("throughDay", String(throughDay));
  if (client.awsLinkedAccountId) params.set("linkedAccountId", client.awsLinkedAccountId);
  if (client.awsRoleArn) params.set("roleArn", client.awsRoleArn);

  const response = await fetch(`${apiBase}/aws-costs?${params.toString()}`);
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "AWS import failed.");
  return data;
}

async function fetchAzureCostsForMonth(client, importYear, importMonth, throughDay = null) {
  const params = {
    scope: client.azureScope,
    tenantId: client.azureTenantId,
    clientId: client.azureClientId,
    clientSecret: client.azureClientSecret,
    year: String(importYear),
    month: String(importMonth),
    grouping: "ServiceName",
  };

  if (throughDay) params.throughDay = String(throughDay);

  const response = await fetch(`${apiBase}/azure-costs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "Azure import failed.");
  return data;
}

async function fetchAzureCostsForDateRange(client, start, endInclusive) {
  const response = await fetch(`${apiBase}/azure-costs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      scope: client.azureScope,
      tenantId: client.azureTenantId,
      clientId: client.azureClientId,
      clientSecret: client.azureClientSecret,
      start,
      end: addDateDays(endInclusive, 1),
      grouping: "ServiceName",
    }),
  });
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "Azure date range import failed.");
  return data;
}

async function fetchGcpCostsForMonth(client, importYear, importMonth) {
  const response = await fetch(`${apiBase}/gcp-costs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      serviceAccountJson: client.gcpServiceAccountJson,
      billingProjectId: client.gcpBillingProjectId,
      costTable: client.gcpCostTable,
      projectFilter: client.gcpProjectFilter,
      year: String(importYear),
      month: String(importMonth),
    }),
  });
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "GCP import failed.");
  return data;
}

async function fetchGcpCostsForDateRange(client, start, endInclusive) {
  const response = await fetch(`${apiBase}/gcp-costs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      serviceAccountJson: client.gcpServiceAccountJson,
      billingProjectId: client.gcpBillingProjectId,
      costTable: client.gcpCostTable,
      projectFilter: client.gcpProjectFilter,
      start,
      end: addDateDays(endInclusive, 1),
    }),
  });
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "GCP date range import failed.");
  return data;
}

async function fetchAwsCostsForDateRange(client, start, endInclusive) {
  const params = new URLSearchParams({
    start,
    end: addDateDays(endInclusive, 1),
  });

  if (client.awsLinkedAccountId) params.set("linkedAccountId", client.awsLinkedAccountId);
  if (client.awsRoleArn) params.set("roleArn", client.awsRoleArn);

  const response = await fetch(`${apiBase}/aws-costs?${params.toString()}`);
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "AWS date range import failed.");
  return data;
}

function reasonTemplate(serviceName, from, to, periodLabels = null) {
  const delta = to - from;
  const normalized = serviceName.toLowerCase();
  const serviceReasons = [
    {
      match: ["elastic compute cloud", "ec2"],
      reason: "Likely drivers: more running EC2 hours, larger instance sizes, EBS/storage growth, snapshots, or related data transfer.",
    },
    {
      match: ["relational database", "rds"],
      reason: "Likely drivers: more database instance hours, storage growth, backup retention, read replicas, or increased I/O.",
    },
    {
      match: ["cloudwatch"],
      reason: "Likely drivers: higher log ingestion, retained log storage, custom metrics, alarms, dashboards, or metric streams.",
    },
    {
      match: ["simple storage service", "s3"],
      reason: "Likely drivers: higher stored GB, more requests, retrievals, replication, lifecycle transitions, or data transfer.",
    },
    {
      match: ["elastic load balancing", "load balanc"],
      reason: "Likely drivers: more load balancer hours, higher LCU/NLCU usage, more requests, more connections, or data processed.",
    },
    {
      match: ["data transfer"],
      reason: "Likely drivers: higher internet egress, cross-region traffic, NAT traffic, or inter-AZ data movement.",
    },
    {
      match: ["lambda"],
      reason: "Likely drivers: more invocations, longer execution duration, higher memory allocation, or provisioned concurrency.",
    },
    {
      match: ["nat gateway", "vpc"],
      reason: "Likely drivers: NAT Gateway hours/data processing, VPC endpoints, public IPv4 charges, or increased network traffic.",
    },
    {
      match: ["route 53"],
      reason: "Likely drivers: hosted zones, DNS query volume, health checks, resolver endpoints, or domain-related charges.",
    },
    {
      match: ["ecr", "container registry"],
      reason: "Likely drivers: more image storage, image pulls, scanning, or registry data transfer.",
    },
    {
      match: ["elasticache"],
      reason: "Likely drivers: more cache node hours, larger node types, backup storage, data transfer, or reserved capacity changes.",
    },
    {
      match: ["tax"],
      reason: "Tax increased because taxable AWS usage increased for this billing period.",
    },
    {
      match: ["waf"],
      reason: "Likely drivers: more web ACL/rule usage, higher request volume, bot control, managed rule groups, or CAPTCHA/challenge usage.",
    },
    {
      match: ["simple email service", "ses"],
      reason: "Likely drivers: more emails sent, dedicated IP usage, deliverability features, or higher data transfer.",
    },
  ];

  const matched = serviceReasons.find((item) => item.match.some((keyword) => normalized.includes(keyword)));
  const reason = matched?.reason || "Likely drivers: higher usage, new resources, more requests, storage growth, or increased data transfer for this service.";
  const fromLabel = periodLabels?.from || comparisonMonthLabel(state.compareFrom);
  const toLabel = periodLabels?.to || comparisonMonthLabel(state.compareTo);
  return `${serviceName} increased by ${money(delta)} from ${money(from)} to ${money(to)} between ${fromLabel} and ${toLabel}. ${reason}`;
}

async function reasonForServiceIncrease(serviceName, from, to, periodLabels = null) {
  const providerId = currentProvider().id;
  if (apiBase && ["azure", "gcp"].includes(providerId)) {
    const service = currentServices().find((item) => item.name === serviceName);
    const yearData = service ? entryYearData(service) : null;
    const fromQuantity = yearData?.quantities?.[state.compareFrom] || 0;
    const toQuantity = yearData?.quantities?.[state.compareTo] || 0;
    const response = await fetch(`${apiBase}/delta-reasoning`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: providerId,
        serviceName,
        from,
        to,
        fromQuantity,
        toQuantity,
        quantity: toQuantity || fromQuantity || null,
        periodLabels,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.reason) return `${serviceName} increased by ${money(to - from)} from ${money(from)} to ${money(to)} between ${periodLabels?.from || comparisonMonthLabel(state.compareFrom)} and ${periodLabels?.to || comparisonMonthLabel(state.compareTo)}. ${data.reason}`;
  }

  return reasonTemplate(serviceName, from, to, periodLabels);
}

async function autoFillIncreaseReasons({ silent = false, deferSave = false } = {}) {
  const services = currentServices();
  let updated = 0;
  let cleared = 0;

  for (const service of services) {
    const data = entryYearData(service);
    const from = data.months[state.compareFrom] || 0;
    const to = data.months[state.compareTo] || 0;
    const delta = to - from;

    if (delta >= state.threshold) {
      try {
        data.notes[state.compareTo] = await reasonForServiceIncrease(service.name, from, to);
      } catch (error) {
        console.warn(`Delta reasoning failed for ${service.name}: ${error.message}`);
        data.notes[state.compareTo] = reasonTemplate(service.name, from, to);
      }
      updated += 1;
    } else if (delta < state.threshold && (data.notes[state.compareTo] || data.active[state.compareTo])) {
      delete data.notes[state.compareTo];
      delete data.active[state.compareTo];
      cleared += 1;
    }
  }

  if ((updated > 0 || cleared > 0) && !deferSave) {
    await saveState();
    render();
  }

  if (!silent) {
    window.alert(updated ? `Added ${updated} automatic reason${updated === 1 ? "" : "s"}.` : "No missing reasons for increases above the threshold.");
  }

  return updated + cleared;
}

function autoFillComparisonReasons() {
  return autoFillIncreaseReasons({ silent: true });
}

function todayImportDate() {
  return new Date().toISOString().slice(0, 10);
}

function isCurrentBillingMonth(importYear = state.selectedYear, importMonth = state.currentMonth) {
  const today = new Date();
  return Number(importYear) === today.getFullYear() && Number(importMonth) === today.getMonth();
}

function projectMonthImportKey(client, importYear = state.selectedYear, importMonth = state.currentMonth, refreshExisting = false) {
  const refreshKey = refreshExisting ? `refresh:${todayImportDate()}` : "missing";
  return `${client?.id || ""}:${importYear}:${importMonth}:${refreshKey}`;
}

function projectHasAwsImportConfig(client) {
  return Boolean(client?.awsLinkedAccountId || client?.awsRoleArn);
}

function projectHasMonthCost(client, importMonth = state.currentMonth) {
  return projectMonthTotal(client, importMonth) > 0;
}

function autoImportSelectedProjectMonth() {
  if (state.activeView === "comparison") {
    autoImportAwsComparison();
    return;
  }

  importMissingAwsProjectMonths({ automatic: true });
}

async function importProjectMonth(projectId) {
  const client = state.clients.find((item) => item.id === projectId);
  if (!client) return;

  state.selectedClientId = client.id;
  state.awsDateComparison = null;
  automaticMonthImportKeys.delete(projectMonthImportKey(client));
  automaticMonthImportKeys.delete(projectMonthImportKey(client, state.selectedYear, state.currentMonth, true));

  if (!apiBase) {
    window.alert("AWS import needs the backend. Please run npm start or use the deployed app.");
    return;
  }

  const originalText = els.importAwsBtn.textContent;
  els.importAwsBtn.disabled = true;
  els.importAwsBtn.textContent = `Importing ${client.name}...`;

  try {
    const result = await importAwsMonthForClient(client, state.selectedYear, state.currentMonth, { replaceExisting: true });
    if (result.imported) {
      const saveResult = await saveState();
      render();
      window.alert(`Imported ${result.services} AWS service rows for ${client.name}. Total: ${money(result.total)}. Saved to ${saveStorageLabel(saveResult)}.`);
    }
  } catch (error) {
    window.alert(error.message);
  } finally {
    els.importAwsBtn.disabled = false;
    els.importAwsBtn.textContent = originalText;
  }
}

async function importAwsMonthForClient(client, importYear, importMonth, { automatic = false, replaceExisting = false } = {}) {
  if (!projectHasAwsImportConfig(client)) {
    if (!automatic) window.alert(`Add the AWS linked account ID or role ARN before importing ${client.name}.`);
    return { imported: false, skipped: true };
  }

  const existingTotal = projectMonthTotal(client, importMonth);
  if (existingTotal > 0 && !replaceExisting) return { imported: false, skipped: true };

  if (existingTotal > 0 && replaceExisting && !automatic) {
    const confirmed = window.confirm(
      `Import AWS costs for ${client.name} ${months[importMonth]} ${importYear}? Existing values for this whole month will be replaced with the latest AWS result.`
    );
    if (!confirmed) return { imported: false, skipped: true };
  }

  const data = await fetchAwsCostsForMonth(client, importYear, importMonth);
  applyAwsImportData(client, data, importYear, importMonth);

  return {
    imported: true,
    services: data.services.length,
    total: data.total,
  };
}

async function importAzureMonthForClient(client, importYear, importMonth, { automatic = false, replaceExisting = false } = {}) {
  if (!client.azureScope || !client.azureTenantId || !client.azureClientId || !client.azureClientSecret) {
    if (!automatic) window.alert(`Add the Azure billing scope, tenant ID, client ID, and client secret before importing ${client.name}.`);
    return { imported: false, skipped: true };
  }

  const existingTotal = projectMonthTotal(client, importMonth);
  if (existingTotal > 0 && !replaceExisting) return { imported: false, skipped: true };

  if (existingTotal > 0 && replaceExisting && !automatic) {
    const confirmed = window.confirm(
      `Import Azure costs for ${client.name} ${months[importMonth]} ${importYear}? Existing values for this whole month will be replaced with the latest Azure result.`
    );
    if (!confirmed) return { imported: false, skipped: true };
  }

  const data = await fetchAzureCostsForMonth(client, importYear, importMonth);
  applyAzureImportData(client, data, importYear, importMonth);

  return {
    imported: true,
    services: data.services.length,
    total: data.total,
  };
}

async function importAzureComparisonBilling({ automatic = false } = {}) {
  if (!apiBase) {
    if (!automatic) window.alert("Azure import needs the backend. Please run npm start or use the deployed app.");
    return;
  }

  const client = currentClient();
  if (!syncAzureProjectFields({ showErrors: !automatic })) return;

  if (state.dateCompare.fromEnd < state.dateCompare.fromStart || state.dateCompare.toEnd < state.dateCompare.toStart) {
    if (!automatic) window.alert("Choose valid older and newer months for comparison.");
    return;
  }

  const originalText = els.importAwsBtn.textContent;
  els.importAwsBtn.disabled = true;
  els.importAwsBtn.textContent = "Importing...";

  try {
    const [fromData, toData] = await Promise.all([
      fetchAzureCostsForDateRange(client, state.dateCompare.fromStart, state.dateCompare.fromEnd),
      fetchAzureCostsForDateRange(client, state.dateCompare.toStart, state.dateCompare.toEnd),
    ]);

    state.awsDateComparison = {
      clientId: client.id,
      providerId: state.selectedProvider,
      fromStart: state.dateCompare.fromStart,
      fromEnd: state.dateCompare.fromEnd,
      toStart: state.dateCompare.toStart,
      toEnd: state.dateCompare.toEnd,
      fromServices: fromData.services,
      toServices: toData.services,
      fromTotal: fromData.total,
      toTotal: toData.total,
      importedAt: new Date().toISOString(),
    };
    const saveResult = await saveState();
    render();

    if (!automatic) {
      window.alert(
        `Imported Azure date comparison costs.\n${dateRangeLabel(state.dateCompare.fromStart, state.dateCompare.fromEnd)}: ${money(
          fromData.total
        )}\n${dateRangeLabel(state.dateCompare.toStart, state.dateCompare.toEnd)}: ${money(toData.total)}\nSaved to ${saveStorageLabel(saveResult)}.`
      );
    }
  } catch (error) {
    if (automatic) {
      console.warn(`Automatic Azure comparison import failed: ${error.message}`);
    } else {
      window.alert(error.message);
    }
  } finally {
    els.importAwsBtn.disabled = false;
    els.importAwsBtn.textContent = originalText;
  }
}

async function importGcpMonthForClient(client, importYear, importMonth, { automatic = false, replaceExisting = false } = {}) {
  if (!client.gcpBillingProjectId || !client.gcpCostTable || !client.gcpServiceAccountJson) {
    if (!automatic) window.alert(`Add the GCP billing project ID, cost export table, and service account JSON before importing ${client.name}.`);
    return { imported: false, skipped: true };
  }

  const existingTotal = projectMonthTotal(client, importMonth);
  if (existingTotal > 0 && !replaceExisting) return { imported: false, skipped: true };

  if (existingTotal > 0 && replaceExisting && !automatic) {
    const confirmed = window.confirm(
      `Import GCP costs for ${client.name} ${months[importMonth]} ${importYear}? Existing values for this whole month will be replaced with the latest GCP result.`
    );
    if (!confirmed) return { imported: false, skipped: true };
  }

  const data = await fetchGcpCostsForMonth(client, importYear, importMonth);
  applyGcpImportData(client, data, importYear, importMonth);

  return {
    imported: true,
    services: data.services.length,
    total: data.total,
  };
}

async function importGcpComparisonBilling({ automatic = false } = {}) {
  if (!apiBase) {
    if (!automatic) window.alert("GCP import needs the backend. Please run npm start or use the deployed app.");
    return;
  }

  const client = currentClient();
  if (!syncGcpProjectFields({ showErrors: !automatic })) return;

  if (state.dateCompare.fromEnd < state.dateCompare.fromStart || state.dateCompare.toEnd < state.dateCompare.toStart) {
    if (!automatic) window.alert("Choose valid older and newer months for comparison.");
    return;
  }

  const originalText = els.importAwsBtn.textContent;
  els.importAwsBtn.disabled = true;
  els.importAwsBtn.textContent = "Importing...";

  try {
    const [fromData, toData] = await Promise.all([
      fetchGcpCostsForDateRange(client, state.dateCompare.fromStart, state.dateCompare.fromEnd),
      fetchGcpCostsForDateRange(client, state.dateCompare.toStart, state.dateCompare.toEnd),
    ]);

    state.awsDateComparison = {
      clientId: client.id,
      providerId: state.selectedProvider,
      fromStart: state.dateCompare.fromStart,
      fromEnd: state.dateCompare.fromEnd,
      toStart: state.dateCompare.toStart,
      toEnd: state.dateCompare.toEnd,
      fromServices: fromData.services,
      toServices: toData.services,
      fromTotal: fromData.total,
      toTotal: toData.total,
      importedAt: new Date().toISOString(),
    };
    const saveResult = await saveState();
    render();

    if (!automatic) {
      window.alert(
        `Imported GCP date comparison costs.\n${dateRangeLabel(state.dateCompare.fromStart, state.dateCompare.fromEnd)}: ${money(
          fromData.total
        )}\n${dateRangeLabel(state.dateCompare.toStart, state.dateCompare.toEnd)}: ${money(toData.total)}\nSaved to ${saveStorageLabel(saveResult)}.`
      );
    }
  } catch (error) {
    if (automatic) {
      console.warn(`Automatic GCP comparison import failed: ${error.message}`);
    } else {
      window.alert(error.message);
    }
  } finally {
    els.importAwsBtn.disabled = false;
    els.importAwsBtn.textContent = originalText;
  }
}

async function importCloudBilling({ automatic = false } = {}) {
  const providerId = currentProvider().id;
  if (providerId === "azure") {
    if (state.activeView === "comparison") {
      await importAzureComparisonBilling({ automatic });
      return;
    }
    const client = currentClient();
    if (!syncAzureProjectFields({ showErrors: true })) return;
    const result = await importAzureMonthForClient(client, state.selectedYear, state.currentMonth, { automatic, replaceExisting: true });
    if (result.imported) {
      const saveResult = await saveState();
      render();
      if (!automatic) {
        window.alert(`Imported ${result.services} Azure service rows for ${client.name}. Total: ${money(result.total)}. Saved to ${saveStorageLabel(saveResult)}.`);
      }
    }
    return;
  }

  if (providerId === "gcp") {
    if (state.activeView === "comparison") {
      await importGcpComparisonBilling({ automatic });
      return;
    }
    const client = currentClient();
    if (!syncGcpProjectFields({ showErrors: true })) return;
    const result = await importGcpMonthForClient(client, state.selectedYear, state.currentMonth, { automatic, replaceExisting: true });
    if (result.imported) {
      const saveResult = await saveState();
      render();
      if (!automatic) {
        window.alert(`Imported ${result.services} GCP service rows for ${client.name}. Total: ${money(result.total)}. Saved to ${saveStorageLabel(saveResult)}.`);
      }
    }
    return;
  }

  await importAwsBilling({ automatic });
}

async function importMissingAwsProjectMonths({ automatic = false, quietWhenEmpty = false } = {}) {
  if (state.activeView !== "services" || (state.selectedProvider !== "aws" && state.selectedProvider !== "all")) return false;

  if (!apiBase) {
    if (!automatic) window.alert("AWS import needs the backend. Please run npm start or use the deployed app.");
    return false;
  }

  if (automatic && automaticMonthImportRunning) return false;

  const importYear = state.selectedYear;
  const importMonth = state.currentMonth;
  const refreshExisting = isCurrentBillingMonth(importYear, importMonth) || !automatic;
  const projects = providerClients().filter((client) => {
    if (providerIdForClient(client) !== "aws") return false;
    const importKey = projectMonthImportKey(client, importYear, importMonth, refreshExisting);
    const needsImport = refreshExisting || !projectHasMonthCost(client, importMonth);
    return projectHasAwsImportConfig(client) && needsImport && !automaticMonthImportKeys.has(importKey);
  });

  if (!projects.length) {
    if (!automatic && !quietWhenEmpty) window.alert(`No ${months[importMonth]} AWS costs need importing for projects with AWS import settings.`);
    return false;
  }

  if (!automatic) {
    const actionLabel = refreshExisting ? "Refresh" : "Import missing";
    const confirmed = window.confirm(`${actionLabel} ${months[importMonth]} ${importYear} AWS costs for ${projects.length} project${projects.length === 1 ? "" : "s"}?`);
    if (!confirmed) return false;
  }

  const originalText = els.importAwsBtn.textContent;
  automaticMonthImportRunning = true;
  els.importAwsBtn.disabled = true;
  els.importAwsBtn.textContent = `Importing ${projects.length}...`;

  let imported = 0;
  let serviceRows = 0;
  let total = 0;
  const failed = [];

  try {
    for (const client of projects) {
      const importKey = projectMonthImportKey(client, importYear, importMonth, refreshExisting);
      automaticMonthImportKeys.add(importKey);

      try {
        const result = await importAwsMonthForClient(client, importYear, importMonth, { automatic: true, replaceExisting: refreshExisting });
        if (result.imported) {
          imported += 1;
          serviceRows += result.services;
          total += numberValue(result.total);
        }
      } catch (error) {
        failed.push(`${client.name}: ${error.message}`);
      }
    }

    if (state.compareTo === importMonth && state.selectedYear === importYear) await autoFillIncreaseReasons({ silent: true, deferSave: true });
    const saveResult = await saveState();
    render();

    if (!automatic) {
      const failureText = failed.length ? `\n\nFailed:\n${failed.join("\n")}` : "";
      const importedLabel = refreshExisting ? "Refreshed" : "Imported missing AWS costs for";
      window.alert(
        `${importedLabel} ${imported} project${imported === 1 ? "" : "s"} (${serviceRows} service rows). Total: ${money(
          total
        )}. Saved to ${saveStorageLabel(saveResult)}.${failureText}`
      );
    } else if (imported > 0) {
      const importedLabel = refreshExisting ? "Refreshed" : "Imported missing AWS costs for";
      console.info(`${importedLabel} ${imported} project${imported === 1 ? "" : "s"} in ${months[importMonth]} ${importYear}.`);
    }
  } finally {
    automaticMonthImportRunning = false;
    els.importAwsBtn.disabled = !isCurrentClientAws();
    els.importAwsBtn.textContent = originalText;
  }

  return true;
}

async function importAwsComparisonBilling({ automatic = false } = {}) {
  if (!isCurrentClientAws()) {
    if (!automatic) window.alert("AWS import is available only for AWS projects.");
    return;
  }

  if (!apiBase) {
    if (!automatic) window.alert("AWS import needs the backend. Please run npm start or use the deployed app.");
    return;
  }

  const client = currentClient();
  if (!syncAwsProjectFields({ showErrors: !automatic })) return;
  if (!canImportAwsForProject({ automatic })) return;

  if (state.dateCompare.fromEnd < state.dateCompare.fromStart || state.dateCompare.toEnd < state.dateCompare.toStart) {
    if (!automatic) window.alert("Choose valid older and newer months for comparison.");
    return;
  }

  const originalText = els.importAwsBtn.textContent;
  els.importAwsBtn.disabled = true;
  els.importAwsBtn.textContent = "Importing...";

  try {
    const [fromData, toData] = await Promise.all([
      fetchAwsCostsForDateRange(client, state.dateCompare.fromStart, state.dateCompare.fromEnd),
      fetchAwsCostsForDateRange(client, state.dateCompare.toStart, state.dateCompare.toEnd),
    ]);

    state.awsDateComparison = {
      clientId: client.id,
      providerId: state.selectedProvider,
      fromStart: state.dateCompare.fromStart,
      fromEnd: state.dateCompare.fromEnd,
      toStart: state.dateCompare.toStart,
      toEnd: state.dateCompare.toEnd,
      fromServices: fromData.services,
      toServices: toData.services,
      fromTotal: fromData.total,
      toTotal: toData.total,
      importedAt: new Date().toISOString(),
    };
    const saveResult = await saveState();
    render();

    if (!automatic) {
      window.alert(
        `Imported AWS date comparison costs.\n${dateRangeLabel(state.dateCompare.fromStart, state.dateCompare.fromEnd)}: ${money(
          fromData.total
        )}\n${dateRangeLabel(state.dateCompare.toStart, state.dateCompare.toEnd)}: ${money(toData.total)}\nSaved to ${saveStorageLabel(saveResult)}.`
      );
    }
  } catch (error) {
    if (automatic) {
      console.warn(`Automatic AWS comparison import failed: ${error.message}`);
    } else {
      window.alert(error.message);
    }
  } finally {
    els.importAwsBtn.disabled = false;
    els.importAwsBtn.textContent = originalText;
  }
}

async function importAwsBilling({ automatic = false } = {}) {
  if (currentProvider().id === "azure") {
    await importCloudBilling({ automatic });
    return;
  }

  if (state.activeView === "comparison") {
    await importAwsComparisonBilling({ automatic });
    return;
  }

  if (!isCurrentClientAws()) {
    if (!automatic) window.alert("AWS import is available only for AWS projects.");
    return;
  }

  if (!apiBase) {
    if (!automatic) window.alert("AWS import needs the backend. Please run npm start or use the deployed app.");
    return;
  }

  if (await importMissingAwsProjectMonths({ automatic, quietWhenEmpty: true })) return;

  const client = currentClient();
  if (!syncAwsProjectFields({ showErrors: true })) return;
  if (!canImportAwsForProject({ automatic })) return;

  const importMonth = state.currentMonth;
  const importYear = state.selectedYear;
  const existingTotal = currentServices().reduce((sum, service) => {
    service.years[importYear] ||= { months: Array(12).fill(0), notes: {}, active: {} };
    service.years[importYear].months ||= Array(12).fill(0);
    return sum + numberValue(service.years[importYear].months[importMonth]);
  }, 0);

  if (automatic && existingTotal > 0) return;

  if (existingTotal > 0) {
    const confirmed = window.confirm(
      `Import AWS costs for ${months[importMonth]} ${importYear}? Existing values for this whole month will be replaced with the latest AWS result.`
    );
    if (!confirmed) return;
  }

  const originalText = els.importAwsBtn.textContent;
  els.importAwsBtn.disabled = true;
  els.importAwsBtn.textContent = "Importing...";

  try {
    const data = await fetchAwsCostsForMonth(client, importYear, importMonth);
    applyAwsImportData(client, data, importYear, importMonth);

    if (state.compareTo === importMonth && state.selectedYear === importYear) await autoFillIncreaseReasons({ silent: true, deferSave: true });
    const saveResult = await saveState();
    render();
    if (automatic) {
      console.info(`Imported ${data.services.length} AWS service rows for ${months[importMonth]} ${importYear}. Saved to ${saveStorageLabel(saveResult)}.`);
    } else {
      window.alert(`Imported ${data.services.length} AWS service rows. Total: ${money(data.total)}. Saved to ${saveStorageLabel(saveResult)}.`);
    }
  } catch (error) {
    window.alert(automatic ? `Automatic AWS import failed: ${error.message}` : error.message);
  } finally {
    els.importAwsBtn.disabled = false;
    els.importAwsBtn.textContent = originalText;
  }
}

async function checkLiveBillingStatus() {
  if (!apiBase) {
    window.alert("Live billing status needs the backend API. Run npm start and open http://localhost:3000.");
    return;
  }

  els.checkLiveBillingBtn.disabled = true;
  els.checkLiveBillingBtn.textContent = "Checking...";
  els.liveBillingStatus.innerHTML = `<div class="live-status-empty">Checking live provider billing APIs...</div>`;

  try {
    const params = new URLSearchParams({
      year: String(state.selectedYear),
      month: String(state.currentMonth + 1),
    });
    const response = await fetch(`${apiBase}/third-party-status?${params.toString()}`);
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not check live billing status.");
    state.liveBillingStatus = result;
    const appliedLiveAmount = applyLiveAmountToSelectedVendor(result);
    await saveState();
    if (appliedLiveAmount) {
      render();
    } else {
      renderLiveBillingStatus();
    }
  } catch (error) {
    state.liveBillingStatus = {
      checkedAt: new Date().toISOString(),
      range: null,
      providers: [{ provider: "Live check", status: "Error", detail: error.message }],
    };
    renderLiveBillingStatus();
  } finally {
    els.checkLiveBillingBtn.disabled = !apiBase;
    els.checkLiveBillingBtn.textContent = "Check Live Status";
  }
}

async function checkCostAgentAiStatus() {
  const response = await fetch(`${apiBase}/cost-agent-analysis`);
  const status = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(status.error || "Could not check Cost Agent AI configuration.");
  return status;
}

function costAgentRunKey(project = selectedCostAgentProject()) {
  return [state.selectedProvider, project?.id || "", state.selectedYear, state.currentMonth].join(":");
}

function hasCurrentCostAgentData(project = selectedCostAgentProject()) {
  const audit = state.awsResourceAudit;
  return Boolean(
    project &&
      audit?.providerId === state.selectedProvider &&
      audit.reviewYear === state.selectedYear &&
      audit.reviewMonth === state.currentMonth &&
      (audit.projects || []).some((auditProject) => auditProject.projectId === project.id)
  );
}

async function runAwsResourceAuditFromAgent({ automatic = false, force = false } = {}) {
  if (!apiBase) {
    if (!automatic) window.alert("Cost Agent needs the backend API. Run npm start or use the deployed app.");
    return;
  }

  const selectedProject = selectedCostAgentProject();
  if (!selectedProject) {
    if (!automatic) window.alert("Select a project before running the Cost Agent.");
    return;
  }

  if (providerIdForClient(selectedProject) !== "aws") {
    if (!automatic) window.alert("Cost Agent live checks are available only for AWS projects.");
    return;
  }

  if (!force && hasCurrentCostAgentData(selectedProject)) {
    renderCostAgentBoard();
    return;
  }

  const billingProjects = projectHasAwsImportConfig(selectedProject) ? [selectedProject] : [];
  const auditProjects = selectedProject.awsRoleArn ? [selectedProject] : [];
  if (!billingProjects.length) {
    if (!automatic) window.alert(`Add an AWS linked account ID or role ARN to ${selectedProject.name} before running the Cost Agent.`);
    return;
  }

  const aiStatus = await checkCostAgentAiStatus().catch((error) => ({ configured: false, error: error.message }));

  if (!automatic) {
    const confirmed = window.confirm(
      `Refresh the Cost Agent for ${selectedProject.name}${aiStatus.configured ? ` using ${aiStatus.provider}${aiStatus.model ? ` (${aiStatus.model})` : ""}` : ""}? It will refresh ${months[state.currentMonth]} ${state.selectedYear}, then check live AWS resources${auditProjects.length ? "." : " when a project role ARN is saved."}${aiStatus.configured ? "" : " AI enrichment is not configured, so the result will use live AWS evidence and rule-based recommendations."}`
    );
    if (!confirmed) return;
  }

  const originalText = els.runAwsAuditBtn.textContent;
  els.runAwsAuditBtn.disabled = true;
  els.runAwsAuditBtn.textContent = automatic ? "Auto checking..." : "Checking costs...";

  const audit = {
    providerId: "aws",
    reviewYear: state.selectedYear,
    reviewMonth: state.currentMonth,
    projectId: selectedProject.id,
    checkedAt: new Date().toISOString(),
    projects: [],
  };
  const failures = [];
  let refreshedMonths = 0;

  try {
    for (const project of billingProjects) {
      try {
        const result = await importAwsMonthForClient(project, state.selectedYear, state.currentMonth, {
          automatic: true,
          replaceExisting: true,
        });
        if (result.imported) refreshedMonths += 1;
      } catch (error) {
        failures.push(`${project.name} ${months[state.currentMonth]} ${state.selectedYear}: ${error.message}`);
      }
    }

    els.runAwsAuditBtn.textContent = "Refreshing AWS...";
    for (const project of auditProjects) {
      try {
        const params = new URLSearchParams({ roleArn: project.awsRoleArn });
        const response = await fetch(`${apiBase}/aws-resource-audit?${params.toString()}`);
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || `Live audit failed for ${project.name}.`);
        audit.projects.push({
          projectId: project.id,
          projectName: project.name,
          region: result.region || "",
          checkedAt: result.checkedAt || new Date().toISOString(),
          counts: result.counts || {},
          auditScope: result.auditScope || [],
          resources: result.resources || {},
          serviceSummaries: result.serviceSummaries || [],
          findings: result.findings || [],
          errors: result.errors || [],
        });
        const auditProject = audit.projects[audit.projects.length - 1];
        const billingServices = servicesForClient(project)
          .map((service) => ({
            service: service.name,
            cost: serviceMonthAmount(service, state.currentMonth),
          }))
          .filter((service) => service.cost > 0);
        if (aiStatus.configured) {
          try {
            const analysisResponse = await fetch(`${apiBase}/cost-agent-analysis`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                project: project.name,
                period: `${months[state.currentMonth]} ${state.selectedYear}`,
                billingServices,
                liveAudit: {
                  region: auditProject.region,
                  auditScope: auditProject.auditScope,
                  counts: auditProject.counts,
                  resources: auditProject.resources,
                  serviceSummaries: auditProject.serviceSummaries,
                  findings: auditProject.findings,
                  errors: auditProject.errors,
                },
              }),
            });
            const analysis = await analysisResponse.json().catch(() => ({}));
            if (!analysisResponse.ok) throw new Error(analysis.error || `AI analysis failed for ${project.name}.`);
            auditProject.aiAnalysis = analysis;
          } catch (error) {
            auditProject.aiAnalysis = {
              configured: true,
              provider: aiStatus.provider || "AI",
              model: aiStatus.model || "",
              summary: `AI enrichment failed: ${error.message}`,
              findings: [],
            };
            failures.push(`${project.name} AI analysis: ${error.message}`);
          }
        } else {
          auditProject.aiAnalysis = {
            configured: false,
            provider: "",
            model: "",
            summary: aiStatus.error ? `AI enrichment not available: ${aiStatus.error}` : "AI enrichment not configured; live AWS inventory and rule-based recommendations are shown.",
            findings: [],
          };
        }
      } catch (error) {
        failures.push(`${project.name} live check: ${error.message}`);
      }
    }

    state.awsResourceAudit = audit;
    const saveResult = await saveState();
    render();
    const findingCount = audit.projects.reduce((sum, project) => sum + (project.findings?.length || 0), 0);
    const billingActionCount = costAgentProjectSummaries(realTimeCostRows()).reduce(
      (sum, project) => sum + project.billedServiceCount,
      0
    );
    if (!automatic) {
      window.alert(
        `Cost Agent completed for ${selectedProject.name} ${months[state.currentMonth]} ${state.selectedYear}.\nRefreshed ${refreshedMonths} project${refreshedMonths === 1 ? "" : "s"}.\nChecked ${billingActionCount} billed service${billingActionCount === 1 ? "" : "s"} and found ${findingCount} live AWS issue${findingCount === 1 ? "" : "s"}.${failures.length ? `\n${failures.length} check${failures.length === 1 ? "" : "s"} failed; open the browser console for details.` : ""}\nSaved to ${saveStorageLabel(saveResult)}.`
      );
    }
    failures.forEach((failure) => console.warn(failure));
  } catch (error) {
    if (automatic) {
      console.warn(`Automatic Cost Agent check failed: ${error.message}`);
    } else {
      window.alert(error.message);
    }
  } finally {
    els.runAwsAuditBtn.disabled = !apiBase;
    els.runAwsAuditBtn.textContent = originalText;
  }
}

async function autoRunCostAgentIfNeeded() {
  if (!canRunAwsCostAgent() || !apiBase || automaticCostAgentRunning) return;
  const project = selectedCostAgentProject();
  if (!project || !projectHasAwsImportConfig(project) || hasCurrentCostAgentData(project)) return;

  const runKey = costAgentRunKey(project);
  if (automaticCostAgentKeys.has(runKey)) return;
  automaticCostAgentKeys.add(runKey);

  automaticCostAgentRunning = true;
  try {
    await runAwsResourceAuditFromAgent({ automatic: true });
  } finally {
    automaticCostAgentRunning = false;
  }
}

function comparisonImportKey(client = currentClient()) {
  return [
    client?.id || "",
    state.selectedProvider,
    state.dateCompare.fromStart,
    state.dateCompare.fromEnd,
    state.dateCompare.toStart,
    state.dateCompare.toEnd,
  ].join(":");
}

function hasCurrentComparisonData() {
  const comparison = currentDateComparison();
  if (!comparison) return false;

  return (
    comparison.fromStart === state.dateCompare.fromStart &&
    comparison.fromEnd === state.dateCompare.fromEnd &&
    comparison.toStart === state.dateCompare.toStart &&
    comparison.toEnd === state.dateCompare.toEnd
  );
}

async function autoImportAwsComparison() {
  if (state.activeView !== "comparison" || !isCurrentClientAws() || !apiBase) return;
  if (automaticComparisonImportRunning || hasCurrentComparisonData()) return;

  const client = currentClient();
  if (!projectHasAwsImportConfig(client)) return;
  if (state.dateCompare.fromEnd < state.dateCompare.fromStart || state.dateCompare.toEnd < state.dateCompare.toStart) return;

  const importKey = comparisonImportKey(client);
  if (automaticComparisonImportKeys.has(importKey)) return;
  automaticComparisonImportKeys.add(importKey);

  automaticComparisonImportRunning = true;
  try {
    await importAwsComparisonBilling({ automatic: true });
  } finally {
    automaticComparisonImportRunning = false;
  }
}

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    state.activeView = tab.dataset.view;
    if (state.activeView === "comparison") selectComparisonProjectWithData();
    saveState();
    render();
    autoImportSelectedProjectMonth();
    autoRunCostAgentIfNeeded();
  });
});

document.addEventListener("click", (event) => {
  const clientFilterButton = event.target.closest("[data-client-filter]");
  if (clientFilterButton) {
    state.overviewClientFilter = clientFilterButton.dataset.clientFilter;
    saveState();
    renderOverviewBoard();
    return;
  }

  const costAgentProject = event.target.closest("[data-agent-project]");
  if (costAgentProject) {
    state.selectedCostAgentProjectId =
      state.selectedCostAgentProjectId === costAgentProject.dataset.agentProject ? "" : costAgentProject.dataset.agentProject;
    saveState();
    renderCostAgentBoard();
    return;
  }

  const importProjectButton = event.target.closest("[data-import-project]");
  if (importProjectButton) {
    event.stopPropagation();
    importProjectMonth(importProjectButton.dataset.importProject);
    return;
  }

  const projectRow = event.target.closest("[data-project-toggle]");
  if (!projectRow) return;

  const projectId = projectRow.dataset.projectToggle;
  const expanded = new Set(state.expandedProjectIds || []);
  if (expanded.has(projectId)) {
    expanded.delete(projectId);
  } else {
    expanded.add(projectId);
  }
  state.expandedProjectIds = Array.from(expanded);
  state.selectedClientId = projectId;
  state.awsDateComparison = null;
  saveState();
  render();
  autoImportSelectedProjectMonth();
});

els.clientSelect.addEventListener("change", (event) => {
  syncAwsProjectFields();
  state.selectedClientId = event.target.value;
  state.awsDateComparison = null;
  saveState();
  render();
  autoImportSelectedProjectMonth();
});

els.exportProjectSelect.addEventListener("change", (event) => {
  state.exportProjectId = event.target.value;
  if (state.activeView === "costAgent") {
    state.selectedClientId = event.target.value;
    state.selectedCostAgentProjectId = event.target.value;
  }
  saveState();
  render();
  autoRunCostAgentIfNeeded();
});

els.providerSelect.addEventListener("change", (event) => {
  state.selectedProvider = event.target.value;
  state.exportProjectId = "all";
  ensureSelectedProviderClient();
  state.awsDateComparison = null;
  saveState();
  render();
  autoImportSelectedProjectMonth();
  autoRunCostAgentIfNeeded();
});

els.awsAccountInput.addEventListener("change", (event) => {
  if (syncAwsProjectFields({ showErrors: true })) saveState();
});

els.hetznerUploadBtn.addEventListener("click", () => {
  els.hetznerCsvFileInput.click();
});

els.hetznerCsvFileInput.addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  await uploadHetznerCsv(file);
  event.target.value = ""; // allow re-uploading the same filename
});

els.awsRoleArnInput.addEventListener("change", (event) => {
  if (syncAwsProjectFields({ showErrors: true })) saveState();
});

els.dailyBudgetInput.addEventListener("change", () => {
  if (syncAwsProjectFields({ showErrors: true })) saveState();
});

els.monthlyBudgetInput.addEventListener("change", () => {
  if (syncAwsProjectFields({ showErrors: true })) saveState();
});

els.yearSelect.addEventListener("change", (event) => {
  state.selectedYear = Number(event.target.value);
  syncDateCompareFromMonths();
  saveState();
  render();
  autoImportSelectedProjectMonth();
  autoRunCostAgentIfNeeded();
});

els.thresholdInput.addEventListener("change", async (event) => {
  state.threshold = numberValue(event.target.value);
  state.thresholdUpdated = true;
  await autoFillComparisonReasons();
  await saveState();
  render();
});

els.currentMonthSelect.addEventListener("change", (event) => {
  state.currentMonth = Number(event.target.value);
  saveState();
  render();
  autoImportSelectedProjectMonth();
});

els.costAgentMonthSelect.addEventListener("change", (event) => {
  state.currentMonth = Number(event.target.value);
  saveState();
  render();
  autoRunCostAgentIfNeeded();
});

els.thirdPartyMonthSelect.addEventListener("change", (event) => {
  state.currentMonth = Number(event.target.value);
  saveState();
  render();
});

els.compareFromSelect.addEventListener("change", async (event) => {
  state.compareFrom = Number(event.target.value);
  syncDateCompareFromMonths();
  selectComparisonProjectWithData();
  await autoFillComparisonReasons();
  await saveState();
  render();
  autoImportSelectedProjectMonth();
});

els.compareToSelect.addEventListener("change", async (event) => {
  state.compareTo = Number(event.target.value);
  syncDateCompareFromMonths();
  selectComparisonProjectWithData();
  await autoFillComparisonReasons();
  await saveState();
  render();
  autoImportSelectedProjectMonth();
});

els.vendorSelect.addEventListener("change", (event) => {
  state.selectedVendorId = event.target.value;
  saveState();
  render();
});

document.addEventListener("input", (event) => {
  if (event.target.matches("[data-kind]")) updateAmount(event.target);
  if (event.target.matches("[data-note-month]")) {
    const client = Number.isInteger(Number(event.target.dataset.clientIndex)) ? state.clients[Number(event.target.dataset.clientIndex)] : currentClient();
    const service = servicesForClient(client)[Number(event.target.dataset.row)];
    entryYearData(service).notes[event.target.dataset.noteMonth] = event.target.value;
    saveState();
  }
  if (event.target.matches("[data-third-amount]")) {
    const account = currentVendor().accounts[Number(event.target.dataset.thirdAmount)];
    const item = account.items[Number(event.target.dataset.itemIndex)];
    thirdPartyYearData(item).months[Number(event.target.dataset.month)].amount = numberValue(event.target.value);
    saveState();
  }
});

document.addEventListener("change", (event) => {
  if (event.target.matches("[data-kind]")) {
    updateAmount(event.target);
    render();
  }
  if (event.target.matches("[data-active-month]")) {
    const client = Number.isInteger(Number(event.target.dataset.clientIndex)) ? state.clients[Number(event.target.dataset.clientIndex)] : currentClient();
    const service = servicesForClient(client)[Number(event.target.dataset.row)];
    entryYearData(service).active[event.target.dataset.activeMonth] = event.target.checked;
    saveState();
  }
  if (event.target.matches("[data-third-amount]")) {
    const account = currentVendor().accounts[Number(event.target.dataset.thirdAmount)];
    const item = account.items[Number(event.target.dataset.itemIndex)];
    thirdPartyYearData(item).months[Number(event.target.dataset.month)].amount = numberValue(event.target.value);
    saveState();
    renderThirdPartyTable();
  }
  if (event.target.matches("[data-third-status]")) {
    const account = currentVendor().accounts[Number(event.target.dataset.thirdStatus)];
    const item = account.items[Number(event.target.dataset.itemIndex)];
    thirdPartyYearData(item).months[Number(event.target.dataset.month)].status = event.target.value;
    saveState();
    renderThirdPartyTable();
  }
  if (event.target.matches("[data-third-period]")) {
    const account = currentVendor().accounts[Number(event.target.dataset.thirdPeriod)];
    const item = account.items[Number(event.target.dataset.itemIndex)];
    thirdPartyYearData(item).months[Number(event.target.dataset.month)].period = event.target.value;
    saveState();
  }
});

document.addEventListener("click", (event) => {
  if (event.target.matches("[data-year-offset]")) {
    state.selectedYear = Number(state.selectedYear) + Number(event.target.dataset.yearOffset);
    saveState();
    render();
  }
  if (event.target.matches("[data-add-third-item]")) {
    openDialog("vendorAccountItem", { accountIndex: Number(event.target.dataset.addThirdItem) });
  }
});

els.addClientBtn.addEventListener("click", () => openDialog("client"));
els.addProjectBtn.addEventListener("click", () => openDialog("client"));
els.removeProjectBtn.addEventListener("click", deleteCurrentProject);
els.importAwsBtn.addEventListener("click", () => importCloudBilling().catch((error) => window.alert(error.message)));
els.runAwsAuditBtn.addEventListener("click", () => runAwsResourceAuditFromAgent({ force: true }));
els.autoReasonsBtn.addEventListener("click", () => autoFillIncreaseReasons().catch((error) => window.alert(error.message)));
els.addVendorBtn.addEventListener("click", () => openDialog("vendor"));
els.addVendorAccountBtn.addEventListener("click", () => openDialog("vendorAccount"));
els.checkLiveBillingBtn.addEventListener("click", checkLiveBillingStatus);
els.downloadLiveBillingBtn.addEventListener("click", downloadLiveBillingStatus);
els.exportCsvBtn.addEventListener("click", () => exportCsv().catch((error) => window.alert(error.message)));

els.entryDialog.addEventListener("close", () => {
  if (els.entryDialog.returnValue === "save") addEntry(els.dialogNameInput.value);
});

async function init() {
  state = await loadState();
  render();
  autoImportSelectedProjectMonth();
  autoRunCostAgentIfNeeded();
}

init();
