// The only module that talks to the server. All data comes from the local
// StudentSync API; the client never calls Supabase directly.
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/$/, "");
const API_KEY = import.meta.env.VITE_API_KEY || "";
const TOKEN_KEY = "studentsync_token";

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn);
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(method, path, body) {
  const headers = {};
  if (API_KEY) headers["x-api-key"] = API_KEY;
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Cannot reach the StudentSync API. Is it running?");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data?.error || `Request failed (${res.status})`, data?.details);
  }
  return data;
}

export const api = {
  register: (body) => request("POST", "/api/auth/register", body),
  login: (body) => request("POST", "/api/auth/login", body),
  logout: () => request("POST", "/api/auth/logout"),
  me: () => request("GET", "/api/auth/me"),

  listCourses: () => request("GET", "/api/courses"),
  createCourse: (body) => request("POST", "/api/courses", body),
  updateCourse: (id, body) => request("PATCH", `/api/courses/${id}`, body),

  listAssignments: (status = "open") => request("GET", `/api/assignments?status=${status}`),
  getAssignment: (id) => request("GET", `/api/assignments/${id}`),
  createAssignment: (body) => request("POST", "/api/assignments", body),
  updateAssignment: (id, body) => request("PATCH", `/api/assignments/${id}`, body),
  completeAssignment: (id, body) => request("POST", `/api/assignments/${id}/complete`, body),
  deleteAssignment: (id) => request("DELETE", `/api/assignments/${id}`),
  addReminder: (id, body) => request("POST", `/api/assignments/${id}/reminders`, body),

  listEvents: () => request("GET", "/api/events"),
  getEvent: (id) => request("GET", `/api/events/${id}`),
  createEvent: (body) => request("POST", "/api/events", body),
  updateEvent: (id, body) => request("PATCH", `/api/events/${id}`, body),
  deleteEvent: (id) => request("DELETE", `/api/events/${id}`),
  checkConflicts: (body) => request("POST", "/api/events/check-conflicts", body),

  listReminders: (status = "pending") => request("GET", `/api/reminders?status=${status}`),
  updateReminder: (id, body) => request("PATCH", `/api/reminders/${id}`, body),
  deleteReminder: (id) => request("DELETE", `/api/reminders/${id}`),
};
