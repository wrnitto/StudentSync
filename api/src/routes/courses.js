import express from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import { asyncHandler, check, HttpError, notFound } from "../lib/httpError.js";
import { hexColor, parseBody, parseId } from "../lib/validation.js";

export const router = express.Router();

const fields = {
  course_name: z.string().trim().min(1, "Course name is required").max(100),
  color: hexColor,
  description: z.string().trim().max(2000, "Description must be 2000 characters or fewer").nullable().optional(),
};
const NewCourse = z.object(fields);
const CourseUpdate = z
  .object(fields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

// GET /api/courses -> the student's courses
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = check(
      await supabase
        .from("course")
        .select("*")
        .eq("student_id", req.studentId)
        .order("course_name"),
    );
    res.json(data);
  }),
);

// POST /api/courses -> create a course with a color and optional materials description
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(NewCourse, req.body);
    if (body.description === "") body.description = null;
    const data = check(
      await supabase
        .from("course")
        .insert({ ...body, student_id: req.studentId })
        .select("*")
        .single(),
    );
    res.status(201).json(data);
  }),
);

// PATCH /api/courses/:id -> change a course's name, color or materials description
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const body = parseBody(CourseUpdate, req.body);
    if (body.description === "") body.description = null;
    const before = check(
      await supabase.from("course").select("color").eq("course_id", id).eq("student_id", req.studentId).maybeSingle(),
    );
    if (!before) throw notFound("Course");
    // Events save their course's color when created; keep those in step with the new course color.
    // Recolor events first so a failed course update can be retried without leaving events behind.
    if (body.color && body.color.toUpperCase() !== before.color.toUpperCase()) {
      check(
        await supabase
          .from("event")
          .update({ color: body.color })
          .eq("course_id", id)
          .eq("student_id", req.studentId)
          .ilike("color", before.color),
      );
    }
    const data = check(
      await supabase
        .from("course")
        .update(body)
        .eq("course_id", id)
        .eq("student_id", req.studentId)
        .select("*")
        .maybeSingle(),
    );
    if (!data) throw notFound("Course");
    res.json(data);
  }),
);

// DELETE /api/courses/:id -> remove a course that no assignment or event uses
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { data, error } = await supabase
      .from("course")
      .delete()
      .eq("course_id", id)
      .eq("student_id", req.studentId)
      .select("course_id");
    if (error?.code === "23503") throw new HttpError(409, "Course is still used by assignments or events");
    check({ data, error });
    if (!data.length) throw notFound("Course");
    res.status(204).end();
  }),
);
