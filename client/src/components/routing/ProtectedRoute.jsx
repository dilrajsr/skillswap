import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { can } from "../../utils/permissions";
import { Spinner } from "../ui";
import Forbidden from "../../pages/Forbidden";

// Wraps pages that need a login.
//   <ProtectedRoute />                          any logged in user
//   <ProtectedRoute roles={["teacher"]} />      only these roles
//   <ProtectedRoute permission="users:manage" /> only roles with this privilege
export default function ProtectedRoute({ roles, permission, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner />;

  if (!user) {
    // remember where the user wanted to go, so login can send them back
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const roleOk = !roles || roles.includes(user.role);
  const permissionOk = !permission || can(user, permission);
  if (!roleOk || !permissionOk) return <Forbidden />;

  return children || <Outlet />;
}

// login / register are only for visitors who are not logged in
export function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (user) return <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} replace />;
  return children;
}
