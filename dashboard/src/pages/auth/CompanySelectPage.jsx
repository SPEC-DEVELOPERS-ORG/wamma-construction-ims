import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "../../services/api";

function CompanySelectPage({
  memberships,
  activeCompanyId,
  onSelectCompany,
  onLogout,
}) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState(() =>
    activeCompanyId
      ? String(activeCompanyId)
      : String(memberships[0]?.company_id ?? "")
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setError("");
    setLoading(true);

    try {
      const company = await onSelectCompany(selected);
      if (company) {
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to select company workspace."));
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
          <h2>Select Company Workspace</h2>
          <p>
            Choose the company workspace to load company-scoped projects,
            inventory, requests, and operations data.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <label>Available Companies</label>
          <div className="company-options">
            {memberships.map((membership) => {
              const companyId = String(membership.company_id);
              const isSelected = selected === companyId;

              return (
                <button
                  key={companyId}
                  type="button"
                  className={`company-option${isSelected ? " selected" : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelected(companyId)}
                >
                  <span>
                    {membership.company_name || `Company #${companyId}`}
                    <span className="company-option-meta">
                      {membership.company_code ? `${membership.company_code} • ` : ""}
                      {membership.role_name || "Member"}
                    </span>
                  </span>
                  <span aria-hidden="true">{isSelected ? "●" : "○"}</span>
                </button>
              );
            })}
          </div>

          {error && <p className="login-error" role="alert">{error}</p>}

          <button type="submit" disabled={loading || !selected}>
            {loading ? "Loading workspace..." : "Continue to Dashboard"}
          </button>

          <button
            type="button"
            className="company-secondary-button"
            onClick={onLogout}
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

export default CompanySelectPage;
