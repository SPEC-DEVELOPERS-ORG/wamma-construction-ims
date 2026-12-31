import { useEffect, useMemo, useState } from "react";
import { CalendarCheck2, Clock, RefreshCw, UserCheck, UserX } from "lucide-react";
import api, { fetchAllPages, getApiErrorMessage } from "../../services/api";

const todayIso = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM = {
  project_id: "",
  user_id: "",
  work_date: todayIso(),
  status: "present",
  hours_worked: "8",
  notes: "",
};

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

export default function AttendancePage() {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    loadedVersion: -1,
    records: [],
    projects: [],
    users: [],
    error: "",
  });
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Filters
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    Promise.all([
      fetchAllPages("/attendance", {}, { signal: controller.signal }),
      fetchAllPages("/projects", {}, { signal: controller.signal }),
      fetchAllPages("/auth/users", {}, { signal: controller.signal }),
    ])
      .then(([records, projects, users]) => {
        if (!active) return;
        setState({
          loadedVersion: version,
          records,
          projects,
          users,
          error: "",
        });
      })
      .catch((err) => {
        if (!active || err?.name === "CanceledError") return;
        setState((prev) => ({
          ...prev,
          loadedVersion: version,
          error: getApiErrorMessage(err, "Unable to load attendance records."),
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [version]);

  const loading = state.loadedVersion !== version;
  const { records, projects, users, error } = state;

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      const workDate = rec.work_date ? String(rec.work_date).slice(0, 10) : "";
      const matchesSearch =
        !q ||
        String(rec.user_name || "").toLowerCase().includes(q) ||
        String(rec.user_email || "").toLowerCase().includes(q) ||
        String(rec.project_name || "").toLowerCase().includes(q) ||
        String(rec.project_code || "").toLowerCase().includes(q) ||
        String(rec.notes || "").toLowerCase().includes(q);
      const matchesProject =
        projectFilter === "all" || String(rec.project_id) === String(projectFilter);
      const matchesStatus = statusFilter === "all" || rec.status === statusFilter;
      const matchesFrom = !fromDate || (workDate && workDate >= fromDate);
      const matchesTo = !toDate || (workDate && workDate <= toDate);
      return (
        matchesSearch && matchesProject && matchesStatus && matchesFrom && matchesTo
      );
    });
  }, [records, search, projectFilter, statusFilter, fromDate, toDate]);

  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let absentOrLeave = 0;
    let hours = 0;

    for (const rec of filteredRecords) {
      if (rec.status === "present") present += 1;
      else if (rec.status === "late") late += 1;
      else absentOrLeave += 1;
      hours += Number(rec.hours_worked || 0);
    }

    return {
      total: filteredRecords.length,
      present,
      late,
      absentOrLeave,
      hours: hours.toFixed(1),
    };
  }, [filteredRecords]);

  const refresh = () => setVersion((v) => v + 1);

  const openCreateForm = () => {
    setEditingRecord(null);
    setForm({
      ...EMPTY_FORM,
      project_id: projects[0]?.id ? String(projects[0].id) : "",
      user_id: users.find((u) => u.isActive)?.id
        ? String(users.find((u) => u.isActive).id)
        : "",
      work_date: todayIso(),
    });
    setShowForm(true);
    setFeedback({ type: "", text: "" });
  };

  const openEditForm = (rec) => {
    setEditingRecord(rec);
    setForm({
      project_id: String(rec.project_id || ""),
      user_id: String(rec.user_id || ""),
      work_date: rec.work_date ? String(rec.work_date).slice(0, 10) : todayIso(),
      status: rec.status || "present",
      hours_worked:
        rec.hours_worked !== null && rec.hours_worked !== undefined
          ? String(rec.hours_worked)
          : "0",
      notes: rec.notes || "",
    });
    setShowForm(true);
    setFeedback({ type: "", text: "" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const hoursNum = Number(form.hours_worked || 0);
    if (!Number.isFinite(hoursNum) || hoursNum < 0 || hoursNum > 24) {
      setFeedback({
        type: "error",
        text: "Hours worked must be between 0 and 24.",
      });
      return;
    }

    try {
      setSaving(true);
      setFeedback({ type: "", text: "" });

      if (editingRecord) {
        await api.put(`/attendance/${editingRecord.id}`, {
          work_date: form.work_date,
          status: form.status,
          hours_worked: hoursNum,
          notes: form.notes.trim() || null,
        });
      } else {
        if (!form.project_id || !form.user_id) {
          setFeedback({
            type: "error",
            text: "Please select both a project and a staff member.",
          });
          setSaving(false);
          return;
        }
        await api.post("/attendance", {
          project_id: Number(form.project_id),
          user_id: Number(form.user_id),
          work_date: form.work_date,
          status: form.status,
          hours_worked: hoursNum,
          notes: form.notes.trim() || null,
        });
      }

      setShowForm(false);
      setEditingRecord(null);
      setFeedback({
        type: "success",
        text: editingRecord
          ? "Attendance record updated."
          : "Attendance record saved.",
      });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to save attendance record."),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (
      !window.confirm(
        `Delete attendance record for ${rec.user_name} on ${formatDate(rec.work_date)}?`,
      )
    ) {
      return;
    }
    try {
      setFeedback({ type: "", text: "" });
      await api.delete(`/attendance/${rec.id}`);
      setFeedback({ type: "success", text: "Attendance record deleted." });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to delete attendance record."),
      });
    }
  };

  return (
    <div className="projects-page">
      <div className="page-heading">
        <div>
          <h1>Attendance</h1>
          <p>Monitor site check-ins, hours worked, and project attendance logs.</p>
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

          <button type="button" className="add-project-btn" onClick={openCreateForm}>
            + Record Attendance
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

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span>Matching Logs</span>
            <span className="stat-icon blue"><CalendarCheck2 size={18} /></span>
          </div>
          <h3>{loading ? "—" : stats.total}</h3>
          <p>Filtered attendance entries</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Present</span>
            <span className="stat-icon green"><UserCheck size={18} /></span>
          </div>
          <h3>{loading ? "—" : stats.present}</h3>
          <p>{stats.late} marked late</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Absent / Leave</span>
            <span className="stat-icon orange"><UserX size={18} /></span>
          </div>
          <h3>{loading ? "—" : stats.absentOrLeave}</h3>
          <p>Absences and approved leave</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Total Hours</span>
            <span className="stat-icon purple"><Clock size={18} /></span>
          </div>
          <h3>{loading ? "—" : stats.hours}</h3>
          <p>Logged work hours</p>
        </div>
      </section>

      {showForm && (
        <div className="dashboard-panel project-form-panel">
          <h2>{editingRecord ? "Edit Attendance Record" : "Record Attendance"}</h2>
          <form onSubmit={handleSubmit}>
            <div>
              <label htmlFor="att-project">Project *</label>
              <select
                id="att-project"
                value={form.project_id}
                disabled={Boolean(editingRecord)}
                onChange={(e) => setForm((f) => ({ ...f, project_id: e.target.value }))}
                required
              >
                <option value="">Select project...</option>
                {projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.project_code} — {proj.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="att-user">Staff Member *</label>
              <select
                id="att-user"
                value={form.user_id}
                disabled={Boolean(editingRecord)}
                onChange={(e) => setForm((f) => ({ ...f, user_id: e.target.value }))}
                required
              >
                <option value="">Select user...</option>
                {users
                  .filter((u) => u.isActive || String(u.id) === String(form.user_id))
                  .map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.fullName} ({user.email})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label htmlFor="att-date">Work Date *</label>
              <input
                id="att-date"
                type="date"
                value={form.work_date}
                onChange={(e) => setForm((f) => ({ ...f, work_date: e.target.value }))}
                required
              />
            </div>

            <div>
              <label htmlFor="att-status">Status *</label>
              <select
                id="att-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
                <option value="leave">Leave</option>
              </select>
            </div>

            <div>
              <label htmlFor="att-hours">Hours Worked (0 - 24)</label>
              <input
                id="att-hours"
                type="number"
                min="0"
                max="24"
                step="0.5"
                value={form.hours_worked}
                onChange={(e) =>
                  setForm((f) => ({ ...f, hours_worked: e.target.value }))
                }
              />
            </div>

            <div>
              <label htmlFor="att-notes">Notes</label>
              <input
                id="att-notes"
                type="text"
                placeholder="Shift note or site remark"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <div>
              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingRecord
                    ? "Update Attendance"
                    : "Save Attendance"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowForm(false);
                  setEditingRecord(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="dashboard-panel">
        <div className="wf-filters">
          <input
            type="text"
            placeholder="Search by staff name, email, project, or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
          >
            <option value="all">All Projects</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.project_code} — {proj.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
            <option value="leave">Leave</option>
          </select>

          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />

          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </div>

        {fromDate && toDate && fromDate > toDate && (
          <div className="inventory-feedback error" role="alert">
            &ldquo;From date&rdquo; cannot be after &ldquo;To date&rdquo;.
          </div>
        )}

        <div className="projects-table-wrapper">
          <table className="projects-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Staff Member</th>
                <th>Project</th>
                <th>Status</th>
                <th>Hours</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7">Loading attendance records...</td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan="7">No attendance records match the current filters.</td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td>{formatDate(rec.work_date)}</td>
                    <td>
                      <strong>{rec.user_name}</strong>
                      <div className="wf-subtext">{rec.user_email}</div>
                    </td>
                    <td>
                      {rec.project_code ? `${rec.project_code} — ` : ""}
                      {rec.project_name}
                    </td>
                    <td>
                      <span className={`project-status att-${rec.status}`}>
                        {rec.status}
                      </span>
                    </td>
                    <td>{Number(rec.hours_worked || 0).toFixed(1)} hrs</td>
                    <td>{rec.notes || "—"}</td>
                    <td className="wf-table-actions">
                      <button
                        type="button"
                        className="wf-btn-sm"
                        onClick={() => openEditForm(rec)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="wf-btn-sm danger"
                        onClick={() => handleDelete(rec)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
