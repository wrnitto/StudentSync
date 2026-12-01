import express from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase.js";
import { asyncHandler, check } from "../lib/httpError.js";
import { hexColor, parseBody } from "../lib/validation.js";

export const router = express.Router();

const NewCourse = z.object({
  course_name: z.string().trim().min(1, "Course name is required").max(100),
  color: hexColor,
});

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

// POST /api/courses -> create a course with a color
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(NewCourse, req.body);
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
