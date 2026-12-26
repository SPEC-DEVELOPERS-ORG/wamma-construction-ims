import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import logo from '../../assets/wamma-logo.png';
import sitepic from '../../assets/sitepic.jpg';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAdmin();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await login({ email, password, remember });
      navigate(result.needsCompanySelection ? '/select-company' : '/', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Login failed. Check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="adm-login-page">
      <aside
        className="adm-login-hero"
        style={{
          backgroundImage: `linear-gradient(155deg, rgba(7, 29, 59, 0.94), rgba(16, 47, 102, 0.82), rgba(36, 107, 128, 0.72)), url(${sitepic})`,
        }}
      >
        <div className="adm-login-hero-inner">
          <div className="adm-login-brand">
            <div className="adm-login-logo">
              <img src={logo} alt="Wamma logo" />
            </div>
            <div>
              <h1>WAMMA</h1>
              <span>Construction IMS</span>
            </div>
          </div>

          <div className="adm-login-copy">
            <span className="adm-eyebrow">
              <ShieldCheck size={14} /> Company-Scoped Access
            </span>
            <h2>Manage projects, people, stock, and finance against live company data.</h2>
            <p>
              Sign in with your Wamma IMS account to access your assigned company workspace,
              role-based modules, material approvals, inventory, procurement, and reports.
            </p>
          </div>

          <div className="adm-login-stats">
            <div>
              <strong>10+</strong>
              <span>Connected Modules</span>
            </div>
            <div>
              <strong>8</strong>
              <span>RBAC Roles</span>
            </div>
            <div>
              <strong>Live</strong>
              <span>Audit &amp; Reports</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="adm-login-main">
        <div className="adm-login-card">
          <div className="adm-login-head">
            <h2>Sign In</h2>
            <p>Enter your Wamma IMS credentials to continue.</p>
          </div>

          <form className="adm-form" onSubmit={handleSubmit}>
            <div className="adm-field">
              <label htmlFor="adm-email">Email Address</label>
              <div className="adm-input-wrap">
                <Mail size={16} className="adm-input-icon" />
                <input
                  id="adm-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@wamma.com"
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="adm-field">
              <label htmlFor="adm-password">Password</label>
              <div className="adm-input-wrap">
                <Lock size={16} className="adm-input-icon" />
                <input
                  id="adm-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="adm-pw-toggle"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <label className="adm-remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span>Keep me signed in</span>
            </label>

            {error && <div className="adm-error-box">{error}</div>}

            <button type="submit" className="adm-btn adm-btn-primary adm-btn-full" disabled={loading}>
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight size={16} />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export default LoginPage;
