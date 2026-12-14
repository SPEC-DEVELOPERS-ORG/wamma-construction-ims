import { Building2, ShieldCheck, UserCheck } from 'lucide-react';

/**
 * Top application bar showing WCIMS tenant context and a lightweight user/role switcher
 * for testing request creation, manager approvals, and self-approval restrictions.
 */
export default function Header({ company, users, currentUser, onSwitchUser }) {
  return (
    <header className="wcims-header">
      <div className="wcims-header-inner">
        <div className="wcims-brand">
          <div className="wcims-brand-icon" aria-hidden="true">
            <Building2 size={22} />
          </div>
          <div>
            <div className="wcims-brand-eyebrow">
              <span>{company.code}</span>
              
            </div>
            <h1 className="wcims-brand-title">Material Requests &amp; Approvals</h1>
          </div>
        </div>

        <div className="wcims-header-controls">
          <div className="wcims-tenant-pill" title={`Active tenant isolation: ${company.id}`}>
            <ShieldCheck size={15} />
            <span>{company.name}</span>
            <code>{company.id}</code>
          </div>

          <div className="wcims-user-switcher">
            <label htmlFor="active-user-select" className="wcims-switcher-label">
              <UserCheck size={14} />
              <span>Active User</span>
            </label>
            <select
              id="active-user-select"
              className="wcims-select"
              value={currentUser.id}
              onChange={(e) => onSwitchUser(e.target.value)}
            >
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} — {user.role}
                </option>
              ))}
            </select>
            <span
              className={`wcims-role-chip ${
                currentUser.canApprove ? 'wcims-role-approver' : 'wcims-role-requester'
              }`}
            >
              {currentUser.canApprove ? 'Can Approve' : 'Requester Only'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
