import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useAuth } from "@/app/auth/AuthContext";

const NAV = [
  { group: "Overview", items: [{ to: "/", label: "Dashboard" }] },
  { group: "Content", items: [{ to: "/library", label: "Content Library" }, { to: "/imports", label: "Listing Intake" }, { to: "/studio", label: "Content Studio" }, { to: "/publishing", label: "Publishing" }] },
  { group: "Pages & Insights", items: [{ to: "/pages", label: "Page Management" }, { to: "/analytics", label: "Analytics" }] },
  { group: "System", items: [{ to: "/jobs", label: "Job Monitor" }, { to: "/settings", label: "Settings" }] },
];

export function AppShell() {
  const { signOut, user } = useAuth();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  async function handleSignOut() {
    setSignOutError(null);
    const error = await signOut();
    if (error) setSignOutError(error);
  }
  return <div className="shell"><aside className="sidebar">
    <div className="brand">Postloom</div><nav className="nav">{NAV.map((group) => <div key={group.group}>
      <div className="nav-group-label">{group.group}</div>{group.items.map((item) => <NavLink key={item.to} to={item.to} end={item.to === "/"}>{item.label}</NavLink>)}
    </div>)}</nav><div className="sidebar-footer">
      <div className="nav-group-label">{user?.email ?? ""}</div>
      {signOutError && <p className="form-error" role="alert">{signOutError}</p>}
      <button onClick={() => void handleSignOut()}>Sign out</button>
    </div></aside><main className="main"><Outlet /></main></div>;
}
