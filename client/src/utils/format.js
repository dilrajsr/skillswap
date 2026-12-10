export function formatDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function formatDay(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { dateStyle: "medium" });
}

// when a session is planned, e.g. "Thu, Dec 10, 02:30 PM"
export function formatScheduledLabel(value) {
  if (!value) return "Flexible / start right away";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Flexible";
  return d.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// a Date in the format <input type="datetime-local"> expects: "2026-12-10T14:30"
export function toLocalInputValue(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// is this user the teacher or the learner of the session?
export function hasParticipant(connection, user) {
  return connection.teacherId === user.id || connection.learnerId === user.id;
}

// A pending request waits for the person who did NOT make the latest proposal.
// The server has the same rule (isTurnOf in models/Connection.js) - keep the two in step.
export function isMyTurn(connection, user) {
  return connection.scheduleUpdatedBy ? connection.scheduleUpdatedBy !== user.id : connection.initiatedBy !== user.role;
}

// the person on the other side of a session
export function otherPerson(connection, user) {
  const iAmTeacher = connection.teacherId === user.id;
  return {
    id: iAmTeacher ? connection.learnerId : connection.teacherId,
    name: iAmTeacher ? connection.learnerName : connection.teacherName,
    pictureUrl: (iAmTeacher ? connection.learner : connection.teacher)?.pictureUrl || "",
    roleLabel: iAmTeacher ? "Learner" : "Tutor",
  };
}

export function matchesSearch(person, skills, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return person.name.toLowerCase().includes(q) || skills.some((skill) => skill.toLowerCase().includes(q));
}
