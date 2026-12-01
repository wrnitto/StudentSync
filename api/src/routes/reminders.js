import express from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import { asyncHandler, check, HttpError, notFound } from "../lib/httpError.js";
import { isoDateTime, parseBody, parseId } from "../lib/validation.js";
import { validateReminderTime } from "./assignments.js";

export const router = express.Router();

const SELECT =
  "*, assignment!inner(assignment_id, student_id, title, due_at, is_completed, course(course_id, course_name, color))";
const ReminderUpdate = z.object({ scheduled_at: isoDateTime });

async function findReminder(studentId, id) {
  const data = check(
    await supabase
      .from("reminder")
      .select(SELECT)
      .eq("reminder_id", id)
      .eq("assignment.student_id", studentId)
      .maybeSingle(),
  );
  if (!data) throw notFound("Reminder");
  return data;
}

function onlyCustom(reminder) {
  if (reminder.reminder_type !== "custom") {
    throw new HttpError(409, "Only custom reminders can be changed; automatic reminders follow the due date");
  }
  if (reminder.status !== "pending") throw new HttpError(409, "Reminder is no longer pending");
}

// GET /api/reminders?status=pending|sent|cancelled|all -> the student's reminders, soonest first
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const status = req.query.status ?? "pending";
    if (!["pending", "sent", "cancelled", "all"].includes(status)) {
      throw new HttpError(400, "status must be pending, sent, cancelled or all");
    }
    let query = supabase
      .from("reminder")
      .select(SELECT)
      .eq("assignment.student_id", req.studentId)
      .order("scheduled_at");
    if (status !== "all") query = query.eq("status", status);
    res.json(check(await query));
  }),
);

// PATCH /api/reminders/:id -> change a custom reminder's time
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const body = parseBody(ReminderUpdate, req.body);
    const reminder = await findReminder(req.studentId, id);
    onlyCustom(reminder);
    validateReminderTime(body.scheduled_at, reminder.assignment.due_at);
    check(await supabase.from("reminder").update({ scheduled_at: body.scheduled_at }).eq("reminder_id", id));
    res.json(await findReminder(req.studentId, id));
  }),
);

// DELETE /api/reminders/:id -> remove a custom reminder
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    onlyCustom(await findReminder(req.studentId, id));
    check(await supabase.from("reminder").delete().eq("reminder_id", id));
    res.status(204).end();
  }),
);
