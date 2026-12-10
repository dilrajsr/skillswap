import { Link } from "react-router-dom";
import { ShieldIcon } from "../components/Icons";
import { Container } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { ROLE_LABELS } from "../utils/permissions";

// shown when a logged in user opens a page their role may not use
export default function Forbidden() {
  const { user } = useAuth();
  return (
    <Container className="text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low text-on-surface-variant">
        <ShieldIcon size={26} />
      </div>
      <h1 className="mt-4 text-headline-md">You don&rsquo;t have access to this page</h1>
      <p className="mt-2 text-on-surface-variant">
        This page is not available for the <strong>{ROLE_LABELS[user?.role] || "current"}</strong> role.
      </p>
      <Link to={user?.role === "admin" ? "/admin" : "/dashboard"} className="btn btn-primary mt-6">
        Go to my dashboard
      </Link>
    </Container>
  );
}
