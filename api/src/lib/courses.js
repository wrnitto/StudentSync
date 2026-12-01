import { supabase } from "./supabase.js";
import { check, HttpError } from "./httpError.js";

// Business rule: a referenced course must belong to the same student.
export async function assertCourseOwned(studentId, courseId) {
  if (!courseId) return;
  const course = check(
    await supabase
      .from("course")
      .select("course_id")
      .eq("course_id", courseId)
      .eq("student_id", studentId)
      .maybeSingle(),
  );
  if (!course) throw new HttpError(400, "Validation failed", { course_id: ["Course not found"] });
}
