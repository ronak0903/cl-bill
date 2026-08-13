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
      .filter((item) => !item.endsWith(":"))
      .join(". ");
  }
  return String(value);
}

function jsonFromText(text) {
  const value = String(text || "").trim().replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  return JSON.parse(value);
}

function providerPrompt(input) {
  const provider = String(input.provider || "azure").toLowerCase();
  const usageNotes = input.usageQuantity == null || input.usageQuantity === "" ? "No explicit quantity signal was supplied." : `Quantity signal: ${input.usageQuantity}.`;
  return [
    `You are a ${provider.toUpperCase()} FinOps analyst.`,
    "Explain the most likely cause of the cost change using only the supplied evidence.",
    "Do not invent a reason that is not supported by the evidence.",
    "If the evidence is weak, say that the cause needs verification.",
    "Keep the response concise and practical for an operations user.",
    "Return JSON only with: reason, confidence, and evidence.",
    usageNotes,
    JSON.stringify(input),
  ].join("\n");
}

function normalizeAnalysis(value, provider, model) {
  return {
    configured: true,
    provider,
    model,
    reason: readableText(value?.reason) || readableText(value?.summary),
    confidence: ["high", "medium", "low"].includes(String(value?.confidence || "").toLowerCase()) ? String(value.confidence).toLowerCase() : "low",
    evidence: readableText(value?.evidence),
  };
}

async function analyzeWithOpenAi(input) {
  const model = process.env.OPENAI_REASON_MODEL || process.env.OPENAI_COST_AGENT_MODEL || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: providerPrompt(input),
      text: { format: { type: "json_object" } },
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || "OpenAI reasoning failed.");
  const text =
    data.output_text ||
    (data.output || [])
      .flatMap((item) => item.content || [])
      .map((item) => item.text || "")
      .join("");
  return normalizeAnalysis(jsonFromText(text), "OpenAI", model);
}

async function analyzeWithAnthropic(input) {
  const model = process.env.ANTHROPIC_REASON_MODEL || process.env.ANTHROPIC_COST_AGENT_MODEL || "claude-sonnet-4-20250514";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2000,
      messages: [{ role: "user", content: providerPrompt(input) }],
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error?.message || "Anthropic reasoning failed.");
  const text = (data.content || []).map((item) => item.text || "").join("");
  return normalizeAnalysis(jsonFromText(text), "Anthropic", model);
}

async function analyzeDeltaReasoning(input) {
  if (process.env.ANTHROPIC_API_KEY) return analyzeWithAnthropic(input);
  if (process.env.OPENAI_API_KEY) return analyzeWithOpenAi(input);
  return {
    configured: false,
    provider: "",
    model: "",
    reason: "Set OPENAI_API_KEY or ANTHROPIC_API_KEY on the server to enable AI delta reasoning.",
    confidence: "low",
    evidence: "",
  };
}

module.exports = { analyzeDeltaReasoning };