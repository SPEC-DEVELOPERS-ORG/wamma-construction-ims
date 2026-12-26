import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import Modal from '../../components/Modal';
import { PROJECT_STATUS_OPTIONS, titleCase } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

const EMPTY = {
  project_code: '',
  name: '',
  description: '',
  client_name: '',
  site_location: '',
  department_id: '',
  manager_id: '',
  budget_estimate: '',
  start_date: '',
  planned_end_date: '',
  status: 'planned',
};

function ProjectsPage() {
  const {
    projects,
    departments,
    staff,
    addProject,
    updateProject,
    deleteProject,
    hasPermission,
    role,
    addToast,
  } = useAdmin();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const canManage = hasPermission('projects:manage');
  const canDelete = role === 'administrator';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.project_code || '').toLowerCase().includes(q) ||
        (p.site_location || '').toLowerCase().includes(q) ||
        (p.client_name || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, start_date: new Date().toISOString().slice(0, 10) });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      project_code: p.project_code || '',
      name: p.name || '',
      description: p.description || '',
      client_name: p.client_name || '',
      site_location: p.site_location || '',
      department_id: p.department_id ? String(p.department_id) : '',
      manager_id: p.manager_id ? String(p.manager_id) : '',
      budget_estimate: p.budget_estimate !== null && p.budget_estimate !== undefined
        ? String(p.budget_estimate)
        : '',
      start_date: p.start_date || '',
      planned_end_date: p.planned_end_date || '',
      status: p.status || 'planned',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      project_code: form.project_code.trim(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      client_name: form.client_name.trim() || null,
      site_location: form.site_location.trim() || null,
      department_id: form.department_id ? Number(form.department_id) : null,
      manager_id: form.manager_id ? Number(form.manager_id) : null,
      budget_estimate: Number(form.budget_estimate) || 0,
      start_date: form.start_date || null,
      planned_end_date: form.planned_end_date || null,
      status: form.status,
    };
    try {
      if (editing) {
        await updateProject(editing.id, payload);
      } else {
        await addProject(payload);
      }
      setModalOpen(false);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to save project.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete project "${p.name}"? This cannot be undone.`)) return;
    try {
      await deleteProject(p.id);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to delete project.'), 'error');
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-toolbar">
        <div className="adm-toolbar-left">
          <input
            className="adm-input"
            type="search"
            placeholder="Search code, name, client, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="adm-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses ({projects.length})</option>
            {PROJECT_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>{titleCase(status)}</option>
            ))}
          </select>
        </div>

        {canManage && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={openCreate}>
            <Plus size={16} /> Add Project
          </button>
        )}
      </div>

      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Project Name</th>
                <th>Client</th>
                <th>Location</th>
                <th>Department</th>
                <th>Manager</th>
                <th>Budget (ETB)</th>
                <th>Milestone Progress</th>
                <th>Status</th>
                {(canManage || canDelete) && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td><code>{p.project_code}</code></td>
                  <td><strong>{p.name}</strong></td>
                  <td>{p.client_name || '—'}</td>
                  <td>{p.site_location || '—'}</td>
                  <td>{p.department_name || '—'}</td>
                  <td>{p.manager_name || '—'}</td>
                  <td>{Number(p.budget_estimate || 0).toLocaleString()}</td>
                  <td>
                    {p.progress === null ? (
                      <span style={{ color: '#94a3b8' }}>—</span>
                    ) : (
                      <div className="adm-mini-progress">
                        <div className="adm-mini-track">
                          <div className="adm-mini-fill" style={{ width: `${p.progress}%` }} />
                        </div>
                        <span>{p.progress}%</span>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`project-status ${p.status}`}>
                      {titleCase(p.status)}
                    </span>
                  </td>
                  {(canManage || canDelete) && (
                    <td>
                      <div className="adm-row-btns">
                        {canManage && (
                          <button type="button" className="adm-icon-btn" onClick={() => openEdit(p)} title="Edit">
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="adm-icon-btn adm-danger"
                            onClick={() => handleDelete(p)}
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Project' : 'Create New Project'}
        subtitle="Progress is calculated from real project milestones, not stored on the project."
      >
        <form className="adm-form" onSubmit={handleSubmit}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>Project Code *</label>
              <input value={form.project_code} onChange={(e) => setForm({ ...form, project_code: e.target.value })} placeholder="WC-PRJ-06" required disabled={Boolean(editing)} />
            </div>
            <div className="adm-field">
              <label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {PROJECT_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>{titleCase(status)}</option>
                ))}
              </select>
            </div>
            <div className="adm-field">
              <label>Project Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="adm-field">
              <label>Site Location</label>
              <input value={form.site_location} onChange={(e) => setForm({ ...form, site_location: e.target.value })} />
            </div>
            <div className="adm-field">
              <label>Client Name</label>
              <input value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
            </div>
            <div className="adm-field">
              <label>Department</label>
              <select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                <option value="">— None —</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="adm-field">
              <label>Manager (Employee)</label>
              <select value={form.manager_id} onChange={(e) => setForm({ ...form, manager_id: e.target.value })}>
                <option value="">— None —</option>
                {staff.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name}{emp.position ? ` · ${emp.position}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="adm-field">
              <label>Budget (ETB)</label>
              <input type="number" min="0" value={form.budget_estimate} onChange={(e) => setForm({ ...form, budget_estimate: e.target.value })} />
            </div>
            <div className="adm-field">
              <label>Start Date</label>
              <input type="date" value={form.start_date || ''} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
            </div>
            <div className="adm-field">
              <label>Planned End Date</label>
              <input type="date" value={form.planned_end_date || ''} onChange={(e) => setForm({ ...form, planned_end_date: e.target.value })} />
            </div>
          </div>
          <div className="adm-field">
            <label>Description</label>
            <textarea rows="2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default ProjectsPage;
