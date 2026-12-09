import express from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import { asyncHandler, check, HttpError, notFound } from "../lib/httpError.js";
import { isoDateTime, parseBody, parseId, uuid } from "../lib/validation.js";
import { assertCourseOwned } from "../lib/courses.js";
import { syncAutomaticReminder } from "../lib/reminders.js";

export const router = express.Router();

const SELECT = "*, course(course_id, course_name, color)";
const SELECT_DETAIL = `${SELECT}, reminder(*)`;

const fields = {
  title: z.string().trim().min(1, "Title is required").max(200),
  course_id: uuid.nullable().optional(),
  due_at: isoDateTime,
  description: z.string().max(2000).nullable().optional(),
  priority: z.number().int().min(1, "Priority must be 1, 2 or 3").max(3, "Priority must be 1, 2 or 3"),
};
const NewAssignment = z.object(fields);
const AssignmentUpdate = z
  .object({
    ...fields,
    completion_notes: z.string().max(2000).nullable().optional(),
    marked_for_review: z.boolean().optional(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");
const Completion = z.object({ completion_notes: z.string().max(2000).nullable().optional() });
const NewReminder = z.object({ scheduled_at: isoDateTime });

async function findAssignment(studentId, id, select = SELECT) {
  const data = check(
    await supabase
      .from("assignment")
      .select(select)
      .eq("assignment_id", id)
      .eq("student_id", studentId)
      .maybeSingle(),
  );
  if (!data) throw notFound("Assignment");
  return data;
}

// GET /api/assignments?status=open|completed|all
// open: unfinished, higher priority first, then earliest due date.
// completed: most recently completed first.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const status = req.query.status ?? "all";
    if (!["open", "completed", "all"].includes(status)) {
      throw new HttpError(400, "status must be open, completed or all");
    }
    let query = supabase.from("assignment").select(SELECT).eq("student_id", req.studentId);
    if (status === "open") {
      query = query.eq("is_completed", false).order("priority", { ascending: false }).order("due_at");
    } else if (status === "completed") {
      query = query.eq("is_completed", true).order("completed_at", { ascending: false });
    } else {
      query = query.order("due_at");
    }
    res.json(check(await query));
  }),
);

// GET /api/assignments/:id -> details with course and reminders
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const assignment = await findAssignment(req.studentId, id, SELECT_DETAIL);
    assignment.reminder?.sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
    res.json(assignment);
  }),
);

// POST /api/assignments -> create (also schedules the automatic 24-hour reminder)
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(NewAssignment, req.body);
    await assertCourseOwned(req.studentId, body.course_id);
    const created = check(
      await supabase
        .from("assignment")
        .insert({ ...body, student_id: req.studentId })
        .select("*")
        .single(),
    );
    await syncAutomaticReminder(created);
    res.status(201).json(await findAssignment(req.studentId, created.assignment_id, SELECT_DETAIL));
  }),
);

// PATCH /api/assignments/:id -> edit any entered detail
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const body = parseBody(AssignmentUpdate, req.body);
    const existing = await findAssignment(req.studentId, id, "*");
    await assertCourseOwned(req.studentId, body.course_id);
    if (body.completion_notes !== undefined && !existing.is_completed) {
      throw new HttpError(400, "Validation failed", {
        completion_notes: ["Only completed assignments have completion notes"],
      });
    }
    if (body.marked_for_review !== undefined && !existing.is_completed) {
      throw new HttpError(400, "Validation failed", {
        marked_for_review: ["Only completed assignments can be marked for review"],
      });
    }
    const updated = check(
      await supabase
        .from("assignment")
        .update(body)
        .eq("assignment_id", id)
        .eq("student_id", req.studentId)
        .select("*")
        .single(),
    );
    if (body.due_at && body.due_at !== existing.due_at) await syncAutomaticReminder(updated);
    res.json(await findAssignment(req.studentId, id, SELECT_DETAIL));
  }),
);

// POST /api/assignments/:id/complete -> mark complete with optional notes
router.post(
  "/:id/complete",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const body = parseBody(Completion, req.body);
    const existing = await findAssignment(req.studentId, id, "*");
    if (existing.is_completed) throw new HttpError(409, "Assignment is already complete");
    const updated = check(
      await supabase
        .from("assignment")
        .update({
          is_completed: true,
          completed_at: new Date().toISOString(),
          completion_notes: body.completion_notes || null,
        })
        .eq("assignment_id", id)
        .eq("student_id", req.studentId)
        .select("*")
        .single(),
    );
    await syncAutomaticReminder(updated);
    res.json(await findAssignment(req.studentId, id, SELECT_DETAIL));
  }),
);

// DELETE /api/assignments/:id -> delete (its reminders are deleted too)
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await findAssignment(req.studentId, id, "assignment_id");
    check(await supabase.from("assignment").delete().eq("assignment_id", id).eq("student_id", req.studentId));
    res.status(204).end();
  }),
);

// POST /api/assignments/:id/reminders -> add a custom reminder time
router.post(
  "/:id/reminders",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const body = parseBody(NewReminder, req.body);
    const assignment = await findAssignment(req.studentId, id, "*");
    if (assignment.is_completed) throw new HttpError(409, "Assignment is already complete");
    validateReminderTime(body.scheduled_at, assignment.due_at);
    const reminder = check(
      await supabase
        .from("reminder")
        .insert({
          assignment_id: id,
          scheduled_at: body.scheduled_at,
          reminder_type: "custom",
          status: "pending",
        })
        .select("*")
        .single(),
    );
    res.status(201).json(reminder);
  }),
);

export function validateReminderTime(scheduledAt, dueAt) {
  const time = new Date(scheduledAt).getTime();
  if (time <= Date.now()) {
    throw new HttpError(400, "Validation failed", { scheduled_at: ["Reminder time must be in the future"] });
  }
  if (time >= new Date(dueAt).getTime()) {
    throw new HttpError(400, "Validation failed", { scheduled_at: ["Reminder time must be before the due date"] });
  }
}
