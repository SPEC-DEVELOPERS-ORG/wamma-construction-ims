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
import { PROJECT_STATUSES } from '../data/mockRequests';
import { useApp } from '../hooks/useApp';
import { formatCurrency, formatDate } from '../services/requestService';

const EMPTY_FORM = {
  name: '',
  location: '',
  status: 'Planned',
  manager: '',
  budget: '',
  spent: '0',
  progress: '0',
  startDate: '',
  endDate: '',
  description: '',
};

export default function ProjectsPage() {
  const { projects, requests, currentUser, addProject, updateProject, deleteProject } =
    useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detailProject, setDetailProject] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.manager || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, manager: currentUser.name, startDate: new Date().toISOString().slice(0, 10) });
    setModalOpen(true);
  };

  const openEditModal = (project) => {
    setEditingId(project.id);
    setForm({
      name: project.name,
      location: project.location,
      status: project.status,
      manager: project.manager || '',
      budget: String(project.budget || ''),
      spent: String(project.spent || 0),
      progress: String(project.progress || 0),
      startDate: project.startDate || '',
      endDate: project.endDate || '',
      description: project.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.location.trim()) return;
    const payload = {
      ...form,
      budget: Number(form.budget) || 0,
      spent: Number(form.spent) || 0,
      progress: Math.min(100, Math.max(0, Number(form.progress) || 0)),
    };
    if (editingId) {
      updateProject(editingId, payload);
    } else {
      addProject(payload);
    }
    setModalOpen(false);
  };

  const linkedRequests = detailProject
    ? requests.filter((r) => r.project_id === detailProject.id)
    : [];

  return (
    <div className="wcims-stack-lg">
      {/* Toolbar */}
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
            <option value="All">All Statuses ({projects.length})</option>
            {PROJECT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st} ({projects.filter((p) => p.status === st).length})
              </option>
            ))}
          </select>
        </div>

        <button type="button" className="wcims-btn wcims-btn-primary" onClick={openCreateModal}>
          <Plus size={16} />
          <span>New Project</span>
        </button>
      </div>

      {/* Project Cards Grid */}
      {filtered.length === 0 ? (
        <div className="wcims-card wcims-empty-state">
          <p>No projects match your search or status filter.</p>
        </div>
      ) : (
        <div className="wcims-projects-grid">
          {filtered.map((project) => {
            const reqCount = requests.filter((r) => r.project_id === project.id).length;
            const pendingCount = requests.filter(
              (r) => r.project_id === project.id && r.status === 'Pending'
            ).length;
            const budgetPct =
              project.budget > 0
                ? Math.min(100, Math.round((project.spent / project.budget) * 100))
                : 0;

            return (
              <article key={project.id} className="wcims-card wcims-project-card">
                <div className="wcims-project-card-top">
                  <div>
                    <code className="wcims-code-id">{project.code}</code>
                    <h3>{project.name}</h3>
                  </div>
                  <span
                    className={`wcims-status-pill wcims-proj-${project.status
                      .toLowerCase()
                      .replace(/\s+/g, '-')}`}
                  >
                    {project.status}
                  </span>
                </div>

                <p className="wcims-project-desc">
                  {project.description || 'Construction site tracked under Wamma IMS.'}
                </p>

                <div className="wcims-project-meta">
                  <span>
                    <MapPin size={14} /> {project.location}
                  </span>
                  <span>
                    <User size={14} /> {project.manager || 'Unassigned'}
                  </span>
                  <span>
                    <Calendar size={14} /> {formatDate(project.startDate)}
                  </span>
                </div>

                <div className="wcims-project-metrics">
                  <div>
                    <div className="wcims-bar-meta">
                      <span>Completion</span>
                      <strong>{project.progress}%</strong>
                    </div>
                    <div className="wcims-progress-track">
                      <div
                        className="wcims-progress-fill"
                        style={{ width: `${project.progress}%`, backgroundColor: '#1d4ed8' }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="wcims-bar-meta">
                      <span>Budget Used ({budgetPct}%)</span>
                      <strong>
                        {formatCurrency(project.spent)} / {formatCurrency(project.budget)}
                      </strong>
                    </div>
                    <div className="wcims-progress-track">
                      <div
                        className="wcims-progress-fill"
                        style={{
                          width: `${budgetPct}%`,
                          backgroundColor: budgetPct > 90 ? '#dc2626' : '#0f766e',
                        }}
                      />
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
                      onClick={() => deleteProject(project.id)}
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

      {/* Add / Edit Project Modal */}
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

            <div className="wcims-field">
              <label htmlFor="proj-location">
                Location <span className="wcims-required">*</span>
              </label>
              <input
                id="proj-location"
                className="wcims-input"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g., Hawassa"
                required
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
                {PROJECT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="wcims-field">
              <label htmlFor="proj-manager">Project Manager</label>
              <input
                id="proj-manager"
                className="wcims-input"
                value={form.manager}
                onChange={(e) => setForm({ ...form, manager: e.target.value })}
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="proj-budget">Budget (ETB)</label>
              <input
                id="proj-budget"
                type="number"
                min="0"
                className="wcims-input"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
              />
            </div>

            <div className="wcims-field">
              <label htmlFor="proj-spent">Spent to Date (ETB)</label>
              <input
                id="proj-spent"
                type="number"
                min="0"
                className="wcims-input"
                value={form.spent}
                onChange={(e) => setForm({ ...form, spent: e.target.value })}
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
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>

            <div className="wcims-field">
              <label htmlFor="proj-end">Target Completion</label>
              <input
                id="proj-end"
                type="date"
                className="wcims-input"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          </div>

          <div className="wcims-field">
            <label htmlFor="proj-progress">Progress: {form.progress}%</label>
            <input
              id="proj-progress"
              type="range"
              min="0"
              max="100"
              value={form.progress}
              onChange={(e) => setForm({ ...form, progress: e.target.value })}
            />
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

          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary">
              {editingId ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Detail Modal */}
      <Modal
        isOpen={Boolean(detailProject)}
        onClose={() => setDetailProject(null)}
        title={detailProject?.name || 'Project Details'}
        subtitle={
          detailProject
            ? `${detailProject.code} · ${detailProject.location} · ${detailProject.status}`
            : ''
        }
        size="lg"
      >
        {detailProject && (
          <div className="wcims-detail-grid">
            <p>{detailProject.description}</p>
            <div className="wcims-detail-meta">
              <div>
                <span>Manager</span>
                <strong>{detailProject.manager || 'Unassigned'}</strong>
              </div>
              <div>
                <span>Progress</span>
                <strong>{detailProject.progress}%</strong>
              </div>
              <div>
                <span>Budget</span>
                <strong>{formatCurrency(detailProject.budget)}</strong>
              </div>
              <div>
                <span>Spent</span>
                <strong>{formatCurrency(detailProject.spent)}</strong>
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
                          <td>{r.requester_name}</td>
                          <td>{r.items.length}</td>
                          <td>
                            <span className={`wcims-badge wcims-badge-${r.status.toLowerCase()}`}>
                              {r.status}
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
