import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import wammaLogo from '../assets/wamma-logo.png';
import sitePic from '../assets/sitepic.jpg';
import { useApp } from '../hooks/useApp';

export default function LoginPage() {
  const { users, company, login } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from || '/';

  // Pre-fill with the default manager demo account so reviewers can test immediately
  const [email, setEmail] = useState(users[0]?.email || 'mekdes@wamma.demo');
  const [password, setPassword] = useState(users[0]?.password || 'Wamma@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      await login({ email, password, remember });
      navigate(redirectPath === '/login' ? '/' : redirectPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (user) => {
    setEmail(user.email);
    setPassword(user.password);
    setError('');
  };

  const handleQuickSignIn = async (user) => {
    setEmail(user.email);
    setPassword(user.password);
    setError('');
    setLoading(true);
    try {
      await login({ email: user.email, password: user.password, remember });
      navigate(redirectPath === '/login' ? '/' : redirectPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCredentials = (user) => {
    const text = `Email: ${user.email}\nPassword: ${user.password}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(user.id);
    window.setTimeout(() => setCopiedId(''), 1800);
  };

  return (
    <div className="wcims-login-page">
      {/* Left Brand Showcase Panel */}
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
              <span>Interactive UI Preview · Demo Mode</span>
            </div>
            <h2>Manage projects, material requests, inventory &amp; procurement in one workspace.</h2>
            <p>
              Built with multi-tenant isolation, role-based approval workflows, restricted
              self-approval protection, and permanently locked decision audit trails.
            </p>
          </div>

          <div className="wcims-login-features">
            <div className="wcims-login-feature">
              <ShieldCheck size={18} />
              <div>
                <strong>Strict Tenant Isolation</strong>
                <span>Scoped strictly to {company.id}</span>
              </div>
            </div>
            <div className="wcims-login-feature">
              <Lock size={18} />
              <div>
                <strong>Immutable Audit Trail</strong>
                <span>Decisions lock permanently after approval</span>
              </div>
            </div>
          </div>

          <p className="wcims-login-hero-footer">
            {company.name} ({company.code}) · {company.location}
          </p>
        </div>
      </aside>

      {/* Right Sign-In Form & Demo Credentials Panel */}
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
            <p>Sign in with a demo account below to explore the full interactive UI.</p>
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
                  placeholder="name@wamma.demo"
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
                  placeholder="Enter demo password"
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
              <span className="wcims-demo-pill">Demo Password: Wamma@2026</span>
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
                  <span>Sign In to Workspace</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          {/* Fake / Demo Account Quick Picker */}
          <div className="wcims-demo-accounts">
            <div className="wcims-demo-accounts-header">
              <span>Demo Accounts (Click to autofill or sign in)</span>
            </div>

            <div className="wcims-demo-grid">
              {users.map((user) => {
                const isSelected = email.toLowerCase() === user.email.toLowerCase();
                return (
                  <div
                    key={user.id}
                    className={`wcims-demo-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => handleQuickFill(user)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleQuickFill(user);
                      }
                    }}
                  >
                    <div className="wcims-demo-card-top">
                      <span
                        className="wcims-avatar wcims-avatar-sm"
                        style={{ backgroundColor: user.accentColor }}
                      >
                        {user.avatarInitials}
                      </span>
                      <div className="wcims-demo-card-meta">
                        <strong>{user.name}</strong>
                        <span
                          className={`wcims-role-chip ${
                            user.canApprove ? 'wcims-role-approver' : 'wcims-role-requester'
                          }`}
                        >
                          {user.role}
                        </span>
                      </div>
                    </div>

                    <div className="wcims-demo-cred-lines">
                      <code>{user.email}</code>
                      <code>{user.password}</code>
                    </div>

                    <div className="wcims-demo-card-actions">
                      <button
                        type="button"
                        className="wcims-btn-link"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyCredentials(user);
                        }}
                      >
                        {copiedId === user.id ? (
                          <>
                            <Check size={13} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="wcims-demo-enter-btn"
                        disabled={loading}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickSignIn(user);
                        }}
                      >
                        Sign in →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
