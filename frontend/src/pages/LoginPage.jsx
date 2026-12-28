import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import wammaLogo from '../assets/wamma-logo.png';
import sitePic from '../assets/sitepic.jpg';
import { EMAIL_KEY, getApiErrorMessage, readRememberedItem, setRememberedItem } from '../services/api';
import { useApp } from '../hooks/useApp';

export default function LoginPage() {
  const { login } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from || '/';

  const rememberedEmail = readRememberedItem(EMAIL_KEY) || '';
  const [email, setEmail] = useState(rememberedEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(Boolean(rememberedEmail));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const result = await login({ email: normalizedEmail, password, remember });
      setRememberedItem(EMAIL_KEY, remember ? normalizedEmail : '', remember);
      navigate(result.needsCompanySelection ? '/select-company' : redirectPath, {
        replace: true,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to sign in. Check your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wcims-login-page">
      <aside
        className="wcims-login-hero"
        style={{
          backgroundImage: `linear-gradient(160deg, rgba(7, 29, 59, 0.93) 0%, rgba(16, 49, 98, 0.82) 55%, rgba(29, 78, 216, 0.72) 100%), url(${sitePic})`,
        }}
      >
        <div className="wcims-login-hero-inner">
          <div className="wcims-login-brand">
            <div className="wcims-login-logo-box">
              <img src={wammaLogo} alt="Wamma Construction" />
            </div>
            <div>
              <h1>WAMMA</h1>
              <span>Construction Integrated Management</span>
            </div>
          </div>

          <div className="wcims-login-hero-copy">
            <div className="wcims-hero-badge">
              <Sparkles size={14} />
              <span>Company-Scoped Access</span>
            </div>
            <h2>Manage projects, material requests, inventory &amp; procurement in one workspace.</h2>
            <p>
              Sign in with your Wamma IMS account to access live company-scoped projects,
              role-based approval workflows, inventory, procurement, and audit trails.
            </p>
          </div>

          <div className="wcims-login-features">
            <div className="wcims-login-feature">
              <ShieldCheck size={18} />
              <div>
                <strong>Role-Based Permissions</strong>
                <span>Access enforced by your assigned company role</span>
              </div>
            </div>
            <div className="wcims-login-feature">
              <Lock size={18} />
              <div>
                <strong>Immutable Audit Trail</strong>
                <span>Every decision is recorded against the backend</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main className="wcims-login-main">
        <div className="wcims-login-card">
          <div className="wcims-login-card-header">
            <div className="wcims-mobile-brand">
              <div className="wcims-login-logo-box wcims-login-logo-dark">
                <img src={wammaLogo} alt="Wamma Construction" />
              </div>
              <span>WAMMA Construction IMS</span>
            </div>
            <h2>Welcome back</h2>
            <p>Sign in with your Wamma IMS credentials to continue.</p>
          </div>

          <form className="wcims-login-form" onSubmit={handleSubmit} noValidate>
            <div className="wcims-field">
              <label htmlFor="login-email">Email Address</label>
              <div className="wcims-input-icon-wrap">
                <Mail size={16} className="wcims-input-icon" />
                <input
                  id="login-email"
                  type="email"
                  className="wcims-input wcims-input-with-icon"
                  placeholder="you@wamma.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  required
                />
              </div>
            </div>

            <div className="wcims-field">
              <label htmlFor="login-password">Password</label>
              <div className="wcims-input-icon-wrap">
                <Lock size={16} className="wcims-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="wcims-input wcims-input-with-icon wcims-input-with-trailing"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  required
                />
                <button
                  type="button"
                  className="wcims-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="wcims-login-options">
              <label className="wcims-checkbox-label">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>Keep me signed in on this browser</span>
              </label>
            </div>

            {error && (
              <div className="wcims-alert wcims-alert-error" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="wcims-btn wcims-btn-primary wcims-btn-full wcims-login-submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="wcims-spinner" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
