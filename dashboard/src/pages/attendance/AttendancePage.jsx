import { useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../../components/Modal';
import { ATTENDANCE_STATUSES, titleCase } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

function AttendancePage() {
  const { attendance, users, projects, addAttendance, hasPermission, addToast } = useAdmin();
  const canSubmit = hasPermission('attendance:submit');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => ({
    user_id: '',
    project_id: '',
    work_date: new Date().toISOString().slice(0, 10),
    status: 'present',
    hours_worked: '8',
    notes: '',
  }));

  const filtered = attendance.filter(
    (a) => statusFilter === 'all' || a.rawStatus === statusFilter
  );
  const count = (st) => attendance.filter((a) => a.rawStatus === st).length;

  const openModal = () => {
    setForm({
      user_id: users[0] ? String(users[0].id) : '',
      project_id: projects[0] ? String(projects[0].id) : '',
      work_date: new Date().toISOString().slice(0, 10),
      status: 'present',
      hours_worked: '8',
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addAttendance({
        user_id: Number(form.user_id),
        project_id: Number(form.project_id),
        work_date: form.work_date,
        status: form.status,
        hours_worked: Number(form.hours_worked) || 0,
        notes: form.notes.trim() || null,
      });
      setModalOpen(false);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to record attendance.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card"><div><span>Total Records</span><strong>{attendance.length}</strong></div></div>
        <div className="adm-kpi-card"><div><span>Present</span><strong>{count('present')}</strong></div></div>
        <div className="adm-kpi-card"><div><span>Late</span><strong>{count('late')}</strong></div></div>
        <div className="adm-kpi-card"><div><span>On Leave / Absent</span><strong>{count('leave') + count('absent')}</strong></div></div>
      </div>

      <div className="adm-card">
        <div className="adm-panel-head">
          <div className="adm-tabs">
            {['all', ...ATTENDANCE_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-tab ${statusFilter === st ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {titleCase(st)}
              </button>
            ))}
          </div>
          {canSubmit && (
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openModal}>
              <Plus size={15} /> Log Attendance
            </button>
          )}
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Project</th>
                <th>Work Date</th>
                <th>Hours</th>
                <th>Notes</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="6">No attendance records match this filter.</td></tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.employeeName}</strong></td>
                    <td>{a.project}</td>
                    <td>{a.date}</td>
                    <td>{a.hoursWorked}</td>
                    <td>{a.notes}</td>
                    <td>
                      <span
                        className={`adm-badge ${
                          a.rawStatus === 'present'
                            ? 'adm-badge-green'
                            : a.rawStatus === 'late'
                              ? 'adm-badge-amber'
                              : a.rawStatus === 'absent'
                                ? 'adm-badge-red'
                                : 'adm-badge-blue'
                        }`}
                      >
                        {titleCase(a.rawStatus)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Record Attendance">
        <form className="adm-form" onSubmit={handleSubmit}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>User *</label>
              <select value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })} required>
                <option value="">— Select user —</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName || u.email}</option>
                ))}
              </select>
            </div>
            <div className="adm-field">
              <label>Project *</label>
              <select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} required>
                <option value="">— Select project —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="adm-field"><label>Work Date *</label><input type="date" value={form.work_date} onChange={(e) => setForm({ ...form, work_date: e.target.value })} required /></div>
            <div className="adm-field"><label>Hours Worked</label><input type="number" min="0" max="24" step="any" value={form.hours_worked} onChange={(e) => setForm({ ...form, hours_worked: e.target.value })} /></div>
            <div className="adm-field">
              <label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {ATTENDANCE_STATUSES.map((st) => <option key={st} value={st}>{titleCase(st)}</option>)}
              </select>
            </div>
            <div className="adm-field"><label>Notes</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AttendancePage;
