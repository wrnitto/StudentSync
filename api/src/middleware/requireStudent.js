import { supabase } from "../lib/supabase.js";

// Verifies the Supabase Auth access token sent as "Authorization: Bearer <token>"
// and sets req.studentId. Every data query is then scoped to that student.
export async function requireStudent(req, res, next) {
  const header = req.header("authorization") || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Not logged in" });
  }
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return res.status(401).json({ error: "Session expired or invalid. Please log in again." });
  }
  req.studentId = data.user.id;
  req.accessToken = token;
  return next();
}
