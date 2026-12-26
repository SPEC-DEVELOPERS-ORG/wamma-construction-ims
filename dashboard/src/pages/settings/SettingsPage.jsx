import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { ROLE_LABELS, titleCase } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

function SettingsPage() {
  const { adminUser, role, activeCompany, memberships, auditLogs, changePassword, addToast } = useAdmin();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to change password.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-two-col">
        <section className="adm-card">
          <h3>Active Session</h3>
          <p className="adm-muted" style={{ marginBottom: 14 }}>
            Authenticated against the live Wamma IMS API
          </p>
          <div className="adm-cred-box">
            <div className="adm-cred-row"><span>Account:</span><code>{adminUser.email || '—'}</code></div>
            <div className="adm-cred-row"><span>Name:</span><code>{adminUser.fullName || '—'}</code></div>
            <div className="adm-cred-row">
              <span>Role:</span>
              <span className="adm-badge adm-badge-green">{ROLE_LABELS[role] || titleCase(role)}</span>
            </div>
            <div className="adm-cred-row"><span>Company:</span><code>{activeCompany?.company_name || '—'}</code></div>
            <div className="adm-cred-row"><span>Company Code:</span><code>{activeCompany?.company_code || '—'}</code></div>
            <div className="adm-cred-row"><span>Memberships:</span><code>{memberships.length}</code></div>
          </div>
        </section>

        <section className="adm-card">
          <h3>Change Password</h3>
          <p className="adm-muted" style={{ marginBottom: 14 }}>
            Update your account password; a new sign-in will be required afterward.
          </p>
          <form className="adm-form" onSubmit={handleChangePassword}>
            <div className="adm-field">
              <label>Current Password *</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            <div className="adm-field">
              <label>New Password *</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower, number"
                autoComplete="new-password"
                required
              />
            </div>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              <KeyRound size={15} /> {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>

      <section className="adm-card">
        <div className="adm-panel-head">
          <div>
            <h3>Activity &amp; Approval Audit Log ({auditLogs.length})</h3>
            <p>Material request logs from the API and actions performed in this session</p>
          </div>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Module</th>
                <th>Action</th>
                <th>Target</th>
                <th>Actor</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr><td colSpan="6">No activity recorded yet.</td></tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.timestamp ? new Date(log.timestamp).toLocaleString() : '—'}</td>
                    <td><span className="adm-badge adm-badge-blue">{log.module}</span></td>
                    <td><strong>{log.action}</strong></td>
                    <td><code>{log.target || '—'}</code></td>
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

export default SettingsPage;
