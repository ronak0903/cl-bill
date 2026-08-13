function jsonFromText(text) {
  const value = String(text || "").trim().replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  return JSON.parse(value);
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

function analysisPrompt(input) {
  return [
    "You are an AWS FinOps analyst. Analyze only the supplied billing and live AWS API evidence.",
    "Never claim a resource is running, idle, or removable unless the live evidence proves it.",
    "If evidence is missing or an AWS API failed, say verification is required.",
    "Write for an operations user who needs to decide what to check next.",
    "Prioritize how to reduce cost: stop or schedule idle compute, terminate approved stopped instances, delete unattached storage, release unused IPs, set log retention, scale down ECS, right-size RDS, remove idle load balancers/NAT gateways, and disable unused build projects.",
    "When a resource ID/name, count, region, instance class, or service status exists in the evidence, include it.",
    "For every finding, state the safe condition that must be true before the cost reduction action is taken.",
    "Do not repeat generic phrases like 'billing confirms' unless there is no live evidence.",
    "Do not say a cost can be reduced unless you name the safe condition required before changing it.",
    "In summary, start with the top 3 verified cost reduction actions from live AWS findings, then separate billing-only review items.",
    "For billing-only items, say exactly what AWS console page or data should be checked next.",
    "Return JSON only with: summary and findings.",
    "Each finding must contain serviceKey, service, exactReason, recommendation, evidence, confidence (high|medium|low), and resourceStatus.",
    "Recommendations must name the resource when a resource ID/name is available.",
    "Do not estimate savings unless the supplied data proves an amount.",
    JSON.stringify(input),
  ].join("\n");
}

function normalizeAnalysis(value, provider, model) {
  const findings = Array.isArray(value?.findings) ? value.findings : [];
  return {
    configured: true,
    provider,
    model,
    summary: readableText(value?.summary),
    findings: findings.slice(0, 30).map((finding) => ({
      serviceKey: String(finding.serviceKey || ""),
      service: String(finding.service || ""),
      exactReason: String(finding.exactReason || ""),
      recommendation: String(finding.recommendation || ""),
      evidence: String(finding.evidence || ""),
      confidence: ["high", "medium", "low"].includes(String(finding.confidence).toLowerCase())
        ? String(finding.confidence).toLowerCase()
        : "low",
      resourceStatus: String(finding.resourceStatus || "Not verified"),
    })),
  };
}

async function analyzeWithOpenAi(input) {
  const model = process.env.OPENAI_COST_AGENT_MODEL || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: analysisPrompt(input),
      text: { format: { type: "json_object" } },
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || "OpenAI analysis failed.");
  const text =
    data.output_text ||
    (data.output || [])
      .flatMap((item) => item.content || [])
      .map((item) => item.text || "")
      .join("");
  return normalizeAnalysis(jsonFromText(text), "OpenAI", model);
}

async function analyzeWithAnthropic(input) {
  const model = process.env.ANTHROPIC_COST_AGENT_MODEL || "claude-sonnet-4-20250514";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4000,
      messages: [{ role: "user", content: analysisPrompt(input) }],
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || "Anthropic analysis failed.");
  const text = (data.content || []).map((item) => item.text || "").join("");
  return normalizeAnalysis(jsonFromText(text), "Anthropic", model);
}

async function analyzeAwsCosts(input) {
  if (process.env.ANTHROPIC_API_KEY) return analyzeWithAnthropic(input);
  if (process.env.OPENAI_API_KEY) return analyzeWithOpenAi(input);
  return {
    configured: false,
    provider: "",
    model: "",
    summary: "Set OPENAI_API_KEY or ANTHROPIC_API_KEY on the server to enable evidence-based AI analysis.",
    findings: [],
  };
}

module.exports = { analyzeAwsCosts };
