import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useRole } from "../RoleContext.jsx";
import { Icon } from "./Common.jsx";

const NAVIGATION = [
  { to: "/ask", label: "Ask", icon: "ask" },
  { to: "/library", label: "Library", icon: "library" },
  { to: "/upload", label: "Upload", icon: "upload" },
  { to: "/history", label: "History", icon: "history" },
];

export default function Sidebar() {
  const { role, setRole, roles } = useRole();
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white px-3 py-4 dark:border-slate-800 dark:bg-slate-950 lg:flex">
        <div className="flex h-12 items-center px-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-white">D</div>
          <span className="ml-3 text-sm font-semibold">Document Assistant</span>
        </div>
        <nav className="mt-5 space-y-1" aria-label="Primary navigation">
          {NAVIGATION.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${isActive ? "bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-white" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"}`}>
              <Icon name={item.icon} className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button type="button" onClick={() => setDark((value) => !value)} className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-900" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
            <Icon name={dark ? "sun" : "moon"} className="h-4 w-4" />
            {dark ? "Light mode" : "Dark mode"}
          </button>
          <label className="block px-3 text-xs font-medium text-slate-500 dark:text-slate-400" htmlFor="desktop-role">Role</label>
          <select id="desktop-role" value={role ?? ""} onChange={(event) => setRole(event.target.value)} disabled={!roles.length} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium outline-none dark:border-slate-800 dark:bg-slate-900">
            {roles.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 lg:hidden">
        <div className="flex items-center justify-between">
          <NavLink to="/ask" className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm text-white">D</span>
            Assistant
          </NavLink>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setDark((value) => !value)} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
              <Icon name={dark ? "sun" : "moon"} className="h-4 w-4" />
            </button>
            <select value={role ?? ""} onChange={(event) => setRole(event.target.value)} disabled={!roles.length} aria-label="Viewing role" className="h-9 max-w-28 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900">
              {roles.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
        </div>
        <nav className="mt-2 grid grid-cols-4 gap-1" aria-label="Primary navigation">
          {NAVIGATION.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium ${isActive ? "bg-slate-100 text-slate-950 dark:bg-slate-800 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>
              <Icon name={item.icon} className="h-3.5 w-3.5" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
    </>
  );
}
