const { getAwsServiceCosts, getMonthlyAwsCosts } = require("../lib/aws-cost-explorer");

module.exports = async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const { year, month, throughDay, start, end, linkedAccountId, roleArn } = req.query || {};
    const oidcToken = Array.isArray(req.headers["x-vercel-oidc-token"])
      ? req.headers["x-vercel-oidc-token"][0]
      : req.headers["x-vercel-oidc-token"];
    const costs =
      start && end
        ? await getAwsServiceCosts({ start, end, linkedAccountId, roleArn, oidcToken })
        : await getMonthlyAwsCosts({ year, month, throughDay, linkedAccountId, roleArn, oidcToken });
    res.status(200).json(costs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
