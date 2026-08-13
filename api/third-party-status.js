const { getThirdPartyBillingStatuses } = require("../lib/third-party-billing-status");

module.exports = async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      res.status(405).json({ error: "Method not allowed" });
      return;
    }

    const { year, month } = req.query || {};
    const result = await getThirdPartyBillingStatuses({ year, month });
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
