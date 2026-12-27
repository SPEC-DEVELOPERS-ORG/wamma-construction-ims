import { useCallback, useMemo } from "react";
import api from "../services/api";
import { AdminContext } from "./adminContextObject";

export function AdminProvider({ children, onSessionExpired }) {
  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      const response = await api.patch("/auth/me/password", {
        currentPassword,
        newPassword,
      });
      if (typeof onSessionExpired === "function") {
        onSessionExpired();
      }
      return response.data;
    },
    [onSessionExpired]
  );

  const value = useMemo(() => ({ changePassword }), [changePassword]);

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}

export default AdminProvider;
