import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { getApiErrorMessage } from "../../services/api";
import "./DashboardHome.css";

function toCount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function DashboardHome() {
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [operations, setOperations] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [operationsError, setOperationsError] = useState("");
  const [projectError, setProjectError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchDashboardData = async () => {
      const [summaryResult, operationsResult, projectResult] =
        await Promise.allSettled([
          api.get("/dashboard/summary"),
          api.get("/dashboard/operations"),
          api.get("/projects"),
        ]);

      if (!active) return;

      if (summaryResult.status === "fulfilled") {
        setSummary(summaryResult.value.data?.data || null);
      } else {
        setSummaryError(
          getApiErrorMessage(
            summaryResult.reason,
            "Unable to load company summary."
          )
        );
      }

      if (operationsResult.status === "fulfilled") {
        setOperations(operationsResult.value.data?.data || null);
      } else {
        setOperationsError(
          getApiErrorMessage(
            operationsResult.reason,
            "Unable to load dashboard operations."
          )
        );
      }

      if (projectResult.status === "fulfilled") {
        const data = projectResult.value.data?.data;
        setProjects(Array.isArray(data) ? data : []);
      } else {
        setProjectError("Unable to load project information.");
      }

      setLoading(false);
    };

    fetchDashboardData();
    return () => {
      active = false;
    };
  }, []);

  const activeProjects = projects.filter(
    (project) => project.status === "active"
  ).length;

  const projectStatuses = [
    { label: "Active", status: "active" },
    { label: "Planned", status: "planned" },
    { label: "Completed", status: "completed" },
    { label: "On Hold", status: "on_hold" },
  ].map((item) => ({
    ...item,
    count: projects.filter((project) => project.status === item.status).length,
  }));

  const maxProjectCount = Math.max(
    ...projectStatuses.map((item) => item.count),
    1
  );

  const totalMaterials = toCount(summary?.materials?.total);
  const lowStockCount = toCount(summary?.materials?.low_stock);
  const healthyMaterials = Math.max(totalMaterials - lowStockCount, 0);
  const stockHealthPercent =
    totalMaterials > 0 ? Math.round((healthyMaterials / totalMaterials) * 100) : 0;
  const donutCircumference = 2 * Math.PI * 45;
  const pendingRequestsCount = toCount(summary?.material_requests?.pending);

  const lowStockMaterials = Array.isArray(operations?.low_stock_materials)
    ? operations.low_stock_materials
    : [];
  const pendingRequestItems = Array.isArray(
    operations?.pending_material_requests
  )
    ? operations.pending_material_requests
    : [];
  const recentMovements = Array.isArray(operations?.recent_stock_movements)
    ? operations.recent_stock_movements
    : [];

  const stats = [
    {
      label: "Total Inventory",
      value: loading ? "..." : summary ? totalMaterials : "—",
      note: summary
        ? `${lowStockCount} low stock item${lowStockCount === 1 ? "" : "s"}`
        : summaryError || "Summary unavailable",
      icon: "▤",
    },
    {
      label: "Pending Requests",
      value: loading ? "..." : summary ? pendingRequestsCount : "—",
      note: summary
        ? "Material requests awaiting approval"
        : summaryError || "Summary unavailable",
      icon: "◷",
    },
    {
      label: "Active Projects",
      value:
        loading
          ? "..."
          : summary
            ? toCount(summary.projects?.active)
            : projectError
              ? "—"
              : activeProjects,
      note: summary
        ? `${toCount(summary.projects?.total)} total projects`
        : "From registered projects",
      icon: "◫",
    },
    {
      label: "Total Employees",
      value: loading ? "..." : summary ? toCount(summary.employees?.total) : "—",
      note: summary
        ? `${toCount(summary.employees?.active)} active employees`
        : summaryError || "Summary unavailable",
      icon: "♙",
    },
  ];

  const recentProjects = projects.slice(0, 4);
  const hasErrors = Boolean(summaryError || operationsError || projectError);

  return (
    <div className="wamma-dashboard">
      <section className="dash-welcome">
        <div className="dash-welcome-content">
          <span className="dash-eyebrow">
            WAMMA CONSTRUCTION MANAGEMENT
          </span>
          <h2>Welcome to Wamma</h2>
          <p>
            Manage your construction projects, workforce, inventory
            and daily operations from one central workspace.
          </p>
        </div>
      </section>

      <section className="dash-section-heading">
        <div>
          <h2>Company Overview</h2>
          <p>Key information and performance at a glance.</p>
        </div>
      </section>

      <section className="dash-kpi-grid">
        {stats.map((stat) => (
          <article className="dash-card" key={stat.label}>
            <div className="dash-kpi-top">
              <span className="dash-kpi-label">{stat.label}</span>
              <span className="dash-kpi-icon">{stat.icon}</span>
            </div>

            <h3 className="dash-kpi-value">{stat.value}</h3>
            <p className="dash-kpi-note">{stat.note}</p>
          </article>
        ))}
      </section>

      {hasErrors && (
        <div className="dash-error">
          Some company information could not be loaded. Check your
          connection or permissions.
        </div>
      )}

      <section className="dash-main-grid">
        <article className="dash-panel">
          <h3 className="dash-panel-title">Project Overview</h3>
          <p className="dash-panel-subtitle">
            Project distribution by current status
          </p>

          {loading ? (
            <div className="dash-chart-empty">Loading project data...</div>
          ) : projectError ? (
            <div className="dash-chart-empty">
              {projectError}
            </div>
          ) : projects.length === 0 ? (
            <div className="dash-chart-empty">
              No project data available yet.
            </div>
          ) : (
            <>
              <svg
                className="dash-chart"
                viewBox="0 0 440 165"
                role="img"
                aria-label="Project counts by status"
              >
                {[0, 1, 2, 3].map((line) => (
                  <line
                    key={line}
                    x1="35"
                    y1={15 + line * 40}
                    x2="425"
                    y2={15 + line * 40}
                    stroke="#edf1f5"
                    strokeWidth="1"
                  />
                ))}

                {projectStatuses.map((item, index) => {
                  const height = (item.count / maxProjectCount) * 105;
                  const x = 65 + index * 95;

                  return (
                    <g key={item.status}>
                      <rect
                        x={x}
                        y={135 - height}
                        width="42"
                        height={height}
                        rx="5"
                        fill="#397f94"
                      />
                      <text
                        x={x + 21}
                        y={126 - height}
                        textAnchor="middle"
                        fill="#344b65"
                        fontSize="11"
                      >
                        {item.count}
                      </text>
                      <text
                        x={x + 21}
                        y="153"
                        textAnchor="middle"
                        fill="#8291a3"
                        fontSize="10"
                      >
                        {item.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="dash-chart-legend">
                {projectStatuses.map((item) => (
                  <span className="dash-legend-item" key={item.status}>
                    <span className="dash-legend-dot" />
                    {item.label}: {item.count}
                  </span>
                ))}
              </div>
            </>
          )}
        </article>

        <article className="dash-panel">
          <h3 className="dash-panel-title">Inventory Status</h3>
          <p className="dash-panel-subtitle">
            Current material and stock overview
          </p>

          <div className="dash-donut-wrap">
            {loading ? (
              <p className="dash-donut-message">Loading inventory data...</p>
            ) : !summary ? (
              <p className="dash-donut-message">
                {summaryError || "Inventory information unavailable."}
              </p>
            ) : (
              <>
                <svg className="dash-donut" viewBox="0 0 120 120">
                  <circle
                    cx="60"
                    cy="60"
                    r="45"
                    fill="none"
                    strokeWidth="13"
                  />
                  {totalMaterials > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="45"
                      fill="none"
                      strokeWidth="13"
                      strokeDasharray={`${(stockHealthPercent / 100) * donutCircumference} ${donutCircumference}`}
                      strokeLinecap="round"
                      transform="rotate(-90 60 60)"
                      style={{ stroke: "#3b8cff" }}
                    />
                  )}
                  <text
                    x="60"
                    y="57"
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="600"
                  >
                    {totalMaterials > 0 ? `${stockHealthPercent}%` : "0%"}
                  </text>
                  <text
                    x="60"
                    y="73"
                    textAnchor="middle"
                    fontSize="9"
                  >
                    {totalMaterials > 0 ? "In Stock" : "No stock"}
                  </text>
                </svg>

                <p className="dash-donut-message">
                  {healthyMaterials} of {totalMaterials} materials above
                  reorder level
                  {lowStockMaterials.length > 0 && (
                    <>
                      <br />
                      Low stock:{" "}
                      {lowStockMaterials
                        .slice(0, 2)
                        .map((item) => item.name)
                        .join(", ")}
                      {lowStockMaterials.length > 2 ? "..." : ""}
                    </>
                  )}
                </p>
              </>
            )}
          </div>
        </article>

        <article className="dash-panel">
          <h3 className="dash-panel-title">Quick Actions</h3>
          <p className="dash-panel-subtitle">
            Common management activities
          </p>

          <div className="dash-actions">
            <button
              className="dash-action"
              onClick={() => navigate("/projects")}
            >
              <span className="dash-action-icon">＋</span>
              View Projects
            </button>

            <button
              className="dash-action"
              onClick={() => navigate("/inventory")}
            >
              <span className="dash-action-icon">▤</span>
              View Inventory
            </button>

            <button
              className="dash-action"
              onClick={() => navigate("/inventory/stock")}
            >
              <span className="dash-action-icon">▣</span>
              Stock Management
            </button>

            <button
              className="dash-action"
              onClick={() => navigate("/material-requests")}
            >
              <span className="dash-action-icon">☑</span>
              Material Requests
            </button>
          </div>
        </article>
      </section>

      <section className="dash-bottom-grid">
        <article className="dash-panel">
          <h3 className="dash-panel-title">Recent Activity</h3>
          <p className="dash-panel-subtitle">
            Latest registered construction projects
          </p>

          <div className="dash-list">
            {loading ? (
              <div className="dash-empty">Loading projects...</div>
            ) : projectError ? (
              <div className="dash-empty">{projectError}</div>
            ) : recentProjects.length === 0 ? (
              <div className="dash-empty">
                No registered projects to display.
              </div>
            ) : (
              recentProjects.map((project) => (
                <div className="dash-list-item" key={project.id}>
                  <span className="dash-list-marker" />
                  <div className="dash-list-content">
                    <strong>{project.name}</strong>
                    <span>
                      {project.project_code || "No project code"}
                    </span>
                  </div>
                  <span className="dash-status">
                    {project.status?.replace("_", " ") || "Unknown"}
                  </span>
                </div>
              ))
            )}
          </div>
        </article>

        <article className="dash-panel">
          <h3 className="dash-panel-title">Material Request Approvals</h3>
          <p className="dash-panel-subtitle">
            Requests requiring management attention
          </p>

          <div className="dash-list">
            {loading ? (
              <div className="dash-empty">Loading requests...</div>
            ) : operationsError ? (
              <div className="dash-empty">{operationsError}</div>
            ) : pendingRequestItems.length === 0 ? (
              <div className="dash-empty">
                No material requests require approval.
              </div>
            ) : (
              pendingRequestItems.map((request) => (
                <div className="dash-list-item" key={request.id}>
                  <span className="dash-list-marker" />
                  <div className="dash-list-content">
                    <strong>{request.project_name || `Request #${request.id}`}</strong>
                    <span>
                      {request.requester_name || `Requester #${request.requested_by}`}
                      {request.needed_by ? ` · Needed ${formatDate(request.needed_by)}` : ""}
                    </span>
                  </div>
                  <span className="dash-status">Pending</span>
                </div>
              ))
            )}
          </div>

          <button
            className="dash-action"
            onClick={() => navigate("/material-requests")}
          >
            <span className="dash-action-icon">☑</span>
            Review Material Requests ({pendingRequestsCount})
          </button>
        </article>

        <article className="dash-panel">
          <h3 className="dash-panel-title">Recent Stock Movements</h3>
          <p className="dash-panel-subtitle">
            Latest inventory activity across the company
          </p>

          <div className="dash-list">
            {loading ? (
              <div className="dash-empty">Loading stock movements...</div>
            ) : operationsError ? (
              <div className="dash-empty">{operationsError}</div>
            ) : recentMovements.length === 0 ? (
              <div className="dash-empty">
                No stock movements recorded yet.
              </div>
            ) : (
              recentMovements.slice(0, 4).map((movement) => (
                <div className="dash-list-item" key={movement.id}>
                  <span className="dash-list-marker" />
                  <div className="dash-list-content">
                    <strong>{movement.material_name || movement.sku}</strong>
                    <span>
                      {String(movement.movement_type || "").toUpperCase()} ·{" "}
                      {toCount(movement.quantity)} units
                      {movement.occurred_at
                        ? ` · ${formatDate(movement.occurred_at)}`
                        : ""}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <button
            className="dash-action"
            onClick={() => navigate("/inventory/stock")}
          >
            <span className="dash-action-icon">▣</span>
            Open Stock Management
          </button>
        </article>
      </section>
    </div>
  );
}

export default DashboardHome;
