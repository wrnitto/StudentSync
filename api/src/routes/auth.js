import express from "express";
import { z } from "zod";
import { supabase, createSignInClient } from "../lib/supabase.js";
import { asyncHandler, check, HttpError } from "../lib/httpError.js";
import { parseBody } from "../lib/validation.js";
import { requireStudent } from "../middleware/requireStudent.js";

export const router = express.Router();

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const Credentials = z.object({
  email,
  password: z.string().min(1, "Password is required"),
});
const Registration = z.object({
  email,
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(72)
    .regex(/[^A-Za-z0-9]/, "Password must include at least one special character"),
  display_name: z.string().trim().max(100).optional().nullable(),
});

async function signIn(emailAddress, password) {
  const { data, error } = await createSignInClient().auth.signInWithPassword({
    email: emailAddress,
    password,
  });
  if (error || !data?.session) throw new HttpError(401, "Invalid email or password");
  return data;
}

async function loadStudent(user) {
  const existing = check(
    await supabase.from("student").select("*").eq("student_id", user.id).maybeSingle(),
  );
  if (existing) return existing;
  return check(
    await supabase
      .from("student")
      .insert({ student_id: user.id, email: user.email })
      .select("*")
      .single(),
  );
}

// POST /api/auth/register -> create account (Supabase Auth user + student row)
router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const body = parseBody(Registration, req.body);
    const { data, error } = await supabase.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
    });
    if (error) {
      if (error.status === 422 || /already/i.test(error.message)) {
        throw new HttpError(409, "An account with this email already exists");
      }
      throw new HttpError(400, error.message);
    }

    const { error: insertError } = await supabase.from("student").insert({
      student_id: data.user.id,
      email: body.email,
      display_name: body.display_name || null,
    });
    if (insertError) {
      await supabase.auth.admin.deleteUser(data.user.id);
      throw new HttpError(500, insertError.message);
    }

    const session = await signIn(body.email, body.password);
    const student = await loadStudent(session.user);
    res.status(201).json({ access_token: session.session.access_token, student });
  }),
);

// POST /api/auth/login -> log in with email and password
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const body = parseBody(Credentials, req.body);
    const session = await signIn(body.email, body.password);
    const student = await loadStudent(session.user);
    res.json({ access_token: session.session.access_token, student });
  }),
);

// POST /api/auth/logout -> end the current session
router.post(
  "/logout",
  requireStudent,
  asyncHandler(async (req, res) => {
    await supabase.auth.admin.signOut(req.accessToken, "local");
    res.status(204).end();
  }),
);

// GET /api/auth/me -> the logged-in student
router.get(
  "/me",
  requireStudent,
  asyncHandler(async (req, res) => {
    const student = check(
      await supabase.from("student").select("*").eq("student_id", req.studentId).maybeSingle(),
    );
    if (!student) throw new HttpError(404, "Student not found");
    res.json(student);
  }),
);
