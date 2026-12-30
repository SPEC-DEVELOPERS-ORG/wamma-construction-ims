import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { ROLE_OPTIONS, ROLE_LABELS } from '../data/constants';
import api, { getApiErrorMessage } from '../services/api';
import { formatTimestamp } from '../services/requestService';
import { useApp } from '../hooks/useApp';
import './CompanyAdminPage.css';

const COMPANY_STATUSES = ['PENDING', 'APPROVED', 'SUSPENDED'];
const INVITABLE_ROLES = ROLE_OPTIONS.filter((role) => role !== 'administrator');
const PAGE_SIZE = 20;
const BULK_LIMIT = 100;

function statusClass(status) {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'approved' || normalized === 'accepted') return 'wcims-badge-approved';
  if (normalized === 'suspended' || normalized === 'revoked' || normalized === 'rejected') return 'wcims-badge-rejected';
  if (normalized === 'expired') return 'wcims-badge-neutral';
  return 'wcims-badge-pending';
}

async function fetchAllCompanies(params = {}) {
  const items = [];
  let page = 1;
  for (;;) {
    const res = await api.get('/companies', {
      params: { ...params, limit: BULK_LIMIT, page },
    });
    const data = res.data?.data;
    const batch = Array.isArray(data?.items) ? data.items : [];
    items.push(...batch);
    if (batch.length === 0 || !data?.pagination?.hasNextPage) break;
    page += 1;
  }
  return items;
}

function PaginationBar({ pagination, page: activePage, disabled, onChange, label }) {
  if (!pagination) return null;
  const { total = 0, totalPages = 1, hasPrevPage, hasNextPage } = pagination;
  const page = activePage ?? pagination.page ?? 1;
  return (
    <div className="company-admin-pagination">
      <span>
        {label}: {total} · Page {page} of {totalPages}
      </span>
      <div className="wcims-action-buttons">
        <button
          type="button"
          className="wcims-btn wcims-btn-sm wcims-btn-ghost"
          disabled={disabled || !hasPrevPage}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={14} />
          Previous
        </button>
        <button
          type="button"
          className="wcims-btn wcims-btn-sm wcims-btn-ghost"
          disabled={disabled || !hasNextPage}
          onClick={() => onChange(page + 1)}
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export default function CompanyAdminPage() {
  const { isSystemAdmin, addToast } = useApp();

  const [companies, setCompanies] = useState([]);
  const [companyPagination, setCompanyPagination] = useState(null);
  const [companyPage, setCompanyPage] = useState(1);
  const [appliedCompanyPage, setAppliedCompanyPage] = useState(1);
  const [invitations, setInvitations] = useState([]);
  const [invitationPagination, setInvitationPagination] = useState(null);
  const [invitationPage, setInvitationPage] = useState(1);
  const [appliedInvitationPage, setAppliedInvitationPage] = useState(1);
  const [eligibleCompanies, setEligibleCompanies] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const [companyForm, setCompanyForm] = useState({ name: '', code: '', status: 'PENDING' });
  const [inviteForm, setInviteForm] = useState({
    companyId: '',
    email: '',
    roleName: INVITABLE_ROLES[0],
    expiresInDays: '7',
  });
  const [issuedToken, setIssuedToken] = useState(null);

  const reportError = useCallback(
    (err, fallback) => {
      const message = getApiErrorMessage(err, fallback);
      setError(message);
      addToast(message, 'error');
    },
    [addToast],
  );

  const loadRoles = useCallback(async () => {
    const roleRes = await api.get('/companies/roles');
    setRoles(
      Array.isArray(roleRes.data?.data)
        ? roleRes.data.data
        : roleRes.data?.data?.roles || [],
    );
  }, []);

  const loadApprovedCompanies = useCallback(async () => {
    setEligibleCompanies(await fetchAllCompanies({ status: 'APPROVED' }));
  }, []);

  const loadCompanies = useCallback(async (page) => {
    const res = await api.get('/companies', { params: { page, limit: PAGE_SIZE } });
    setCompanies(res.data?.data?.items || []);
    setCompanyPagination(res.data?.data?.pagination || null);
    setAppliedCompanyPage(page);
  }, []);

  const loadInvitations = useCallback(async (page) => {
    const res = await api.get('/companies/invitations', {
      params: { page, limit: PAGE_SIZE },
    });
    setInvitations(res.data?.data?.items || []);
    setInvitationPagination(res.data?.data?.pagination || null);
    setAppliedInvitationPage(page);
  }, []);

  const loadInitial = useCallback(
    async (companyTarget = 1, invitationTarget = 1) => {
      setLoading(true);
      try {
        await Promise.all([
          loadRoles(),
          loadApprovedCompanies(),
          loadCompanies(companyTarget),
          loadInvitations(invitationTarget),
        ]);
        setError('');
      } catch (err) {
        reportError(err, 'Unable to load company administration data.');
      } finally {
        setLoading(false);
      }
    },
    [loadRoles, loadApprovedCompanies, loadCompanies, loadInvitations, reportError],
  );

  useEffect(() => {
    if (isSystemAdmin) loadInitial(1, 1);
  }, [isSystemAdmin, loadInitial]);

  useEffect(() => {
    if (!isSystemAdmin || companyPage === appliedCompanyPage) return;
    loadCompanies(companyPage).catch((err) =>
      reportError(err, 'Unable to load companies.'),
    );
  }, [isSystemAdmin, companyPage, appliedCompanyPage, loadCompanies, reportError]);

  useEffect(() => {
    if (!isSystemAdmin || invitationPage === appliedInvitationPage) return;
    loadInvitations(invitationPage).catch((err) =>
      reportError(err, 'Unable to load invitations.'),
    );
  }, [isSystemAdmin, invitationPage, appliedInvitationPage, loadInvitations, reportError]);

  const approvedCompanies = eligibleCompanies;

  const runAction = async (key, fn, successMessage, refresh) => {
    setBusyKey(key);
    try {
      await fn();
      if (successMessage) addToast(successMessage);
      if (refresh) await refresh();
      setError('');
      return true;
    } catch (err) {
      reportError(err, 'Action failed.');
      return false;
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateCompany = async (event) => {
    event.preventDefault();
    const ok = await runAction(
      'create-company',
      () => api.post('/companies', companyForm),
      'Company registered.',
      async () => {
        setCompanyPage(1);
        setAppliedCompanyPage(1);
        await Promise.all([loadCompanies(1), loadApprovedCompanies()]);
      },
    );
    if (ok) setCompanyForm({ name: '', code: '', status: 'PENDING' });
  };

  const handleStatusChange = (company, nextStatus) => {
    const action = nextStatus === 'APPROVED' ? 'approve' : 'suspend';
    runAction(
      `company-${company.id}-${action}`,
      () => api.patch(`/companies/${company.id}/${action}`),
      `Company ${action === 'approve' ? 'approved' : 'suspended'}.`,
      () => Promise.all([loadCompanies(appliedCompanyPage), loadApprovedCompanies()]),
    );
  };

  const handleInviteUser = async (event) => {
    event.preventDefault();
    const companyId = Number(inviteForm.companyId);
    const ok = await runAction(
      'invite',
      async () => {
        const res = await api.post(`/companies/${companyId}/invitations`, {
          email: inviteForm.email,
          roleName: inviteForm.roleName,
          expiresInDays: Number(inviteForm.expiresInDays),
        });
        setIssuedToken({
          email: inviteForm.email,
          token: res.data?.data?.token,
        });
      },
      'Invitation created.',
      async () => {
        setCompanies((rows) =>
          rows.map((company) =>
            company.id === companyId
              ? {
                  ...company,
                  pending_invitations: (company.pending_invitations || 0) + 1,
                }
              : company,
          ),
        );
        await loadInvitations(appliedInvitationPage);
      },
    );
    if (ok) setInviteForm((form) => ({ ...form, email: '' }));
  };

  const handleCopyToken = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard is unavailable.');
      }
      await navigator.clipboard.writeText(issuedToken.token);
      addToast('Invitation token copied.');
    } catch {
      addToast('Unable to copy invitation token.', 'error');
    }
  };

  const handleRevoke = (invitation) => {
    runAction(
      `revoke-${invitation.id}`,
      () => api.post(`/companies/invitations/${invitation.id}/revoke`),
      'Invitation revoked.',
      async () => {
        setCompanies((rows) =>
          rows.map((company) =>
            company.id === invitation.company_id
              ? {
                  ...company,
                  pending_invitations: Math.max(
                    0,
                    (company.pending_invitations || 0) - 1,
                  ),
                }
              : company,
          ),
        );
        await loadInvitations(appliedInvitationPage);
      },
    );
  };

  if (!isSystemAdmin) {
    return (
      <div className="wcims-stack-lg">
        <section className="wcims-card company-admin-denied">
          <ShieldAlert size={28} />
          <h2>Administrator access required</h2>
          <p>Only system administrators can manage companies and invitations.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="wcims-stack-lg company-admin-page">
      <div className="wcims-section-head">
        <div>
          <h2>Company &amp; Invitation Administration</h2>
          <p>Approve companies, invite users, and manage pending invitations.</p>
        </div>
        <button
          type="button"
          className="wcims-btn wcims-btn-ghost wcims-btn-sm"
          onClick={() => loadInitial(companyPage, invitationPage)}
          disabled={loading}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="wcims-notice wcims-notice-warning" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="wcims-btn wcims-btn-sm wcims-btn-ghost"
            onClick={() => loadInitial(companyPage, invitationPage)}
          >
            Retry
          </button>
        </div>
      )}

      {issuedToken?.token && (
        <div className="wcims-notice wcims-notice-info company-admin-token">
          <Mail size={18} />
          <div>
            <strong>One-time invitation token for {issuedToken.email}</strong>
            <p>
              Share this token with the invited user. It will not be shown again.
            </p>
            <code>{issuedToken.token}</code>
            <button
              type="button"
              className="wcims-btn wcims-btn-ghost wcims-btn-xs"
              onClick={handleCopyToken}
            >
              <Copy size={13} />
              Copy token
            </button>
          </div>
          <button
            type="button"
            className="wcims-btn-icon-subtle"
            aria-label="Dismiss token"
            onClick={() => setIssuedToken(null)}
          >
            <XCircle size={16} />
          </button>
        </div>
      )}

      <div className="wcims-two-col">
        <section className="wcims-card wcims-stack-md">
          <div className="wcims-section-head">
            <div>
              <h3>Register Company</h3>
              <p>New companies start as PENDING until approved.</p>
            </div>
            <Building2 size={18} />
          </div>
          <form className="wcims-form" onSubmit={handleCreateCompany}>
            <div className="wcims-field">
              <label htmlFor="ca-company-name">Company name</label>
              <input
                id="ca-company-name"
                className="wcims-input"
                value={companyForm.name}
                onChange={(e) => setCompanyForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Wamma Construction"
                minLength={2}
                maxLength={150}
                required
              />
            </div>
            <div className="wcims-field-row">
              <div className="wcims-field">
                <label htmlFor="ca-company-code">Company code</label>
                <input
                  id="ca-company-code"
                  className="wcims-input"
                  value={companyForm.code}
                  onChange={(e) => setCompanyForm((f) => ({ ...f, code: e.target.value }))}
                  placeholder="WAMMA"
                  minLength={2}
                  maxLength={50}
                  required
                />
              </div>
              <div className="wcims-field">
                <label htmlFor="ca-company-status">Initial status</label>
                <select
                  id="ca-company-status"
                  className="wcims-select"
                  value={companyForm.status}
                  onChange={(e) => setCompanyForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {COMPANY_STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="wcims-btn wcims-btn-primary"
              disabled={busyKey === 'create-company'}
            >
              Register company
            </button>
          </form>
        </section>

        <section className="wcims-card wcims-stack-md">
          <div className="wcims-section-head">
            <div>
              <h3>Invite User</h3>
              <p>Approved companies only. The token is returned once.</p>
            </div>
            <UserPlus size={18} />
          </div>
          <form className="wcims-form" onSubmit={handleInviteUser}>
            <div className="wcims-field">
              <label htmlFor="ca-invite-company">Company</label>
              <select
                id="ca-invite-company"
                className="wcims-select"
                value={inviteForm.companyId}
                onChange={(e) => setInviteForm((f) => ({ ...f, companyId: e.target.value }))}
                required
              >
                <option value="">Select an approved company</option>
                {approvedCompanies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name} ({company.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="wcims-field-row">
              <div className="wcims-field">
                <label htmlFor="ca-invite-email">Email</label>
                <input
                  id="ca-invite-email"
                  type="email"
                  className="wcims-input"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="user@company.com"
                  required
                />
              </div>
              <div className="wcims-field">
                <label htmlFor="ca-invite-role">Role</label>
                <select
                  id="ca-invite-role"
                  className="wcims-select"
                  value={inviteForm.roleName}
                  onChange={(e) => setInviteForm((f) => ({ ...f, roleName: e.target.value }))}
                >
                  {INVITABLE_ROLES.map((role) => (
                    <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="wcims-field">
              <label htmlFor="ca-invite-expiry">Expires in (days)</label>
              <input
                id="ca-invite-expiry"
                type="number"
                className="wcims-input"
                min={1}
                max={30}
                value={inviteForm.expiresInDays}
                onChange={(e) => setInviteForm((f) => ({ ...f, expiresInDays: e.target.value }))}
                required
              />
            </div>
            <button
              type="submit"
              className="wcims-btn wcims-btn-primary"
              disabled={busyKey === 'invite' || approvedCompanies.length === 0}
            >
              Send invitation
            </button>
          </form>
        </section>
      </div>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-section-head">
          <div>
            <h3>Companies</h3>
            <p>{companyPagination?.total ?? companies.length} registered company(ies)</p>
          </div>
        </div>
        <div className="wcims-table-scroll">
          <table className="wcims-table company-admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Company</th>
                <th>Code</th>
                <th>Status</th>
                <th>Members</th>
                <th>Pending invites</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.length === 0 ? (
                <tr>
                  <td colSpan={8} className="company-admin-empty">
                    {loading ? 'Loading companies...' : 'No companies registered yet.'}
                  </td>
                </tr>
              ) : (
                companies.map((company) => (
                  <tr key={company.id}>
                    <td>{company.id}</td>
                    <td>{company.name}</td>
                    <td><code>{company.code}</code></td>
                    <td>
                      <span className={`wcims-badge ${statusClass(company.status)}`}>
                        {company.status}
                      </span>
                    </td>
                    <td>{company.active_members ?? 0}</td>
                    <td>{company.pending_invitations ?? 0}</td>
                    <td>{formatTimestamp(company.created_at)}</td>
                    <td>
                      <div className="wcims-action-buttons">
                        {company.status !== 'APPROVED' && (
                          <button
                            type="button"
                            className="wcims-btn wcims-btn-sm wcims-btn-approve"
                            disabled={busyKey.startsWith(`company-${company.id}`)}
                            onClick={() => handleStatusChange(company, 'APPROVED')}
                          >
                            <CheckCircle2 size={13} />
                            Approve
                          </button>
                        )}
                        {company.status !== 'SUSPENDED' && (
                          <button
                            type="button"
                            className="wcims-btn wcims-btn-sm wcims-btn-reject"
                            disabled={busyKey.startsWith(`company-${company.id}`)}
                            onClick={() => handleStatusChange(company, 'SUSPENDED')}
                          >
                            Suspend
                          </button>
                        )}
                        {company.status === 'APPROVED' && (
                          <button
                            type="button"
                            className="wcims-btn wcims-btn-sm wcims-btn-ghost"
                            onClick={() =>
                              setInviteForm((f) => ({ ...f, companyId: String(company.id) }))
                            }
                          >
                            Invite
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          pagination={companyPagination}
          page={appliedCompanyPage}
          disabled={loading || Boolean(busyKey)}
          onChange={setCompanyPage}
          label="Companies"
        />
      </section>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-section-head">
          <div>
            <h3>Invitations</h3>
            <p>{invitationPagination?.total ?? invitations.length} invitation(s)</p>
          </div>
        </div>
        <div className="wcims-table-scroll">
          <table className="wcims-table company-admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Company</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Expires</th>
                <th>Invited by</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {invitations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="company-admin-empty">
                    {loading ? 'Loading invitations...' : 'No invitations yet.'}
                  </td>
                </tr>
              ) : (
                invitations.map((invitation) => (
                  <tr key={invitation.id}>
                    <td>{invitation.id}</td>
                    <td>{invitation.company_name || invitation.company_id}</td>
                    <td>{invitation.email}</td>
                    <td>{ROLE_LABELS[invitation.role_name] || invitation.role_name}</td>
                    <td>
                      <span
                        className={`wcims-badge ${statusClass(
                          invitation.effective_status || invitation.status,
                        )}`}
                      >
                        {invitation.effective_status || invitation.status}
                      </span>
                    </td>
                    <td>{formatTimestamp(invitation.expires_at)}</td>
                    <td>{invitation.invited_by_name || '—'}</td>
                    <td>
                      {(invitation.effective_status || invitation.status) === 'PENDING' && (
                        <button
                          type="button"
                          className="wcims-btn wcims-btn-sm wcims-btn-reject"
                          disabled={busyKey === `revoke-${invitation.id}`}
                          onClick={() => handleRevoke(invitation)}
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          pagination={invitationPagination}
          page={appliedInvitationPage}
          disabled={loading || Boolean(busyKey)}
          onChange={setInvitationPage}
          label="Invitations"
        />
      </section>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-section-head">
          <div>
            <h3>Roles Overview</h3>
            <p>Available roles and permission counts for company invitations.</p>
          </div>
          <ShieldCheck size={18} />
        </div>
        <div className="wcims-table-scroll">
          <table className="wcims-table company-admin-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Description</th>
                <th>Permissions</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id}>
                  <td>{ROLE_LABELS[role.name] || role.name}</td>
                  <td>{role.description || '—'}</td>
                  <td>
                    {(role.permissions || []).includes('*')
                      ? 'All permissions (*)'
                      : `${(role.permissions || []).length} permissions`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
