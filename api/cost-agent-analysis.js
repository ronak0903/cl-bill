const { analyzeAwsCosts } = require("../lib/cost-agent-analysis");

module.exports = async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);
      const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY);
      res.status(200).json({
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

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      res.status(405).json({ error: "Method not allowed" });
      return;
    }
    const input = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const result = await analyzeAwsCosts(input || {});
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
