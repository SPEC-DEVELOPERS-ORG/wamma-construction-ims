import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, LogOut, ShieldCheck } from 'lucide-react';
import logo from '../../assets/wamma-logo.png';
import sitepic from '../../assets/sitepic.jpg';
import { ROLE_LABELS, titleCase } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

function CompanySelectPage() {
  const navigate = useNavigate();
  const { memberships, activeCompanyId, selectCompany, logout } = useAdmin();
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
      navigate('/', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to select company workspace.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="adm-login-page"
      style={{
        backgroundImage: `linear-gradient(155deg, rgba(7, 29, 59, 0.94), rgba(16, 47, 102, 0.82), rgba(36, 107, 128, 0.72)), url(${sitepic})`,
      }}
    >
      <main className="adm-login-main" style={{ margin: 'auto' }}>
        <div className="adm-login-card">
          <div className="adm-login-head">
            <div className="adm-login-brand" style={{ marginBottom: 18 }}>
              <div className="adm-login-logo">
                <img src={logo} alt="Wamma logo" />
              </div>
              <div>
                <h1 style={{ margin: 0, fontSize: 22 }}>WAMMA</h1>
                <span>Construction IMS</span>
              </div>
            </div>
            <h2>Select Company Workspace</h2>
            <p>
              Your account has access to {memberships.length} active{' '}
              {memberships.length === 1 ? 'company' : 'companies'}. Choose a workspace to
              load company-scoped projects, inventory, requests, and finance data.
            </p>
          </div>

          <form className="adm-form" onSubmit={handleSubmit}>
            <div className="adm-field">
              <label>Available Companies</label>
              <div style={{ display: 'grid', gap: 10 }}>
                {memberships.map((membership) => {
                  const companyId = String(membership.company_id);
                  const isSelected = selected === companyId;
                  const role = String(membership.role_name || '').toLowerCase();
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
                        border: isSelected
                          ? '2px solid #1d4ed8'
                          : '1px solid #cbd5e1',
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
                          {ROLE_LABELS[role] || titleCase(role)}
                        </span>
                      </div>
                      <ShieldCheck size={16} color={isSelected ? '#1d4ed8' : '#94a3b8'} />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <div className="adm-error-box">{error}</div>}

            <button
              type="submit"
              className="adm-btn adm-btn-primary adm-btn-full"
              disabled={loading || !selected}
            >
              <span>{loading ? 'Loading workspace...' : 'Continue to Workspace'}</span>
              <ArrowRight size={16} />
            </button>

            <button
              type="button"
              className="adm-btn adm-btn-full"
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

export default CompanySelectPage;
