import { useState } from 'react';
import { Check, RotateCcw, Save, ShieldCheck, X } from 'lucide-react';
import { RBAC_MATRIX } from '../data/mockRequests';
import { useApp } from '../hooks/useApp';

function ProfileForm({ currentUser, onSave }) {
  const [name, setName] = useState(currentUser.name);
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [department, setDepartment] = useState(currentUser.department || '');

  const handleSave = (e) => {
    e.preventDefault();
    onSave({ name, phone, department });
  };

  return (
    <form className="wcims-form" onSubmit={handleSave}>
      <div className="wcims-field">
        <label htmlFor="prof-name">Full Name</label>
        <input
          id="prof-name"
          className="wcims-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="wcims-field">
        <label htmlFor="prof-email">Demo Email (read-only)</label>
        <input
          id="prof-email"
          className="wcims-input"
          value={currentUser.email}
          disabled
        />
      </div>
      <div className="wcims-field-row">
        <div className="wcims-field">
          <label htmlFor="prof-phone">Phone</label>
          <input
            id="prof-phone"
            className="wcims-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="wcims-field">
          <label htmlFor="prof-dept">Department</label>
          <input
            id="prof-dept"
            className="wcims-input"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          />
        </div>
      </div>
      <button type="submit" className="wcims-btn wcims-btn-primary">
        <Save size={15} />
        <span>Save Profile</span>
      </button>
    </form>
  );
}

export default function SettingsPage() {
  const { currentUser, company, updateProfile, resetDemoData } = useApp();

  return (
    <div className="wcims-stack-lg">
      <div className="wcims-two-col">
        <section className="wcims-card wcims-stack-md">
          <div className="wcims-section-head">
            <div>
              <h3>Active User Profile</h3>
              <p>Changes update immediately across the top bar and new submissions</p>
            </div>
          </div>

          <ProfileForm
            key={currentUser.id}
            currentUser={currentUser}
            onSave={updateProfile}
          />
        </section>

        <section className="wcims-card wcims-stack-md">
          <div className="wcims-section-head">
            <div>
              <h3>Tenant Workspace &amp; Demo Controls</h3>
              <p>Local persistence status and multi-tenant isolation summary</p>
            </div>
          </div>

          <div className="wcims-notice wcims-notice-info">
            <ShieldCheck size={18} />
            <div>
              <strong>Multi-Tenant Isolation Active:</strong> You are signed into{' '}
              <strong>{company.name}</strong> (<code>{company.id}</code>). External tenant
              records such as <code>MR-EXT-999</code> and <code>proj-other-01</code> are
              automatically filtered out across every page.
            </div>
          </div>

          <div className="wcims-reset-box">
            <div>
              <strong>Reset Demo Data</strong>
              <p>
                Restores all projects, material requests, inventory quantities, purchase
                orders, and audit logs back to the default showcase seed.
              </p>
            </div>
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={resetDemoData}
            >
              <RotateCcw size={15} />
              <span>Reset Demo Data</span>
            </button>
          </div>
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
                    <strong>{row.role}</strong>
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
    </div>
  );
}
