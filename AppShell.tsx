import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "@/app/auth/AuthContext";

const NAV: Array<{ group: string; items: Array<{ to: string; label: string }> }> = [
  {
    group: "Overview",
    items: [{ to: "/", label: "Dashboard" }],
  },
  {
    group: "Content",
    items: [
      { to: "/library", label: "Content Library" },
      { to: "/imports", label: "Imports" },
      { to: "/studio", label: "Content Studio" },
      { to: "/publishing", label: "Publishing" },
    ],
  },
  {
    group: "Pages & Insights",
    items: [
      { to: "/pages", label: "Page Management" },
      { to: "/analytics", label: "Analytics" },
    ],
  },
  {
    group: "System",
    items: [
      { to: "/jobs", label: "Job Monitor" },
      { to: "/settings", label: "Settings" },
    ],
  },
];

export function AppShell() {
  const { signOut, user } = useAuth();
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">Postloom</div>
        <nav className="nav">
          {NAV.map((group) => (
            <div key={group.group}>
              <div className="nav-group-label">{group.group}</div>
              {group.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === "/"}>
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="nav-group-label">{user?.email ?? ""}</div>
          <button onClick={() => void signOut()}>Sign out</button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
