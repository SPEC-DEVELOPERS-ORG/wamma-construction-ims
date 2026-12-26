
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./DashboardHome.css";

function DashboardHome() {
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [projectError, setProjectError] = useState("");
  const [employeeError, setEmployeeError] = useState("");

  useEffect(() => {
    const fetchDashboardData = async () => {
      const [projectResult, employeeResult] = await Promise.allSettled([
        api.get("/projects"),
        api.get("/employees"),
      ]);

      if (projectResult.status === "fulfilled") {
        const data = projectResult.value.data.data;
        setProjects(Array.isArray(data) ? data : []);
      } else {
        setProjectError("Unable to load project information.");
      }

      if (employeeResult.status === "fulfilled") {
        const data = employeeResult.value.data.data;
        setEmployees(Array.isArray(data) ? data : []);
      } else {
        setEmployeeError("Unable to load employee information.");
      }

      setLoading(false);
    };

    fetchDashboardData();
  }, []);

  const activeProjects = projects.filter(
    (project) => project.status === "active"
  ).length;

  const activeEmployees = employees.filter(
    (employee) => employee.status === "active"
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

  const stats = [
    {
      label: "Total Inventory",
      value: "—",
      note: "Inventory data not connected",
      icon: "▤",
      unavailable: true,
    },
    {
      label: "Pending Requests",
      value: "—",
      note: "Request data not connected",
      icon: "◷",
      unavailable: true,
    },
    {
      label: "Active Projects",
      value: loading ? "..." : projectError ? "—" : activeProjects,
      note: "From registered projects",
      icon: "◫",
      unavailable: !!projectError,
    },
    {
      label: "Total Employees",
      value: loading ? "..." : employeeError ? "—" : employees.length,
      note: "From registered employees",
      icon: "♙",
      unavailable: !!employeeError,
    },
  ];

  const recentProjects = projects.slice(0, 4);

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

      {(projectError || employeeError) && (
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
              Project information unavailable.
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
            <svg className="dash-donut" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r="45"
                fill="none"
                stroke="#edf1f5"
                strokeWidth="13"
              />
              <text
                x="60"
                y="57"
                textAnchor="middle"
                fill="#52647a"
                fontSize="12"
                fontWeight="600"
              >
                N/A
              </text>
              <text
                x="60"
                y="73"
                textAnchor="middle"
                fill="#9aa6b5"
                fontSize="9"
              >
                No data
              </text>
            </svg>

            <p className="dash-donut-message">
              Inventory reporting will appear when the inventory API
              is connected.
            </p>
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

          <div className="dash-empty">
            Approval information is not connected to the dashboard yet.
          </div>
        </article>

        <article className="dash-panel">
          <h3 className="dash-panel-title">Upcoming Events</h3>
          <p className="dash-panel-subtitle">
            Important company activities and schedules
          </p>

          <div className="dash-empty">
            Event and schedule information is not available yet.
          </div>
        </article>
      </section>
    </div>
  );
}

export default DashboardHome;
