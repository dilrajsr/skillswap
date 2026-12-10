// The same role rules the server uses (shared/rules.json).
// Here they only decide what to SHOW - the server still checks every request.
import rules from "../../../shared/rules.json";

export const COINS = rules.coins;

export function can(user, permission) {
  if (!user) return false;
  const allowed = rules.permissions[permission];
  if (!allowed) throw new Error(`Unknown permission: ${permission}`);
  return allowed.includes(user.role);
}

export const ROLE_LABELS = {
  admin: "Admin",
  teacher: "Teacher",
  learner: "Learner",
};
