import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Users } from "lucide-react";
import api, { fetchAllPages, getApiErrorMessage } from "../../services/api";

const EMPTY_PROJECT_FORM = {
  project_code: "",
  name: "",
  department_id: "",
  manager_id: "",
  client_name: "",
  site_location: "",
  budget_estimate: "0",
  start_date: "",
  planned_end_date: "",
  actual_end_date: "",
  status: "planned",
  description: "",
};

function formatDate(date) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString();
}

function formatBudget(amount) {
  if (amount === null || amount === undefined) return "—";
  return Number(amount).toLocaleString();
}

function toInputDate(value) {
  return value ? String(value).slice(0, 10) : "";
}

function ProjectsPage() {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    loadedVersion: -1,
    projects: [],
    departments: [],
    employees: [],
    error: "",
  });

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [form, setForm] = useState(EMPTY_PROJECT_FORM);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Search & filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");

  // Team assignments panel state
  const [teamProject, setTeamProject] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [assignForm, setAssignForm] = useState({ employee_id: "", project_role: "engineer" });
  const [savingAssignment, setSavingAssignment] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    Promise.all([
      fetchAllPages("/projects", {}, { signal: controller.signal }),
      fetchAllPages("/departments", {}, { signal: controller.signal }),
      fetchAllPages("/employees", {}, { signal: controller.signal }),
    ])
      .then(([projects, departments, employees]) => {
        if (!active) return;
        setState({
          loadedVersion: version,
          projects,
          departments,
          employees,
          error: "",
        });
      })
      .catch((err) => {
        if (!active || err?.name === "CanceledError") return;
        setState((prev) => ({
          ...prev,
          loadedVersion: version,
          error: getApiErrorMessage(err, "Unable to load projects. Please try again."),
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [version]);

  const loading = state.loadedVersion !== version;
  const { projects, departments, employees, error } = state;

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesSearch =
        !q ||
        String(project.name || "").toLowerCase().includes(q) ||
        String(project.project_code || "").toLowerCase().includes(q) ||
        String(project.client_name || "").toLowerCase().includes(q) ||
        String(project.site_location || "").toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || project.status === statusFilter;
      const matchesDept =
        departmentFilter === "all" ||
        String(project.department_id ?? "") === String(departmentFilter);
      return matchesSearch && matchesStatus && matchesDept;
    });
  }, [projects, search, statusFilter, departmentFilter]);

  const refresh = () => setVersion((v) => v + 1);

  const openCreateForm = () => {
    setEditingProject(null);
    setForm(EMPTY_PROJECT_FORM);
    setShowForm(true);
    setFeedback({ type: "", text: "" });
  };

  const openEditForm = (project) => {
    setEditingProject(project);
    setForm({
      project_code: project.project_code || "",
      name: project.name || "",
      department_id: project.department_id ? String(project.department_id) : "",
      manager_id: project.manager_id ? String(project.manager_id) : "",
      client_name: project.client_name || "",
      site_location: project.site_location || "",
      budget_estimate:
        project.budget_estimate !== null && project.budget_estimate !== undefined
          ? String(project.budget_estimate)
          : "0",
      start_date: toInputDate(project.start_date),
      planned_end_date: toInputDate(project.planned_end_date),
      actual_end_date: toInputDate(project.actual_end_date),
      status: project.status || "planned",
      description: project.description || "",
    });
    setShowForm(true);
    setFeedback({ type: "", text: "" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFeedback({ type: "", text: "" });

    if (
      form.start_date &&
      form.planned_end_date &&
      form.planned_end_date < form.start_date
    ) {
      setFeedback({
        type: "error",
        text: "Planned end date cannot be earlier than start date.",
      });
      return;
    }

    if (
      form.start_date &&
      form.actual_end_date &&
      form.actual_end_date < form.start_date
    ) {
      setFeedback({
        type: "error",
        text: "Actual end date cannot be earlier than start date.",
      });
      return;
    }

    const budgetNum = Number(form.budget_estimate || 0);
    if (!Number.isFinite(budgetNum) || budgetNum < 0) {
      setFeedback({
        type: "error",
        text: "Budget estimate must be a non-negative number.",
      });
      return;
    }

    const payload = {
      project_code: form.project_code.trim(),
      name: form.name.trim(),
      department_id: form.department_id ? Number(form.department_id) : null,
      manager_id: form.manager_id ? Number(form.manager_id) : null,
      client_name: form.client_name.trim() || null,
      site_location: form.site_location.trim() || null,
      budget_estimate: budgetNum,
      start_date: form.start_date || null,
      planned_end_date: form.planned_end_date || null,
      actual_end_date: form.actual_end_date || null,
      status: form.status,
      description: form.description.trim() || null,
    };

    try {
      setSaving(true);
      if (editingProject) {
        await api.put(`/projects/${editingProject.id}`, payload);
      } else {
        await api.post("/projects", payload);
      }

      setShowForm(false);
      setEditingProject(null);
      setForm(EMPTY_PROJECT_FORM);
      setFeedback({
        type: "success",
        text: editingProject
          ? "Project updated successfully!"
          : "Project created successfully!",
      });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to save project. Please try again."),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${project.name}?`,
    );
    if (!confirmed) return;

    try {
      setFeedback({ type: "", text: "" });
      await api.delete(`/projects/${project.id}`);
      if (teamProject?.id === project.id) {
        setTeamProject(null);
        setAssignments([]);
      }
      setFeedback({ type: "success", text: "Project deleted successfully!" });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to delete project. Please try again."),
      });
    }
  };

  const loadAssignments = async (project) => {
    setTeamProject(project);
    setLoadingTeam(true);
    setFeedback({ type: "", text: "" });
    try {
      const list = await fetchAllPages(`/projects/${project.id}/assignments`);
      setAssignments(list);
      const assignedIds = new Set(list.map((a) => String(a.employee_id)));
      const nextCandidate = employees.find(
        (e) => e.status === "active" && !assignedIds.has(String(e.id)),
      );
      setAssignForm({
        employee_id: nextCandidate ? String(nextCandidate.id) : "",
        project_role: "engineer",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to load project team assignments."),
      });
      setAssignments([]);
    } finally {
      setLoadingTeam(false);
    }
  };

  const handleAssignEmployee = async (event) => {
    event.preventDefault();
    if (!teamProject || !assignForm.employee_id) return;
    try {
      setSavingAssignment(true);
      await api.post(`/projects/${teamProject.id}/assignments`, {
        employee_id: Number(assignForm.employee_id),
        project_role: assignForm.project_role.trim() || "member",
      });
      await loadAssignments(teamProject);
      setFeedback({ type: "success", text: "Employee assigned to project." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to assign employee."),
      });
    } finally {
      setSavingAssignment(false);
    }
  };

  const handleUnassign = async (assignment) => {
    if (!teamProject) return;
    try {
      await api.delete(
        `/projects/${teamProject.id}/assignments/${assignment.employee_id}`,
      );
      await loadAssignments(teamProject);
      setFeedback({
        type: "success",
        text: `${assignment.employee_name || "Employee"} removed from project.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to unassign employee."),
      });
    }
  };

  return (
    <div className="projects-page">
      <div className="page-heading">
        <div>
          <h1>Projects</h1>
          <p>Monitor and manage construction projects within the active company.</p>
        </div>

        <div className="projects-actions">
          <button
            type="button"
            className="inventory-refresh-btn"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw size={14} />
            <span>{loading ? "Refreshing..." : "Refresh"}</span>
          </button>

          <span className="project-count">
            {filteredProjects.length} Projects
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

      {error && (
        <div className="inventory-feedback error" role="alert">
          {error}
        </div>
      )}
      {feedback.text && (
        <div
          className={`inventory-feedback ${feedback.type === "error" ? "error" : "success"}`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.text}
        </div>
      )}

      {showForm && (
        <div className="dashboard-panel project-form-panel">
          <h2>
            {editingProject ? "Edit Project" : "Create New Project"}
          </h2>

          <form onSubmit={handleSubmit}>
            <div>
              <label htmlFor="proj-code">Project Code *</label>
              <input
                id="proj-code"
                type="text"
                value={form.project_code}
                onChange={(e) =>
                  setForm((f) => ({ ...f, project_code: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label htmlFor="proj-name">Project Name *</label>
              <input
                id="proj-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>

            <div>
              <label htmlFor="proj-department">Department</label>
              <select
                id="proj-department"
                value={form.department_id}
                onChange={(e) =>
                  setForm((f) => ({ ...f, department_id: e.target.value }))
                }
              >
                <option value="">Unassigned</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proj-manager">Project Manager</label>
              <select
                id="proj-manager"
                value={form.manager_id}
                onChange={(e) =>
                  setForm((f) => ({ ...f, manager_id: e.target.value }))
                }
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.position})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proj-client">Client Name</label>
              <input
                id="proj-client"
                type="text"
                value={form.client_name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, client_name: e.target.value }))
                }
              />
            </div>

            <div>
              <label htmlFor="proj-location">Site Location</label>
              <input
                id="proj-location"
                type="text"
                value={form.site_location}
                onChange={(e) =>
                  setForm((f) => ({ ...f, site_location: e.target.value }))
                }
              />
            </div>

            <div>
              <label htmlFor="proj-budget">Budget Estimate</label>
              <input
                id="proj-budget"
                type="number"
                min="0"
                step="0.01"
                value={form.budget_estimate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, budget_estimate: e.target.value }))
                }
              />
            </div>

            <div>
              <label htmlFor="proj-status">Status</label>
              <select
                id="proj-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label htmlFor="proj-start">Start Date</label>
              <input
                id="proj-start"
                type="date"
                value={form.start_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, start_date: e.target.value }))
                }
              />
            </div>

            <div>
              <label htmlFor="proj-planned-end">Planned End Date</label>
              <input
                id="proj-planned-end"
                type="date"
                value={form.planned_end_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, planned_end_date: e.target.value }))
                }
              />
            </div>

            <div>
              <label htmlFor="proj-actual-end">Actual End Date</label>
              <input
                id="proj-actual-end"
                type="date"
                value={form.actual_end_date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, actual_end_date: e.target.value }))
                }
              />
            </div>

            <div className="wf-full-row">
              <label htmlFor="proj-desc">Description</label>
              <textarea
                id="proj-desc"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
              />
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
                  setForm(EMPTY_PROJECT_FORM);
                }}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {teamProject && (
        <div className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h3>
                Team Assignments — {teamProject.project_code} ({teamProject.name})
              </h3>
              <p>Assign or remove workforce members from this project.</p>
            </div>
            <button
              type="button"
              className="wf-btn-sm"
              onClick={() => {
                setTeamProject(null);
                setAssignments([]);
              }}
            >
              Close
            </button>
          </div>

          <form className="wf-filters" onSubmit={handleAssignEmployee}>
            <select
              value={assignForm.employee_id}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, employee_id: e.target.value }))
              }
              required
            >
              <option value="">Select employee to assign...</option>
              {employees
                .filter((e) => e.status === "active")
                .map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.employee_code} — {emp.position})
                  </option>
                ))}
            </select>

            <input
              type="text"
              placeholder="Project role (e.g. Site Engineer, Foreman)"
              value={assignForm.project_role}
              onChange={(e) =>
                setAssignForm((f) => ({ ...f, project_role: e.target.value }))
              }
              required
            />

            <button
              type="submit"
              className="add-project-btn"
              disabled={savingAssignment}
            >
              {savingAssignment ? "Assigning..." : "Assign Employee"}
            </button>
          </form>

          {loadingTeam ? (
            <p className="inventory-empty">Loading team assignments...</p>
          ) : assignments.length === 0 ? (
            <p className="inventory-empty">No employees currently assigned.</p>
          ) : (
            <div className="projects-table-wrapper">
              <table className="projects-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Role on Project</th>
                    <th>Assigned</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((item) => (
                    <tr key={item.id || item.employee_id}>
                      <td>
                        <strong>{item.employee_name || item.full_name}</strong>
                        <div className="wf-subtext">{item.employee_email || item.email}</div>
                      </td>
                      <td>{item.project_role}</td>
                      <td>{formatDate(item.assigned_at)}</td>
                      <td>
                        <button
                          type="button"
                          className="wf-btn-sm danger"
                          onClick={() => handleUnassign(item)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="dashboard-panel">
        <div className="wf-filters">
          <input
            type="text"
            placeholder="Search by project name, code, client, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
          >
            <option value="all">All Departments</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="planned">Planned</option>
            <option value="active">Active</option>
            <option value="on_hold">On Hold</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {loading ? (
          <p className="inventory-empty">Loading projects...</p>
        ) : filteredProjects.length === 0 ? (
          <div className="inventory-empty">
            No matching projects found for this company.
          </div>
        ) : (
          <div className="projects-table-wrapper">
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
                {filteredProjects.map((project) => (
                  <tr key={project.id}>
                    <td>{project.project_code}</td>
                    <td>
                      <strong>{project.name}</strong>
                      {project.client_name && (
                        <div className="wf-subtext">{project.client_name}</div>
                      )}
                    </td>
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
                    <td className="wf-table-actions">
                      <button
                        type="button"
                        className="wf-btn-sm"
                        onClick={() => openEditForm(project)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="wf-btn-sm"
                        onClick={() => loadAssignments(project)}
                      >
                        <Users size={13} /> Team
                      </button>

                      <button
                        type="button"
                        className="wf-btn-sm danger"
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
    </div>
  );
}

export default ProjectsPage;
