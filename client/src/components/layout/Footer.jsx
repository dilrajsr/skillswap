import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

// footer links depend on the role, like the nav bar
function footerLinks(user) {
  if (!user) {
    return {
      platform: [["/", "Home"], ["/register", "Offer a skill"], ["/register", "Start learning"]],
      account: [["/login", "Log in"], ["/register", "Sign up free"]],
    };
  }
  if (user.role === "admin") {
    return {
      platform: [["/admin", "Admin panel"], ["/admin/sessions", "Sessions & chats"], ["/coins", "Leaderboard"]],
      account: [["/admin/users", "Manage users"], ["/admin/activity", "Activity log"]],
    };
  }
  return {
    platform: [
      user.role === "teacher" ? ["/find-students", "Find students"] : ["/find-tutor", "Find a Tutor"],
      ["/live", "Study lobby"],
      ["/coins", "Coins & leaderboard"],
    ],
    account: [["/dashboard", "My dashboard"], ["/profile", "Edit profile"], ["/sessions", "My sessions"]],
  };
}

export default function Footer() {
  const { user } = useAuth();
  const links = footerLinks(user);

  return (
    <footer className="mt-section-lg border-t border-outline-variant bg-surface-container-low text-on-surface-variant">
      <div className="mx-auto grid max-w-page gap-10 px-4 py-section sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-page-margin">
        <div className="lg:col-span-2">
          <p className="font-display text-headline-sm text-on-surface">Skill Swap</p>
          <p className="mt-2 max-w-sm text-body-sm">
            A free place to swap skills 1-to-1. Learn what you love, teach what you know &mdash; live, face to face.
          </p>
        </div>
        {[["Platform", links.platform], ["Account", links.account]].map(([title, items]) => (
          <div key={title}>
            <h2 className="eyebrow">{title}</h2>
            <ul className="mt-3 space-y-2 text-body-sm">
              {items.map(([to, label]) => (
                <li key={label}>
                  <Link className="text-on-surface transition-colors duration-120 hover:text-primary" to={to}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-outline-variant">
        <p className="meta mx-auto max-w-page px-4 py-5 sm:px-6 lg:px-page-margin">&copy; {new Date().getFullYear()} Skill Swap</p>
      </div>
    </footer>
  );
}
