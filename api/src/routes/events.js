import express from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import { asyncHandler, check, HttpError, notFound } from "../lib/httpError.js";
import { hexColor, isoDateTime, parseBody, parseId, uuid } from "../lib/validation.js";
import { assertCourseOwned } from "../lib/courses.js";
import { findConflicts, RECURRENCE_RULES } from "../lib/recurrence.js";

export const router = express.Router();

const SELECT = "*, course(course_id, course_name, color)";
export const EVENT_TYPES = ["class_meeting", "work_shift", "personal_appointment"];

const endAfterStart = (v) => !v.start_at || !v.end_at || new Date(v.end_at) > new Date(v.start_at);
const endAfterStartError = { message: "End time must be after start time", path: ["end_at"] };

const fields = {
  title: z.string().trim().min(1, "Title is required").max(200),
  event_type: z.enum(EVENT_TYPES, {
    errorMap: () => ({ message: `event_type must be one of ${EVENT_TYPES.join(", ")}` }),
  }),
  course_id: uuid.nullable().optional(),
  start_at: isoDateTime,
  end_at: isoDateTime,
  description: z.string().max(2000).nullable().optional(),
  color: hexColor.nullable().optional(),
  recurrence_rule: z.enum(RECURRENCE_RULES).nullable().optional(),
};
const NewEvent = z.object(fields).refine(endAfterStart, endAfterStartError);
const EventUpdate = z
  .object(fields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update")
  .refine(endAfterStart, endAfterStartError);
const ConflictCheck = z
  .object({
    start_at: isoDateTime,
    end_at: isoDateTime,
    recurrence_rule: z.enum(RECURRENCE_RULES).nullable().optional(),
    exclude_event_id: uuid.optional(),
  })
  .refine(endAfterStart, endAfterStartError);

async function findEvent(studentId, id) {
  const data = check(
    await supabase
      .from("event")
      .select(SELECT)
      .eq("event_id", id)
      .eq("student_id", studentId)
      .maybeSingle(),
  );
  if (!data) throw notFound("Event");
  return data;
}

// GET /api/events -> the student's events (repeating events are returned once,
// with their recurrence_rule; clients expand occurrences)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = check(
      await supabase.from("event").select(SELECT).eq("student_id", req.studentId).order("start_at"),
    );
    res.json(data);
  }),
);

// POST /api/events/check-conflicts -> overlaps with the student's timed events
router.post(
  "/check-conflicts",
  asyncHandler(async (req, res) => {
    const body = parseBody(ConflictCheck, req.body);
    let query = supabase.from("event").select("*").eq("student_id", req.studentId);
    if (body.exclude_event_id) query = query.neq("event_id", body.exclude_event_id);
    const conflicts = findConflicts(body, check(await query));
    res.json({ has_conflict: conflicts.length > 0, conflicts });
  }),
);

// GET /api/events/:id
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await findEvent(req.studentId, parseId(req.params.id)));
  }),
);

// POST /api/events -> create
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(NewEvent, req.body);
    await assertCourseOwned(req.studentId, body.course_id);
    const created = check(
      await supabase
        .from("event")
        .insert({ ...body, student_id: req.studentId })
        .select("event_id")
        .single(),
    );
    res.status(201).json(await findEvent(req.studentId, created.event_id));
  }),
);

// PATCH /api/events/:id -> edit any entered detail
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const body = parseBody(EventUpdate, req.body);
    const existing = await findEvent(req.studentId, id);
    const merged = { ...existing, ...body };
    if (new Date(merged.end_at) <= new Date(merged.start_at)) {
      throw new HttpError(400, "Validation failed", { end_at: ["End time must be after start time"] });
    }
    await assertCourseOwned(req.studentId, body.course_id);
    check(
      await supabase.from("event").update(body).eq("event_id", id).eq("student_id", req.studentId),
    );
    res.json(await findEvent(req.studentId, id));
  }),
);

// DELETE /api/events/:id
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await findEvent(req.studentId, id);
    check(await supabase.from("event").delete().eq("event_id", id).eq("student_id", req.studentId));
    res.status(204).end();
  }),
);
