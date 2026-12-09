export const PRIORITY_LABELS = { 1: "Low", 2: "Medium", 3: "High" };

export const EVENT_TYPES = [
  { value: "class_meeting", label: "Class meeting" },
  { value: "work_shift", label: "Work shift" },
  { value: "personal_appointment", label: "Personal appointment" },
];
export const eventTypeLabel = (value) => EVENT_TYPES.find((t) => t.value === value)?.label || value;

export const RECURRENCE_OPTIONS = [
  { value: "", label: "Does not repeat" },
  { value: "FREQ=DAILY", label: "Repeats every day" },
  { value: "FREQ=WEEKLY", label: "Repeats every week" },
  { value: "FREQ=MONTHLY", label: "Repeats every month" },
];
export const recurrenceLabel = (value) =>
  RECURRENCE_OPTIONS.find((o) => o.value === (value || ""))?.label || value;

export const REMINDER_TYPE_LABELS = {
  automatic_24h: "Automatic (24 hours before)",
  custom: "Custom reminder",
  follow_up: "Follow-up reminder",
};

export const DEFAULT_COLOR = "#64748B";
export const itemColor = (item) => item?.color || item?.course?.color || DEFAULT_COLOR;

const pad = (n) => String(n).padStart(2, "0");
export const toDateInput = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const toTimeInput = (iso) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const combineDateTime = (date, time) => new Date(`${date}T${time}`).toISOString();

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
export const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
