import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, LogOut, ShieldCheck, Users } from 'lucide-react';
import wammaLogo from '../assets/wamma-logo.png';
import sitePic from '../assets/sitepic.jpg';
import { roleLabel } from '../data/constants';
import { getApiErrorMessage } from '../services/api';
import { useApp } from '../hooks/useApp';

export default function CompanySelectPage() {
  const { memberships, activeCompanyId, isSystemAdmin, selectCompany, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname
    ? location.state.from.pathname + (location.state.from.search || '') + (location.state.from.hash || '')
    : '/';
  const [selected, setSelected] = useState(() =>
    activeCompanyId ? String(activeCompanyId) : String(memberships[0]?.company_id ?? '')
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setError('');
    setLoading(true);
    try {
      await selectCompany(selected);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to select company workspace.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="wcims-login-page"
      style={{
        backgroundImage: `linear-gradient(155deg, rgba(7, 29, 59, 0.94), rgba(16, 47, 102, 0.82), rgba(36, 107, 128, 0.72)), url(${sitePic})`,
      }}
    >
      <main className="wcims-login-main">
        <div className="wcims-login-card">
          <div className="wcims-login-card-header">
            <div className="wcims-mobile-brand">
              <div className="wcims-login-logo-box wcims-login-logo-dark">
                <img src={wammaLogo} alt="Wamma Construction" />
              </div>
              <span>WAMMA Construction IMS</span>
            </div>
            <h2>Select Company Workspace</h2>
            <p>
              Your account has access to {memberships.length} active{' '}
              {memberships.length === 1 ? 'company' : 'companies'}. Choose a workspace to load
              company-scoped projects, inventory, requests, and finance data.
            </p>
          </div>

          <form className="wcims-login-form" onSubmit={handleSubmit}>
            <div className="wcims-field">
              <label>Available Companies</label>
              <div style={{ display: 'grid', gap: 10 }}>
                {memberships.map((membership) => {
                  const companyId = String(membership.company_id);
                  const isSelected = selected === companyId;
                  return (
                    <button
                      key={companyId}
                      type="button"
                      onClick={() => setSelected(companyId)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: 10,
                        border: isSelected ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                        background: isSelected ? '#eff6ff' : '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <Building2 size={20} color="#1d4ed8" />
                      <div style={{ flex: 1 }}>
                        <strong style={{ display: 'block', color: '#0f172a' }}>
                          {membership.company_name || `Company #${companyId}`}
                        </strong>
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          {membership.company_code ? `${membership.company_code} · ` : ''}
                          {roleLabel(membership.role_name)}
                        </span>
                      </div>
                      <ShieldCheck size={16} color={isSelected ? '#1d4ed8' : '#94a3b8'} />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="wcims-alert wcims-alert-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="wcims-btn wcims-btn-primary wcims-btn-full"
              disabled={loading || !selected}
            >
              {loading ? (
                <>
                  <span className="wcims-spinner" aria-hidden="true" />
                  <span>Loading workspace...</span>
                </>
              ) : (
                <>
                  <span>Continue to Workspace</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>

            {isSystemAdmin && (
              <button
                type="button"
                className="wcims-btn wcims-btn-full"
                onClick={() => navigate('/company-admin')}
                style={{ justifyContent: 'center' }}
              >
                <Users size={15} />
                <span>Manage Companies &amp; Invitations</span>
              </button>
            )}

            <button
              type="button"
              className="wcims-btn wcims-btn-full"
              onClick={logout}
              style={{ justifyContent: 'center' }}
            >
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
