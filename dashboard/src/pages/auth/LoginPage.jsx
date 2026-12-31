import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, {
  getApiErrorMessage,
  getRememberedEmail,
  getUserWithAdminFlag,
  setRememberedEmail,
} from "../../services/api";

function LoginPage({ onLogin, passwordNotice }) {
  const navigate = useNavigate();

  const [formData, setFormData] = useState(() => {
    const savedEmail = getRememberedEmail();
    return {
      email: savedEmail,
      password: "",
      remember: Boolean(savedEmail),
    };
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    setFormData({
      ...formData,
      [event.target.name]:
        event.target.type === "checkbox"
          ? event.target.checked
          : event.target.value,
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const email = formData.email.trim().toLowerCase();
      const response = await api.post("/auth/login", {
        email,
        password: formData.password,
      });
      const data = response.data?.data;
      const user = getUserWithAdminFlag(data);

      if (!data?.accessToken || !user.id) {
        throw new Error("Invalid login response from server.");
      }

      if (user.isSystemAdmin !== true) {
        throw new Error(
          "Access denied. System administrator privileges are required."
        );
      }

      setRememberedEmail(email, formData.remember);
      const result = onLogin(data.accessToken, formData.remember, {
        memberships: data.memberships || [],
      });
      navigate(
        result.needsCompanySelection ? "/select-company" : "/",
        { replace: true }
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Login failed. Please check your credentials.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark">W</div>
          <h1>WAMMA</h1>
          <p>CONSTRUCTION MANAGEMENT</p>
        </div>

        <div className="login-heading">
          <h2>Welcome Back</h2>
        </div>

        {passwordNotice && (
          <p className="login-notice" role="status">
            {passwordNotice}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email Address</label>
          <input
            id="email"
            type="email"
            name="email"
            placeholder="Enter your email"
            value={formData.email}
            onChange={handleChange}
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            name="password"
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleChange}
            required
          />

          <label className="login-remember" htmlFor="remember">
            <input
              id="remember"
              type="checkbox"
              name="remember"
              checked={formData.remember}
              onChange={handleChange}
            />
            <span>Remember me on this browser</span>
          </label>

          {error && <p className="login-error" role="alert">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;
