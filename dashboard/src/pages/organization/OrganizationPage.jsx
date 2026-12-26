import { useState } from 'react';
import { Building2, Plus, Trash2, UserPlus } from 'lucide-react';
import Modal from '../../components/Modal';
import { ROLE_LABELS, ROLE_OPTIONS } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

function OrganizationPage() {
  const {
    users,
    departments,
    adminUser,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    addDepartment,
    addToast,
  } = useAdmin();

  const [userModal, setUserModal] = useState(false);
  const [deptModal, setDeptModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [userForm, setUserForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    roleName: 'worker',
  });
  const [deptForm, setDeptForm] = useState({ name: '', description: '' });

  const handleAddUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addEmployee({
        fullName: userForm.fullName.trim(),
        email: userForm.email.trim().toLowerCase(),
        phone: userForm.phone.trim() || null,
        password: userForm.password,
        roleName: userForm.roleName,
      });
      setUserModal(false);
      setUserForm({ fullName: '', email: '', phone: '', password: '', roleName: 'worker' });
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to create user.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (user, roleName) => {
    try {
      await updateEmployee(user.id, { roleName });
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update role.'), 'error');
    }
  };

  const handleStatusToggle = async (user) => {
    try {
      await updateEmployee(user.id, { isActive: !user.isActive });
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update status.'), 'error');
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Deactivate account for ${user.fullName || user.email}?`)) return;
    try {
      await deleteEmployee(user.id);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to deactivate user.'), 'error');
    }
  };

  const handleAddDept = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addDepartment({
        name: deptForm.name.trim(),
        description: deptForm.description.trim() || null,
      });
      setDeptModal(false);
      setDeptForm({ name: '', description: '' });
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to create department.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="adm-page">
      <section className="adm-card">
        <div className="adm-panel-head">
          <div>
            <h3>Users &amp; Role-Based Access Control ({users.length})</h3>
            <p>Assign lowercase backend RBAC roles and activate/suspend accounts</p>
          </div>
          <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => setUserModal(true)}>
            <UserPlus size={15} /> Add User
          </button>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Position</th>
                <th>Role (RBAC)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = String(u.id) === String(adminUser.id);
                return (
                  <tr key={u.id}>
                    <td><strong>{u.fullName || '—'}</strong></td>
                    <td>{u.email}</td>
                    <td>{u.department}</td>
                    <td>{u.position}</td>
                    <td>
                      <select
                        className="adm-select adm-select-sm"
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`adm-badge ${u.isActive ? 'adm-badge-green' : 'adm-badge-red'}`}
                        style={{ border: 'none', cursor: isSelf ? 'default' : 'pointer' }}
                        disabled={isSelf}
                        onClick={() => handleStatusToggle(u)}
                      >
                        {u.isActive ? 'Active' : 'Suspended'}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="adm-icon-btn adm-danger"
                        disabled={isSelf}
                        onClick={() => handleDelete(u)}
                        title="Deactivate user"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-card">
        <div className="adm-panel-head">
          <div>
            <h3>Departments ({departments.length})</h3>
            <p>Organizational units</p>
          </div>
          <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={() => setDeptModal(true)}>
            <Plus size={15} /> Add Department
          </button>
        </div>

        <div className="adm-dept-grid">
          {departments.map((d) => (
            <div className="adm-dept-card" key={d.id}>
              <div className="adm-dept-icon"><Building2 size={18} /></div>
              <div>
                <strong>{d.name}</strong>
                <span>{d.description || 'No description'}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Modal isOpen={userModal} onClose={() => setUserModal(false)} title="Add New User Account">
        <form className="adm-form" onSubmit={handleAddUser}>
          <div className="adm-form-grid">
            <div className="adm-field"><label>Full Name *</label><input value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} required /></div>
            <div className="adm-field"><label>Email *</label><input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required /></div>
            <div className="adm-field"><label>Phone</label><input value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} /></div>
            <div className="adm-field">
              <label>Role *</label>
              <select value={userForm.roleName} onChange={(e) => setUserForm({ ...userForm, roleName: e.target.value })}>
                {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]} ({r})</option>)}
              </select>
            </div>
            <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
              <label>Temporary Password *</label>
              <input
                type="password"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                placeholder="Min 8 chars, upper, lower, number"
                required
              />
            </div>
          </div>
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setUserModal(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={deptModal} onClose={() => setDeptModal(false)} title="Create Department">
        <form className="adm-form" onSubmit={handleAddDept}>
          <div className="adm-form-grid">
            <div className="adm-field"><label>Department Name *</label><input value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} required /></div>
            <div className="adm-field"><label>Description</label><input value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} /></div>
          </div>
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setDeptModal(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default OrganizationPage;
