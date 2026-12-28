import { useState } from 'react';
import { AlertCircle, Check, KeyRound, ShieldCheck, X } from 'lucide-react';
import { RBAC_MATRIX, roleLabel } from '../data/constants';
import { getApiErrorMessage } from '../services/api';
import { formatTimestamp } from '../services/requestService';
import { useApp } from '../hooks/useApp';

export default function SettingsPage() {
  const {
    currentUser,
    role,
    activeCompany,
    memberships,
    auditLogs,
    changePassword,
    addToast,
  } = useApp();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setFormError('');
    if (newPassword !== confirmPassword) {
      setFormError('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const message = getApiErrorMessage(err, 'Unable to change password.');
      setFormError(message);
      addToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="wcims-stack-lg">
      <div className="wcims-two-col">
        <section className="wcims-card wcims-stack-md">
          <div className="wcims-section-head">
            <div>
              <h3>Active Session</h3>
              <p>Authenticated against the live Wamma IMS API</p>
            </div>
          </div>

          <div className="wcims-notice wcims-notice-info">
            <ShieldCheck size={18} />
            <div>
              <strong>{currentUser?.fullName || currentUser?.email || 'User'}</strong> ·{' '}
              {roleLabel(role)}
              <br />
              {currentUser?.email} · {activeCompany?.company_name || 'No active company'} (
              <code>{activeCompany?.company_code || '—'}</code>) · {memberships.length}{' '}
              membership(s)
            </div>
          </div>
        </section>

        <section className="wcims-card wcims-stack-md">
          <div className="wcims-section-head">
            <div>
              <h3>Change Password</h3>
              <p>Update your account password; a new sign-in will be required afterward.</p>
            </div>
          </div>

          <form className="wcims-form" onSubmit={handleChangePassword}>
            <div className="wcims-field">
              <label htmlFor="settings-current-password">Current Password</label>
              <input
                id="settings-current-password"
                type="password"
                className="wcims-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="settings-new-password">New Password</label>
              <input
                id="settings-new-password"
                type="password"
                className="wcims-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower, number"
                autoComplete="new-password"
                required
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="settings-confirm-password">Confirm New Password</label>
              <input
                id="settings-confirm-password"
                type="password"
                className="wcims-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            {formError && (
              <div className="wcims-alert wcims-alert-error" role="alert">
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              <KeyRound size={15} />
              <span>{saving ? 'Updating...' : 'Update Password'}</span>
            </button>
          </form>
        </section>
      </div>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-section-head">
          <div>
            <h3>Role-Based Access Control (RBAC) Matrix</h3>
            <p>Aligned with WCIMS backend permissions and business rules (BR-01, BR-08, BR-09)</p>
          </div>
        </div>

        <div className="wcims-table-scroll">
          <table className="wcims-data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Submit Requests</th>
                <th>Approve / Reject</th>
                <th>Self-Approval (BR-09)</th>
                <th>Manage Projects</th>
                <th>Manage Inventory</th>
                <th>Procurement POs</th>
              </tr>
            </thead>
            <tbody>
              {RBAC_MATRIX.map((row) => (
                <tr key={row.role}>
                  <td>
                    <strong>{roleLabel(row.role)}</strong>
                  </td>
                  {[
                    row.submit,
                    row.approve,
                    row.selfApprove,
                    row.projects,
                    row.inventory,
                    row.procurement,
                  ].map((allowed, idx) => (
                    <td key={idx}>
                      {allowed ? (
                        <span className="wcims-check-yes">
                          <Check size={14} /> Yes
                        </span>
                      ) : (
                        <span className="wcims-check-no">
                          <X size={14} /> No
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-section-head">
          <div>
            <h3>Activity &amp; Approval Audit Log ({auditLogs.length})</h3>
            <p>Material request logs from the API and actions performed in this session</p>
          </div>
        </div>

        <div className="wcims-table-scroll">
          <table className="wcims-data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Category</th>
                <th>Action</th>
                <th>Target</th>
                <th>Actor</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan="6">No activity recorded yet.</td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatTimestamp(log.timestamp)}</td>
                    <td>
                      <span className="wcims-category-pill">{log.category}</span>
                    </td>
                    <td>
                      <strong>{log.action}</strong>
                    </td>
                    <td>
                      <code className="wcims-code-id">{log.target}</code>
                    </td>
                    <td>{log.actor}</td>
                    <td>{log.detail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
