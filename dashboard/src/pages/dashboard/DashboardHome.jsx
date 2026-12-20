
import { useNavigate } from "react-router-dom";

const stats = [
  { label: "Active Projects", value: "12", change: "+2 this month", icon: "🏗️" },
  { label: "Total Employees", value: "148", change: "Across all projects", icon: "👷" },
  { label: "Pending Requests", value: "08", change: "Requires attention", icon: "📋" },
  { label: "Monthly Expenses", value: "ETB 2.4M", change: "Current month", icon: "💰" },
];

const activities = [
  { title: "New material request", detail: "Project Alpha · Cement", status: "Pending", time: "10 min ago" },
  { title: "Project updated", detail: "Residential Building · Phase 2", status: "Updated", time: "35 min ago" },
  { title: "Employee attendance recorded", detail: "Construction Team A", status: "Completed", time: "1 hour ago" },
  { title: "Procurement request approved", detail: "Steel materials · Project Beta", status: "Approved", time: "2 hours ago" },
];

function DashboardHome() {
  const navigate = useNavigate();

  return (
    <div className="dashboard-home">
      <section className="dashboard-hero">
        <div>
          <span className="hero-tag">WAMMA MANAGEMENT WORKSPACE</span>
          <h1>Welcome to Wamma</h1>
          <p>Monitor your construction operations, projects, workforce and resources from one place.</p>
          <button onClick={() => navigate("/projects")}>
            Explore Projects <span>→</span>
          </button>
        </div>
      </section>

      <section className="dashboard-heading">
        <div>
          <h2>Overview</h2>
          <p>Here's what's happening across your company.</p>
        </div>
      </section>

      <section className="stats-grid">
        {stats.map((stat) => (
          <article className="stat-card" key={stat.label}>
            <div className="stat-top">
              <span>{stat.label}</span>
              <span className="stat-icon">{stat.icon}</span>
            </div>
            <h3>{stat.value}</h3>
            <p>{stat.change}</p>
          </article>
        ))}
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <h2>Recent Activity</h2>
            <p>Latest updates from your operations</p>
          </div>
          <button onClick={() => navigate("/reports")}>View Reports →</button>
        </div>

        <div className="activity-list">
          {activities.map((activity) => (
            <div className="activity-item" key={activity.title}>
              <div className="activity-dot" />
              <div className="activity-info">
                <h4>{activity.title}</h4>
                <p>{activity.detail}</p>
              </div>
              <span className={`activity-status ${activity.status.toLowerCase()}`}>
                {activity.status}
              </span>
              <time>{activity.time}</time>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default DashboardHome;
