import { supabase } from "./supabase.js";
import { check } from "./httpError.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function cancelPendingReminders(assignmentId) {
  check(
    await supabase
      .from("reminder")
      .update({ status: "cancelled" })
      .eq("assignment_id", assignmentId)
      .eq("status", "pending"),
  );
}

// Keeps the automatic 24-hour reminder in step with the assignment:
// scheduled 24 hours before due_at, recalculated when the deadline changes,
// and cancelled when the assignment is completed. When the deadline is already
// less than 24 hours away, no automatic reminder is scheduled.
export async function syncAutomaticReminder(assignment) {
  if (assignment.is_completed) {
    await cancelPendingReminders(assignment.assignment_id);
    return;
  }

  const scheduledAt = new Date(new Date(assignment.due_at).getTime() - DAY_MS);
  const pending = check(
    await supabase
      .from("reminder")
      .select("reminder_id")
      .eq("assignment_id", assignment.assignment_id)
      .eq("reminder_type", "automatic_24h")
      .eq("status", "pending"),
  );

  if (scheduledAt.getTime() <= Date.now()) {
    if (pending.length) {
      check(
        await supabase
          .from("reminder")
          .update({ status: "cancelled" })
          .in("reminder_id", pending.map((r) => r.reminder_id)),
      );
    }
    return;
  }

  if (pending.length) {
    check(
      await supabase
        .from("reminder")
        .update({ scheduled_at: scheduledAt.toISOString() })
        .in("reminder_id", pending.map((r) => r.reminder_id)),
    );
  } else {
    check(
      await supabase.from("reminder").insert({
        assignment_id: assignment.assignment_id,
        scheduled_at: scheduledAt.toISOString(),
        reminder_type: "automatic_24h",
        status: "pending",
      }),
    );
  }
}
