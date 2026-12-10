import { NavLink, Outlet } from "react-router-dom";
import { ChatIcon, CompassIcon, NotebookIcon, UserIcon } from "../Icons";
import { Container } from "../ui";

const LINKS = [
  { to: "/admin", label: "Overview", Icon: CompassIcon, end: true },
  { to: "/admin/users", label: "Users", Icon: UserIcon },
  { to: "/admin/sessions", label: "Sessions & Chats", Icon: ChatIcon },
  { to: "/admin/activity", label: "Activity Log", Icon: NotebookIcon },
];

// nested layout: every /admin/... page is shown inside this one (in the Outlet)
export default function AdminLayout() {
  return (
    <Container>
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside>
          <p className="mb-3 eyebrow">Admin</p>
          <nav className="flex gap-1 overflow-x-auto lg:flex-col">
            {LINKS.map((link) => {
              const LinkIcon = link.Icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2.5 rounded-sm border px-3 py-2 text-label-lg whitespace-nowrap transition-colors duration-120 ease-state-change ${
                      isActive ? "border-brand-200 bg-primary-container text-on-primary-container" : "border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                    }`
                  }
                >
                  <LinkIcon size={15} />
                  <span>{link.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </Container>
  );
}
