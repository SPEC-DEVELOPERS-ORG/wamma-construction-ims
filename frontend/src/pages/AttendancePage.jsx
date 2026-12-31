import { useMemo, useState } from 'react';
import { Edit3, FileSearch, Plus, Trash2 } from 'lucide-react';
import Modal from '../components/Modal';
import { ATTENDANCE_STATUSES, roleLabel, titleCase } from '../data/constants';
import { getApiErrorMessage } from '../services/api';
import { useApp } from '../hooks/useApp';
import { formatDate } from '../services/requestService';

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function AttendancePage() {
  const {
    currentUser,
    role,
    attendance,
    projects,
    users,
    hasPermission,
    addAttendance,
    updateAttendance,
    deleteAttendance,
    addToast,
  } = useApp();

  const canReadAttendance = hasPermission('attendance:read');
  const canSubmitAttendance = hasPermission('attendance:submit');
  const normalizedRole = String(role || '').toLowerCase();
  const isAdminOrPm =
    normalizedRole === 'administrator' || normalizedRole === 'project_manager';

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState({
    project_id: '',
    user_id: '',
    work_date: todayIso(),
    status: 'present',
    hours_worked: '8',
    notes: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const userOptions = useMemo(() => {
    const map = new Map();
    if (currentUser?.id) {
      map.set(String(currentUser.id), {
        id: currentUser.id,
        fullName: currentUser.fullName || 'Current User',
        email: currentUser.email || '',
      });
    }
    for (const u of users) {
      if (u?.id && (u.isActive !== false)) {
        map.set(String(u.id), {
          id: u.id,
          fullName: u.fullName || u.email || `User #${u.id}`,
          email: u.email || '',
        });
      }
    }
    for (const rec of attendance) {
      if (rec?.employeeId && !map.has(String(rec.employeeId))) {
        map.set(String(rec.employeeId), {
          id: rec.employeeId,
          fullName: rec.employeeName || `User #${rec.employeeId}`,
          email: rec.user_email || '',
        });
      }
    }
    return Array.from(map.values());
  }, [currentUser, users, attendance]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attendance.filter((rec) => {
      const workDate = rec.date ? String(rec.date).slice(0, 10) : '';
      if (projectFilter !== 'all' && String(rec.project_id) !== String(projectFilter)) {
        return false;
      }
      if (statusFilter !== 'all' && rec.rawStatus !== statusFilter) {
        return false;
      }
      if (fromDate && (!workDate || workDate < fromDate)) return false;
      if (toDate && (!workDate || workDate > toDate)) return false;
      if (!q) return true;
      return (
        String(rec.employeeName || '').toLowerCase().includes(q) ||
        String(rec.project || '').toLowerCase().includes(q) ||
        String(rec.notes || '').toLowerCase().includes(q)
      );
    });
  }, [attendance, search, projectFilter, statusFilter, fromDate, toDate]);

  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let absentOrLeave = 0;
    let hours = 0;

    for (const rec of filteredRecords) {
      if (rec.rawStatus === 'present') present += 1;
      else if (rec.rawStatus === 'late') late += 1;
      else absentOrLeave += 1;
      hours += Number(rec.hoursWorked || 0);
    }

    return {
      total: filteredRecords.length,
      present,
      late,
      absentOrLeave,
      hours: hours.toFixed(1),
    };
  }, [filteredRecords]);

  const openCreateModal = () => {
    setEditingRecord(null);
    setFormError('');
    setForm({
      project_id: projects[0]?.id ? String(projects[0].id) : '',
      user_id: currentUser?.id ? String(currentUser.id) : userOptions[0]?.id ? String(userOptions[0].id) : '',
      work_date: todayIso(),
      status: 'present',
      hours_worked: '8',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (rec) => {
    setEditingRecord(rec);
    setFormError('');
    setForm({
      project_id: String(rec.project_id || ''),
      user_id: String(rec.employeeId || ''),
      work_date: rec.date ? String(rec.date).slice(0, 10) : todayIso(),
      status: rec.rawStatus || 'present',
      hours_worked: String(rec.hoursWorked ?? 0),
      notes: rec.notes === '—' ? '' : rec.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const hoursNum = Number(form.hours_worked || 0);
    if (!Number.isFinite(hoursNum) || hoursNum < 0 || hoursNum > 24) {
      setFormError('Hours worked must be between 0 and 24.');
      return;
    }

    try {
      setSaving(true);
      if (editingRecord) {
        await updateAttendance(editingRecord.id, {
          work_date: form.work_date,
          status: form.status,
          hours_worked: hoursNum,
          notes: form.notes.trim() || null,
        });
        addToast('Attendance record updated.', 'success');
      } else {
        if (!form.project_id) {
          setFormError('Please select a project.');
          setSaving(false);
          return;
        }
        const targetUserId = isAdminOrPm && form.user_id ? Number(form.user_id) : Number(currentUser?.id);
        await addAttendance({
          project_id: Number(form.project_id),
          user_id: targetUserId,
          work_date: form.work_date,
          status: form.status,
          hours_worked: hoursNum,
          notes: form.notes.trim() || null,
        });
        addToast('Attendance recorded.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Unable to save attendance record.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    if (!window.confirm(`Delete attendance record for ${rec.employeeName}?`)) return;
    try {
      await deleteAttendance(rec.id);
      addToast('Attendance record deleted.', 'info');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to delete attendance record.'), 'error');
    }
  };

  if (!canReadAttendance) {
    return (
      <div className="wcims-card wcims-empty-state">
        <p>
          Your role ({roleLabel(role)}) does not include attendance tracking access.
        </p>
      </div>
    );
  }

  return (
    <div className="wcims-stack-lg">
      <div className="wcims-summary-grid">
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Matching Records</span>
          <strong className="wcims-stat-value">{stats.total}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-approved">
          <span className="wcims-stat-label">Present</span>
          <strong className="wcims-stat-value">{stats.present}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-pending">
          <span className="wcims-stat-label">Late</span>
          <strong className="wcims-stat-value">{stats.late}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-rejected">
          <span className="wcims-stat-label">Absent / Leave</span>
          <strong className="wcims-stat-value">{stats.absentOrLeave}</strong>
        </div>
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Total Hours</span>
          <strong className="wcims-stat-value">{stats.hours}</strong>
        </div>
      </div>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-queue-toolbar">
          <div className="wcims-toolbar-left">
            <div className="wcims-search-box">
              <FileSearch size={15} className="wcims-search-icon" />
              <input
                type="search"
                className="wcims-input wcims-search-input"
                placeholder="Search staff, project, or notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="wcims-select"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              aria-label="Filter by project"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} — {p.name}
                </option>
              ))}
            </select>

            <select
              className="wcims-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by attendance status"
            >
              <option value="all">All Statuses</option>
              {ATTENDANCE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {titleCase(st)}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="wcims-input"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              style={{ width: 'auto' }}
            />
            <input
              type="date"
              className="wcims-input"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              style={{ width: 'auto' }}
            />
          </div>

          <button
            type="button"
            className="wcims-btn wcims-btn-primary"
            onClick={openCreateModal}
            disabled={!canSubmitAttendance}
            title={canSubmitAttendance ? 'Record attendance' : 'No permission to submit attendance'}
          >
            <Plus size={16} />
            <span>Record Attendance</span>
          </button>
        </div>

        {fromDate && toDate && fromDate > toDate && (
          <div className="wcims-alert wcims-alert-error" role="alert">
            <span>From date cannot be later than To date.</span>
          </div>
        )}

        <div className="wcims-table-scroll">
          <table className="wcims-data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Staff Member</th>
                <th>Project</th>
                <th>Status</th>
                <th className="wcims-col-num">Hours</th>
                <th>Notes</th>
                {(canSubmitAttendance || isAdminOrPm) && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={canSubmitAttendance || isAdminOrPm ? 7 : 6}
                    className="wcims-muted"
                    style={{ textAlign: 'center', padding: '1.5rem' }}
                  >
                    No attendance records match the current filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const canEdit =
                    canSubmitAttendance &&
                    (isAdminOrPm || String(rec.employeeId) === String(currentUser?.id));
                  return (
                    <tr key={rec.id}>
                      <td>{formatDate(rec.date)}</td>
                      <td>
                        <strong>{rec.employeeName}</strong>
                      </td>
                      <td>{rec.project}</td>
                      <td>
                        <span
                          className={`wcims-badge ${
                            rec.rawStatus === 'present'
                              ? 'wcims-badge-approved'
                              : rec.rawStatus === 'late' || rec.rawStatus === 'leave'
                                ? 'wcims-badge-pending'
                                : 'wcims-badge-rejected'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="wcims-col-num">{Number(rec.hoursWorked || 0).toFixed(1)}</td>
                      <td>{rec.notes}</td>
                      {(canSubmitAttendance || isAdminOrPm) && (
                        <td>
                          <div className="wcims-row-actions">
                            {canEdit && (
                              <button
                                type="button"
                                className="wcims-btn-icon-subtle"
                                onClick={() => openEditModal(rec)}
                                title="Edit attendance"
                              >
                                <Edit3 size={15} />
                              </button>
                            )}
                            {isAdminOrPm && (
                              <button
                                type="button"
                                className="wcims-btn-icon-subtle wcims-btn-icon-danger-subtle"
                                onClick={() => handleDelete(rec)}
                                title="Delete attendance"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? 'Edit Attendance Record' : 'Record Attendance'}
        subtitle={
          isAdminOrPm
            ? 'Log or adjust project work attendance for assigned staff.'
            : 'Record your daily work attendance on an assigned project.'
        }
        size="md"
      >
        <form className="wcims-form" onSubmit={handleSubmit}>
          <div className="wcims-field">
            <label htmlFor="att-proj">
              Project <span className="wcims-required">*</span>
            </label>
            <select
              id="att-proj"
              className="wcims-input"
              value={form.project_id}
              disabled={Boolean(editingRecord)}
              onChange={(e) => setForm({ ...form, project_id: e.target.value })}
              required
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          {isAdminOrPm && (
            <div className="wcims-field">
              <label htmlFor="att-user">
                Staff Member <span className="wcims-required">*</span>
              </label>
              <select
                id="att-user"
                className="wcims-input"
                value={form.user_id}
                disabled={Boolean(editingRecord)}
                onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                required
              >
                <option value="">Select staff member...</option>
                {userOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} {u.email ? `(${u.email})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="att-work-date">
                Work Date <span className="wcims-required">*</span>
              </label>
              <input
                id="att-work-date"
                type="date"
                className="wcims-input"
                value={form.work_date}
                onChange={(e) => setForm({ ...form, work_date: e.target.value })}
                required
              />
            </div>

            <div className="wcims-field">
              <label htmlFor="att-status">Status</label>
              <select
                id="att-status"
                className="wcims-input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {titleCase(st)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="wcims-field">
            <label htmlFor="att-hours">Hours Worked (0 - 24)</label>
            <input
              id="att-hours"
              type="number"
              min="0"
              max="24"
              step="0.5"
              className="wcims-input"
              value={form.hours_worked}
              onChange={(e) => setForm({ ...form, hours_worked: e.target.value })}
            />
          </div>

          <div className="wcims-field">
            <label htmlFor="att-notes">Notes</label>
            <textarea
              id="att-notes"
              className="wcims-input wcims-textarea"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional site remarks or shift notes"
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
              {saving ? 'Saving...' : editingRecord ? 'Save Changes' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
