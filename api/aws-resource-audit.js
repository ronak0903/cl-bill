const { runAwsResourceAudit } = require("../lib/aws-resource-audit");

module.exports = async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const { roleArn, region } = req.query || {};
    const oidcToken = Array.isArray(req.headers["x-vercel-oidc-token"])
      ? req.headers["x-vercel-oidc-token"][0]
      : req.headers["x-vercel-oidc-token"];
    const result = await runAwsResourceAudit({ roleArn, region, oidcToken });
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
