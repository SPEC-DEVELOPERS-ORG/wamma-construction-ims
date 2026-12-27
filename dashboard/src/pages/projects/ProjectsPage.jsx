
import { useEffect, useState } from "react";
import api from "../../services/api";

function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingProject, setEditingProject] = useState(null);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/projects");
      const data = response.data.data;

      setProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load projects. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const openCreateForm = () => {
    setEditingProject(null);
    setShowForm(true);
  };

  const openEditForm = (project) => {
    setEditingProject(project);
    setShowForm(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const formData = new FormData(event.target);
    const projectData = Object.fromEntries(formData.entries());

    projectData.budget_estimate = Number(
      projectData.budget_estimate || 0
    );

    try {
      setSaving(true);
      setError("");

      if (editingProject) {
        await api.put(
          `/projects/${editingProject.id}`,
          projectData
        );
      } else {
        await api.post("/projects", projectData);
      }

      await fetchProjects();

      setShowForm(false);
      setEditingProject(null);

      alert(
        editingProject
          ? "Project updated successfully!"
          : "Project created successfully!"
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to save project. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${project.name}?`
    );

    if (!confirmed) return;

    try {
      setError("");

      await api.delete(`/projects/${project.id}`);

      await fetchProjects();

      alert("Project deleted successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete project. Please try again."
      );
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString();
  };

  const formatBudget = (amount) => {
    if (amount === null || amount === undefined) return "—";
    return Number(amount).toLocaleString();
  };

  return (
    <div className="projects-page">
      <div className="page-heading">
        <div>
          <h1>Projects</h1>
          <p>Monitor and manage construction projects.</p>
        </div>

        <div className="projects-actions">
          <span className="project-count">
            {projects.length} Projects
          </span>

          <button
            className="add-project-btn"
            type="button"
            onClick={openCreateForm}
          >
            + Add Project
          </button>
        </div>
      </div>

      {showForm && (
        <div className="dashboard-panel project-form-panel">
          <h2>
            {editingProject ? "Edit Project" : "Create New Project"}
          </h2>

          <form onSubmit={handleSubmit}>
            <div>
              <label>Project Code *</label>
              <input
                type="text"
                name="project_code"
                defaultValue={editingProject?.project_code || ""}
                required
              />
            </div>

            <div>
              <label>Project Name *</label>
              <input
                type="text"
                name="name"
                defaultValue={editingProject?.name || ""}
                required
              />
            </div>

            <div>
              <label>Client Name</label>
              <input
                type="text"
                name="client_name"
                defaultValue={editingProject?.client_name || ""}
              />
            </div>

            <div>
              <label>Site Location</label>
              <input
                type="text"
                name="site_location"
                defaultValue={editingProject?.site_location || ""}
              />
            </div>

            <div>
              <label>Budget Estimate</label>
              <input
                type="number"
                name="budget_estimate"
                min="0"
                defaultValue={editingProject?.budget_estimate ?? ""}
              />
            </div>

            <div>
              <label>Start Date</label>
              <input
                type="date"
                name="start_date"
                defaultValue={editingProject?.start_date?.slice(0, 10) || ""}
              />
            </div>

            <div>
              <label>Planned End Date</label>
              <input
                type="date"
                name="planned_end_date"
                defaultValue={editingProject?.planned_end_date?.slice(0, 10) || ""}
              />
            </div>

            <div>
              <label>Status</label>
              <select
                name="status"
                defaultValue={editingProject?.status || "planned"}
              >
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingProject
                    ? "Update Project"
                    : "Create Project"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingProject(null);
                }}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading && <p>Loading projects...</p>}

      {error && <p className="login-error">{error}</p>}

      {!loading && !error && projects.length === 0 && (
        <div className="dashboard-panel">
          <h3>No projects found</h3>
          <p>There are currently no projects available.</p>
        </div>
      )}

      {!loading && !error && projects.length > 0 && (
        <div className="dashboard-panel projects-table-wrapper">
          <table className="projects-table">
            <thead>
              <tr>
                <th>Project Code</th>
                <th>Project Name</th>
                <th>Department</th>
                <th>Manager</th>
                <th>Location</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Budget</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {projects.map((project) => (
                <tr key={project.id}>
                  <td>{project.project_code}</td>
                  <td>{project.name}</td>
                  <td>{project.department_name || "—"}</td>
                  <td>{project.manager_name || "—"}</td>
                  <td>{project.site_location || "—"}</td>
                  <td>{formatDate(project.start_date)}</td>
                  <td>{formatDate(project.planned_end_date)}</td>
                  <td>{formatBudget(project.budget_estimate)}</td>
                  <td>
                    <span className={`project-status ${project.status}`}>
                      {project.status?.replace("_", " ") || "Unknown"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => openEditForm(project)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(project)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default ProjectsPage;
