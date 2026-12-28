import { useCallback, useMemo } from "react";
import api, { getAccessToken } from "../services/api";
import { AdminContext } from "./adminContextObject";

export function AdminProvider({ children, onSessionExpired, activeCompany = null }) {
  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      const requestToken = getAccessToken();
      const response = await api.patch("/auth/me/password", {
        currentPassword,
        newPassword,
      });
      if (
        typeof onSessionExpired === "function" &&
        getAccessToken() === requestToken
      ) {
        onSessionExpired();
      }
      return response.data;
    },
    [onSessionExpired]
  );

  const value = useMemo(
    () => ({ changePassword, activeCompany }),
    [changePassword, activeCompany]
  );

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}

export default AdminProvider;
