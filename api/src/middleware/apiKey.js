// Simple shared-key guard for local development (from the instructor's starter).
export function apiKey(req, res, next) {
  const expected = process.env.API_KEY;
  if (!expected || req.method === "OPTIONS") return next();
  if (req.header("x-api-key") === expected) return next();
  return res.status(401).json({ error: "Unauthorized: x-api-key missing or invalid" });
}
