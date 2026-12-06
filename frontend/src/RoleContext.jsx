import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getDepartments } from "./api";

const RoleContext = createContext(null);

export function RoleProvider({ children }) {
  const [config, setConfig] = useState({ departments: [], roles: {} });
  const [role, setRoleState] = useState(() => localStorage.getItem("role"));
  const [status, setStatus] = useState({ loading: true, error: null });

  useEffect(() => {
    getDepartments()
      .then((cfg) => {
        setConfig(cfg);
        const names = Object.keys(cfg.roles);
        setRoleState((r) => (names.includes(r) ? r : names[0]));
        setStatus({ loading: false, error: null });
      })
      .catch((e) => setStatus({ loading: false, error: e.message }));
  }, []);

  const value = useMemo(
    () => ({
      role,
      setRole: (r) => {
        localStorage.setItem("role", r);
        setRoleState(r);
      },
      roles: Object.keys(config.roles),
      roleMap: config.roles,
      departments: config.departments,
      allowedDepartments: config.roles[role] ?? [],
      ...status,
    }),
    [role, config, status]
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export const useRole = () => useContext(RoleContext);
