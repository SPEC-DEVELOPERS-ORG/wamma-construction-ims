import { useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  Edit3,
  Eye,
  FileSearch,
  MapPin,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import Modal from '../components/Modal';
import { PROJECT_STATUS_OPTIONS, titleCase } from '../data/constants';
import { getApiErrorMessage } from '../services/api';
import { useApp } from '../hooks/useApp';
import { formatCurrency, formatDate } from '../services/requestService';

const EMPTY_FORM = {
  project_code: '',
  name: '',
  site_location: '',
  client_name: '',
  status: 'planned',
  department_id: '',
  manager_id: '',
  budget_estimate: '',
  start_date: '',
  planned_end_date: '',
  description: '',
};

export default function ProjectsPage() {
  const {
    projects,
    requests,
    departments,
    staff,
    addProject,
    updateProject,
    deleteProject,
    addToast,
    hasPermission,
  } = useApp();
  const canManageProjects = hasPermission('projects:manage');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [detailProject, setDetailProject] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.site_location || '').toLowerCase().includes(q) ||
        String(p.project_code || '').toLowerCase().includes(q) ||
        String(p.manager_name || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormError('');
    setForm({ ...EMPTY_FORM, start_date: new Date().toISOString().slice(0, 10) });
    setModalOpen(true);
  };

  const openEditModal = (project) => {
    setEditingId(project.id);
    setFormError('');
    setForm({
      project_code: project.project_code || '',
      name: project.name || '',
      site_location: project.site_location || '',
      client_name: project.client_name || '',
      status: project.status || 'planned',
      department_id: project.department_id ? String(project.department_id) : '',
      manager_id: project.manager_id ? String(project.manager_id) : '',
      budget_estimate: String(project.budget_estimate ?? ''),
      start_date: project.start_date || '',
      planned_end_date: project.planned_end_date || '',
      description: project.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    const savingId = editingId; // capture dialog instance
    const payload = {
      project_code: form.project_code.trim(),
      name: form.name.trim(),
      site_location: form.site_location.trim() || null,
      client_name: form.client_name.trim() || null,
      status: form.status,
      department_id: form.department_id ? Number(form.department_id) : null,
      manager_id: form.manager_id ? Number(form.manager_id) : null,
      budget_estimate: Number(form.budget_estimate) || 0,
      start_date: form.start_date || null,
      planned_end_date: form.planned_end_date || null,
      description: form.description.trim() || null,
    };
    try {
      if (savingId) {
        await updateProject(savingId, payload);
      } else {
        await addProject(payload);
      }
      // Only close if this same dialog instance is still showing.
      setModalOpen((open) => {
        if (!open) return open;
        // if user opened a different record while saving, keep it open
        return editingId === savingId ? false : open;
      });
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Unable to save project.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteProject(id);
      setDetailProject(null);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to delete project.'), 'error');
    }
  };

  const linkedRequests = detailProject
    ? requests.filter((r) => String(r.project_id) === String(detailProject.id))
    : [];

  return (
    <div className="wcims-stack-lg">
      <div className="wcims-card wcims-page-toolbar">
        <div className="wcims-toolbar-left">
          <div className="wcims-search-box">
            <FileSearch size={15} className="wcims-search-icon" />
            <input
              type="search"
              className="wcims-input wcims-search-input"
              placeholder="Search projects by name, code, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="wcims-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by project status"
          >
            <option value="all">All Statuses ({projects.length})</option>
            {PROJECT_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {titleCase(st)} ({projects.filter((p) => p.status === st).length})
              </option>
            ))}
          </select>
        </div>

        <button type="button" className="wcims-btn wcims-btn-primary" onClick={openCreateModal} disabled={!canManageProjects} title={canManageProjects ? 'New project' : 'No permission to manage projects'}>
          <Plus size={16} />
          <span>New Project</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="wcims-card wcims-empty-state">
          <p>No projects match your search or status filter.</p>
        </div>
      ) : (
        <div className="wcims-projects-grid">
          {filtered.map((project) => {
            const reqCount = requests.filter(
              (r) => String(r.project_id) === String(project.id)
            ).length;
            const pendingCount = requests.filter(
              (r) => String(r.project_id) === String(project.id) && r.rawStatus === 'pending'
            ).length;
            const pct = project.progress ?? 0;

            return (
              <article key={project.id} className="wcims-card wcims-project-card">
                <div className="wcims-project-card-top">
                  <div>
                    <code className="wcims-code-id">{project.project_code}</code>
                    <h3>{project.name}</h3>
                  </div>
                  <span
                    className={`wcims-status-pill wcims-proj-${String(project.status || '').replace(/_/g, '-')}`}
                  >
                    {titleCase(project.status)}
                  </span>
                </div>

                <p className="wcims-project-desc">
                  {project.description || 'Construction site tracked under Wamma IMS.'}
                </p>

                <div className="wcims-project-meta">
                  <span>
                    <MapPin size={14} /> {project.site_location || '—'}
                  </span>
                  <span>
                    <User size={14} /> {project.manager_name || 'Unassigned'}
                  </span>
                  <span>
                    <Calendar size={14} /> {formatDate(project.start_date)}
                  </span>
                </div>

                <div className="wcims-project-metrics">
                  <div>
                    <div className="wcims-bar-meta">
                      <span>Milestone Completion</span>
                      <strong>{project.progress === null ? '—' : `${pct}%`}</strong>
                    </div>
                    <div className="wcims-progress-track">
                      <div
                        className="wcims-progress-fill"
                        style={{ width: `${pct}%`, backgroundColor: '#1d4ed8' }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="wcims-bar-meta">
                      <span>Budget Estimate</span>
                      <strong>{formatCurrency(project.budget_estimate)}</strong>
                    </div>
                  </div>
                </div>

                <div className="wcims-project-footer">
                  <span className="wcims-linked-count">
                    <Briefcase size={14} /> {reqCount} request{reqCount === 1 ? '' : 's'}
                    {pendingCount > 0 && ` (${pendingCount} pending)`}
                  </span>

                  <div className="wcims-row-actions">
                    <button
                      type="button"
                      className="wcims-btn-icon-subtle"
                      onClick={() => setDetailProject(project)}
                      title="View project details"
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      className="wcims-btn-icon-subtle"
                      onClick={() => openEditModal(project)}
                      title="Edit project"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="wcims-btn-icon-subtle wcims-btn-icon-danger-subtle"
                      onClick={() => handleDelete(project.id)}
                      title="Delete project"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Project' : 'Create New Project'}
        subtitle="New projects immediately become available in Material Requests & Purchase Orders."
        size="lg"
      >
        <form className="wcims-form" onSubmit={handleSubmit}>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="proj-code">
                Project Code <span className="wcims-required">*</span>
              </label>
              <input
                id="proj-code"
                className="wcims-input"
                value={form.project_code}
                onChange={(e) => setForm({ ...form, project_code: e.target.value })}
                placeholder="e.g., WMM-HUB-01"
                required
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="proj-name">
                Project Name <span className="wcims-required">*</span>
              </label>
              <input
                id="proj-name"
                className="wcims-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Hawassa Logistics Hub"
                required
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="proj-location">Site Location</label>
              <input
                id="proj-location"
                className="wcims-input"
                value={form.site_location}
                onChange={(e) => setForm({ ...form, site_location: e.target.value })}
                placeholder="e.g., Hawassa"
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="proj-client">Client Name</label>
              <input
                id="proj-client"
                className="wcims-input"
                value={form.client_name}
                onChange={(e) => setForm({ ...form, client_name: e.target.value })}
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="proj-status">Status</label>
              <select
                id="proj-status"
                className="wcims-input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {PROJECT_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {titleCase(st)}
                  </option>
                ))}
              </select>
            </div>

            <div className="wcims-field">
              <label htmlFor="proj-dept">Department</label>
              <select
                id="proj-dept"
                className="wcims-input"
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="proj-manager">Project Manager</label>
              <select
                id="proj-manager"
                className="wcims-input"
                value={form.manager_id}
                onChange={(e) => setForm({ ...form, manager_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {staff.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.position || 'Staff'})
                  </option>
                ))}
              </select>
            </div>

            <div className="wcims-field">
              <label htmlFor="proj-budget">Budget Estimate (ETB)</label>
              <input
                id="proj-budget"
                type="number"
                min="0"
                className="wcims-input"
                value={form.budget_estimate}
                onChange={(e) => setForm({ ...form, budget_estimate: e.target.value })}
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="proj-start">Start Date</label>
              <input
                id="proj-start"
                type="date"
                className="wcims-input"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </div>

            <div className="wcims-field">
              <label htmlFor="proj-end">Target Completion</label>
              <input
                id="proj-end"
                type="date"
                className="wcims-input"
                value={form.planned_end_date}
                onChange={(e) => setForm({ ...form, planned_end_date: e.target.value })}
              />
            </div>
          </div>

          <div className="wcims-field">
            <label htmlFor="proj-desc">Description</label>
            <textarea
              id="proj-desc"
              className="wcims-input wcims-textarea"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Scope, key milestones, or site notes..."
            />
          </div>

          {formError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <span>{formError}</span>
            </div>
          )}

          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              {editingId ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(detailProject)}
        onClose={() => setDetailProject(null)}
        title={detailProject?.name || 'Project Details'}
        subtitle={
          detailProject
            ? `${detailProject.project_code} · ${detailProject.site_location || '—'} · ${titleCase(detailProject.status)}`
            : ''
        }
        size="lg"
      >
        {detailProject && (
          <div className="wcims-detail-grid">
            <p>{detailProject.description || '—'}</p>
            <div className="wcims-detail-meta">
              <div>
                <span>Manager</span>
                <strong>{detailProject.manager_name || 'Unassigned'}</strong>
              </div>
              <div>
                <span>Client</span>
                <strong>{detailProject.client_name || '—'}</strong>
              </div>
              <div>
                <span>Milestone Progress</span>
                <strong>{detailProject.progress === null ? '—' : `${detailProject.progress}%`}</strong>
              </div>
              <div>
                <span>Budget Estimate</span>
                <strong>{formatCurrency(detailProject.budget_estimate)}</strong>
              </div>
            </div>

            <div className="wcims-detail-section">
              <h4>Linked Material Requests ({linkedRequests.length})</h4>
              {linkedRequests.length === 0 ? (
                <div className="wcims-empty-mini">
                  No material requests submitted for this project yet.
                </div>
              ) : (
                <div className="wcims-table-scroll">
                  <table className="wcims-data-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Requester</th>
                        <th>Items</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {linkedRequests.map((r) => (
                        <tr key={r.id}>
                          <td>
                            <code className="wcims-code-id">{r.id}</code>
                          </td>
                          <td>{r.requester}</td>
                          <td>{(r.items || []).length}</td>
                          <td>
                            <span className={`wcims-badge wcims-badge-${r.rawStatus}`}>
                              {titleCase(r.rawStatus)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
