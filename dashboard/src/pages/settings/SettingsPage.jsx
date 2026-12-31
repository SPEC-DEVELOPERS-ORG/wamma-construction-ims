import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  KeyRound,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
} from "lucide-react";
import api, {
  UNAUTHORIZED_EVENT,
  clearAccessToken,
  getApiErrorMessage,
} from "../../services/api";
import { useAdmin } from "../../hooks/useAdmin";
import "./SettingsPage.css";

function formatLabel(value) {
  if (!value) return "—";
  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatRole(roleName) {
  if (!roleName) return "—";
  return String(roleName)
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export default function SettingsPage({ onLogout, onPasswordChanged }) {
  const { changePassword, activeCompany: contextCompany } = useAdmin();
  const [profile, setProfile] = useState(null);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadTick, setLoadTick] = useState(0);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const [meResponse, rolesResponse] = await Promise.all([
        api.get("/auth/me"),
        api.get("/auth/roles"),
      ]);
      setProfile(meResponse.data?.data || null);
      setRoles(rolesResponse.data?.data?.roles || []);
    } catch (error) {
      setLoadError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings, loadTick]);

  const company = profile?.activeCompany || contextCompany || null;
  const user = profile?.user || null;
  const currentRole = company?.role_name || user?.role || null;
  const permissions = profile?.permissions || [];

  const permissionMatrix = useMemo(() => {
    const allPermissions = new Set();
    for (const role of roles) {
      for (const permission of role.permissions || []) {
        if (permission !== "*") allPermissions.add(permission);
      }
    }
    return [...allPermissions].sort();
  }, [roles]);

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setPasswordError("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      onPasswordChanged?.(
        "Password updated. Please sign in again with your new password."
      );
    } catch (error) {
      setPasswordError(getApiErrorMessage(error));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    let fallbackUsed = false;
    try {
      if (typeof onLogout === "function") {
        await onLogout();
      } else {
        fallbackUsed = true;
        await api.post("/auth/logout");
      }
    } catch (error) {
      console.error("Logout request failed:", error);
    } finally {
      if (fallbackUsed) {
        clearAccessToken();
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      setLoggingOut(false);
    }
  };

  return (
    <div className="settings-page">
      <div className="settings-page__head">
        <div>
          <span className="settings-page__eyebrow">Workspace &amp; account</span>
          <h1>Settings</h1>
          <p className="settings-page__subtitle">
            Review your company profile, role permissions, and account security.
          </p>
        </div>
        <div className="settings-page__actions">
          <button
            type="button"
            className="settings-btn settings-btn--ghost"
            onClick={() => {
              setLoading(true);
              setLoadError("");
              setLoadTick((tick) => tick + 1);
            }}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            className="settings-btn settings-btn--danger"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut size={15} />
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="settings-alert settings-alert--error" role="alert">
          {loadError}
        </div>
      )}

      <div className="settings-grid">
        <section className="settings-card settings-card--company">
          <div className="settings-card__head">
            <Building2 size={18} />
            <h2>Company Profile</h2>
          </div>
          {loading ? (
            <p className="settings-muted">Loading workspace details...</p>
          ) : (
            <dl className="settings-dl">
              <div>
                <dt>Company</dt>
                <dd>{company?.company_name || company?.name || "No active company"}</dd>
              </div>
              <div>
                <dt>Company code</dt>
                <dd>{company?.company_code || company?.code || "—"}</dd>
              </div>
              <div>
                <dt>Your role</dt>
                <dd>
                  <span className="settings-pill">{formatRole(currentRole)}</span>
                </dd>
              </div>
              <div>
                <dt>Account</dt>
                <dd>{user ? `${user.fullName} (${user.email})` : "—"}</dd>
              </div>
              <div>
                <dt>Workspace access</dt>
                <dd>
                  {profile?.isSystemAdmin ? (
                    <span className="settings-pill settings-pill--accent">
                      <ShieldCheck size={13} /> System administrator
                    </span>
                  ) : (
                    <span className="settings-pill">Company member</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Active permissions</dt>
                <dd>{permissions.includes("*") ? "All permissions (*)" : `${permissions.length} permissions`}</dd>
              </div>
            </dl>
          )}
        </section>

        <section className="settings-card settings-card--password">
          <div className="settings-card__head">
            <KeyRound size={18} />
            <h2>Change Password</h2>
          </div>
          <p className="settings-muted">
            Updating your password signs out your current session across devices.
          </p>
          {passwordError && (
            <div className="settings-alert settings-alert--error" role="alert">
              {passwordError}
            </div>
          )}
          <form className="settings-form" onSubmit={handlePasswordChange}>
            <label>
              <span>Current password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={(event) => {
                  setPasswordError("");
                  setPasswordForm((form) => ({
                    ...form,
                    currentPassword: event.target.value,
                  }));
                }}
                required
              />
            </label>
            <label>
              <span>New password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={passwordForm.newPassword}
                onChange={(event) => {
                  setPasswordError("");
                  setPasswordForm((form) => ({
                    ...form,
                    newPassword: event.target.value,
                  }));
                }}
                required
              />
            </label>
            <label>
              <span>Confirm new password</span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={passwordForm.confirmPassword}
                onChange={(event) => {
                  setPasswordError("");
                  setPasswordForm((form) => ({
                    ...form,
                    confirmPassword: event.target.value,
                  }));
                }}
                required
              />
            </label>
            <button
              type="submit"
              className="settings-btn settings-btn--primary"
              disabled={savingPassword}
            >
              {savingPassword ? "Updating..." : "Update password"}
            </button>
          </form>
        </section>
      </div>

      <section className="settings-card settings-card--matrix">
        <div className="settings-card__head">
          <Shield size={18} />
          <h2>Role Permission Matrix</h2>
        </div>
        <p className="settings-muted">
          Permissions granted to each role. Your active role is highlighted below.
        </p>
        {loading ? (
          <p className="settings-muted">Loading roles...</p>
        ) : roles.length === 0 ? (
          <p className="settings-muted">No roles available to display.</p>
        ) : (
          <div className="settings-matrix-wrap">
            <table className="settings-matrix">
              <thead>
                <tr>
                  <th>Permission</th>
                  {roles.map((role) => (
                    <th
                      key={role.id}
                      className={role.name === currentRole ? "settings-matrix__current" : ""}
                    >
                      {formatRole(role.name)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissionMatrix.map((permission) => (
                  <tr key={permission}>
                    <td className="settings-matrix__permission">
                      {formatLabel(permission)}
                    </td>
                    {roles.map((role) => {
                      const hasAll = (role.permissions || []).includes("*");
                      const granted =
                        hasAll || (role.permissions || []).includes(permission);
                      return (
                        <td
                          key={role.id}
                          className={
                            role.name === currentRole
                              ? "settings-matrix__current"
                              : ""
                          }
                        >
                          <span
                            className={
                              granted
                                ? "settings-check settings-check--yes"
                                : "settings-check settings-check--no"
                            }
                            aria-label={granted ? "Granted" : "Not granted"}
                          >
                            {granted ? "✓" : "—"}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
