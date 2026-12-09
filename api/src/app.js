import express from "express";
import cors from "cors";
import { apiKey } from "./middleware/apiKey.js";
import { requireStudent } from "./middleware/requireStudent.js";
import { router as auth } from "./routes/auth.js";
import { router as courses } from "./routes/courses.js";
import { router as assignments } from "./routes/assignments.js";
import { router as events } from "./routes/events.js";
import { router as reminders } from "./routes/reminders.js";

export const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map((o) => o.trim());

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use(apiKey);

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", auth);
app.use("/api/courses", requireStudent, courses);
app.use("/api/assignments", requireStudent, assignments);
app.use("/api/events", requireStudent, events);
app.use("/api/reminders", requireStudent, reminders);

app.use((req, res) => res.status(404).json({ error: "Not Found" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body" });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const body = { error: status >= 500 && !err.status ? "Server error" : err.message };
  if (err.details) body.details = err.details;
  return res.status(status).json(body);
});
