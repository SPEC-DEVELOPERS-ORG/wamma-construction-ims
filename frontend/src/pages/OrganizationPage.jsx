import { useMemo, useState } from 'react';
import {
  Building2,
  Edit3,
  FileSearch,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import Modal from '../components/Modal';
import { ROLE_OPTIONS, roleLabel, titleCase } from '../data/constants';
import { getApiErrorMessage } from '../services/api';
import { useApp } from '../hooks/useApp';
import { formatDate } from '../services/requestService';

const EMPTY_DEPT_FORM = { name: '', description: '' };
const EMPTY_STAFF_FORM = {
  employee_code: '',
  full_name: '',
  email: '',
  position: '',
  department_id: '',
  phone: '',
  hire_date: new Date().toISOString().slice(0, 10),
  status: 'active',
};
const EMPTY_USER_FORM = {
  fullName: '',
  email: '',
  phone: '',
  role: 'worker',
  password: '',
};

export default function OrganizationPage() {
  const {
    currentUser,
    role,
    isSystemAdmin,
    departments,
    staff,
    users,
    hasPermission,
    addDepartment,
    updateDepartment,
    deleteDepartment,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    addEmployee,
    updateEmployee,
    addToast,
  } = useApp();

  const canReadEmployees = hasPermission('employees:read');
  const canManageEmployees = hasPermission('employees:manage');
  const canManageDepartments = hasPermission('departments:manage');
  const canManageUsers =
    isSystemAdmin || String(role || '').toLowerCase() === 'administrator';

  const [activeTab, setActiveTab] = useState(
    canReadEmployees ? 'employees' : 'departments'
  );
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Department Modal
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState(null);
  const [deptForm, setDeptForm] = useState(EMPTY_DEPT_FORM);
  const [deptError, setDeptError] = useState('');

  // Staff / Employee Modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [staffForm, setStaffForm] = useState(EMPTY_STAFF_FORM);
  const [staffError, setStaffError] = useState('');

  // User Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);
  const [userError, setUserError] = useState('');

  const [saving, setSaving] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);

  const activeStaffCount = useMemo(
    () => staff.filter((emp) => emp.status === 'active').length,
    [staff]
  );

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter(
      (dept) =>
        !q ||
        String(dept.name || '').toLowerCase().includes(q) ||
        String(dept.description || '').toLowerCase().includes(q)
    );
  }, [departments, search]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((emp) => {
      if (
        departmentFilter !== 'all' &&
        String(emp.department_id ?? '') !== String(departmentFilter)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && emp.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(emp.full_name || '').toLowerCase().includes(q) ||
        String(emp.employee_code || '').toLowerCase().includes(q) ||
        String(emp.email || '').toLowerCase().includes(q) ||
        String(emp.position || '').toLowerCase().includes(q)
      );
    });
  }, [staff, search, departmentFilter, statusFilter]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      if (!q) return true;
      return (
        String(user.fullName || '').toLowerCase().includes(q) ||
        String(user.email || '').toLowerCase().includes(q) ||
        String(user.role || '').toLowerCase().includes(q)
      );
    });
  }, [users, search]);

  // Department handlers
  const openCreateDept = () => {
    setEditingDeptId(null);
    setDeptForm(EMPTY_DEPT_FORM);
    setDeptError('');
    setDeptModalOpen(true);
  };

  const openEditDept = (dept) => {
    setEditingDeptId(dept.id);
    setDeptForm({ name: dept.name || '', description: dept.description || '' });
    setDeptError('');
    setDeptModalOpen(true);
  };

  const handleSaveDept = async (e) => {
    e.preventDefault();
    setDeptError('');
    if (!deptForm.name.trim()) {
      setDeptError('Department name is required.');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        name: deptForm.name.trim(),
        description: deptForm.description.trim() || null,
      };
      if (editingDeptId) {
        await updateDepartment(editingDeptId, payload);
        addToast(`Department "${payload.name}" updated.`, 'success');
      } else {
        await addDepartment(payload);
        addToast(`Department "${payload.name}" created.`, 'success');
      }
      setDeptModalOpen(false);
    } catch (err) {
      setDeptError(getApiErrorMessage(err, 'Unable to save department.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDept = async (dept) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    try {
      await deleteDepartment(dept.id);
      addToast(`Department "${dept.name}" deleted.`, 'info');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to delete department.'), 'error');
    }
  };

  // Staff / Employee handlers
  const openCreateStaff = () => {
    setEditingStaffId(null);
    setStaffForm({
      ...EMPTY_STAFF_FORM,
      hire_date: new Date().toISOString().slice(0, 10),
    });
    setStaffError('');
    setStaffModalOpen(true);
  };

  const openEditStaff = (emp) => {
    setEditingStaffId(emp.id);
    setStaffForm({
      employee_code: emp.employee_code || '',
      full_name: emp.full_name || '',
      email: emp.email || '',
      position: emp.position || '',
      department_id: emp.department_id ? String(emp.department_id) : '',
      phone: emp.phone || '',
      hire_date: emp.hire_date ? String(emp.hire_date).slice(0, 10) : '',
      status: emp.status || 'active',
    });
    setStaffError('');
    setStaffModalOpen(true);
  };

  const handleSaveStaff = async (e) => {
    e.preventDefault();
    setStaffError('');
    try {
      setSaving(true);
      const payload = {
        employee_code: staffForm.employee_code.trim(),
        full_name: staffForm.full_name.trim(),
        email: staffForm.email.trim(),
        position: staffForm.position.trim(),
        department_id: staffForm.department_id ? Number(staffForm.department_id) : null,
        phone: staffForm.phone.trim() || null,
        hire_date: staffForm.hire_date,
        status: staffForm.status,
      };
      if (editingStaffId) {
        await updateStaffMember(editingStaffId, payload);
        addToast(`Employee "${payload.full_name}" updated.`, 'success');
      } else {
        await addStaffMember(payload);
        addToast(`Employee "${payload.full_name}" added.`, 'success');
      }
      setStaffModalOpen(false);
    } catch (err) {
      setStaffError(getApiErrorMessage(err, 'Unable to save employee.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async (emp) => {
    if (!window.confirm(`Delete employee "${emp.full_name}"?`)) return;
    try {
      await deleteStaffMember(emp.id);
      addToast(`Employee "${emp.full_name}" deleted.`, 'info');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to delete employee.'), 'error');
    }
  };

  // User account handlers
  const handleCreateUser = async (e) => {
    e.preventDefault();
    setUserError('');
    try {
      setSaving(true);
      await addEmployee({
        fullName: userForm.fullName.trim(),
        email: userForm.email.trim(),
        phone: userForm.phone.trim() || null,
        role: userForm.role,
        password: userForm.password,
      });
      addToast(`User "${userForm.fullName.trim()}" created.`, 'success');
      setUserForm(EMPTY_USER_FORM);
      setUserModalOpen(false);
    } catch (err) {
      setUserError(getApiErrorMessage(err, 'Unable to create user account.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    if (!nextRole || nextRole === user.role) return;
    try {
      setUpdatingUserId(user.id);
      await updateEmployee(user.id, { roleName: nextRole });
      addToast(`Updated ${user.fullName} role to ${roleLabel(nextRole)}.`, 'success');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update role.'), 'error');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleToggleActive = async (user) => {
    try {
      setUpdatingUserId(user.id);
      await updateEmployee(user.id, { isActive: !user.isActive });
      addToast(
        `${user.fullName} ${!user.isActive ? 'activated' : 'deactivated'}.`,
        'info'
      );
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update user status.'), 'error');
    } finally {
      setUpdatingUserId(null);
    }
  };

  return (
    <div className="wcims-stack-lg">
      <div className="wcims-summary-grid">
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Departments</span>
          <strong className="wcims-stat-value">{departments.length}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-approved">
          <span className="wcims-stat-label">Employees</span>
          <strong className="wcims-stat-value">
            {canReadEmployees ? staff.length : '—'}
          </strong>
        </div>
        <div className="wcims-stat-card wcims-stat-pending">
          <span className="wcims-stat-label">Active Staff</span>
          <strong className="wcims-stat-value">
            {canReadEmployees ? activeStaffCount : '—'}
          </strong>
        </div>
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">User Accounts</span>
          <strong className="wcims-stat-value">
            {canManageUsers ? users.length : '—'}
          </strong>
        </div>
      </div>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-queue-toolbar">
          <div className="wcims-filter-tabs" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <button
              type="button"
              className={`wcims-filter-tab ${activeTab === 'employees' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('employees')}
            >
              <Users size={15} /> Employees{' '}
              <span className="wcims-tab-count">{canReadEmployees ? staff.length : '—'}</span>
            </button>
            <button
              type="button"
              className={`wcims-filter-tab ${activeTab === 'departments' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('departments')}
            >
              <Building2 size={15} /> Departments{' '}
              <span className="wcims-tab-count">{departments.length}</span>
            </button>
            {canManageUsers && (
              <button
                type="button"
                className={`wcims-filter-tab ${activeTab === 'users' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <ShieldCheck size={15} /> Users & Roles{' '}
                <span className="wcims-tab-count">{users.length}</span>
              </button>
            )}
          </div>

          {activeTab === 'employees' && canManageEmployees && (
            <button type="button" className="wcims-btn wcims-btn-primary" onClick={openCreateStaff}>
              <Plus size={16} />
              <span>Add Employee</span>
            </button>
          )}
          {activeTab === 'departments' && canManageDepartments && (
            <button type="button" className="wcims-btn wcims-btn-primary" onClick={openCreateDept}>
              <Plus size={16} />
              <span>Add Department</span>
            </button>
          )}
          {activeTab === 'users' && canManageUsers && (
            <button
              type="button"
              className="wcims-btn wcims-btn-primary"
              onClick={() => {
                setUserForm(EMPTY_USER_FORM);
                setUserError('');
                setUserModalOpen(true);
              }}
            >
              <Plus size={16} />
              <span>Create User</span>
            </button>
          )}
        </div>

        <div className="wcims-toolbar-left">
          <div className="wcims-search-box">
            <FileSearch size={15} className="wcims-search-icon" />
            <input
              type="search"
              className="wcims-input wcims-search-input"
              placeholder={
                activeTab === 'employees'
                  ? 'Search name, code, email, or position...'
                  : activeTab === 'departments'
                    ? 'Search departments...'
                    : 'Search user name, email, or role...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {activeTab === 'employees' && canReadEmployees && (
            <>
              <select
                className="wcims-select"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                aria-label="Filter by department"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                className="wcims-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by employee status"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </>
          )}
        </div>

        {activeTab === 'employees' ? (
          !canReadEmployees ? (
            <div className="wcims-empty-state">
              <p>
                Your role ({roleLabel(role)}) does not include employee directory access. You can browse
                company departments in the Departments tab.
              </p>
            </div>
          ) : (
            <div className="wcims-table-scroll">
              <table className="wcims-data-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Employee</th>
                    <th>Position</th>
                    <th>Department</th>
                    <th>Hire Date</th>
                    <th>Status</th>
                    {canManageEmployees && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.length === 0 ? (
                    <tr>
                      <td colSpan={canManageEmployees ? 7 : 6} className="wcims-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                        No employees match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((emp) => (
                      <tr key={emp.id}>
                        <td>
                          <code className="wcims-code-id">{emp.employee_code}</code>
                        </td>
                        <td>
                          <strong>{emp.full_name}</strong>
                          <div className="wcims-muted" style={{ fontSize: '12px' }}>
                            {emp.email}
                          </div>
                        </td>
                        <td>{emp.position}</td>
                        <td>{emp.department_name || 'Unassigned'}</td>
                        <td>{formatDate(emp.hire_date)}</td>
                        <td>
                          <span
                            className={`wcims-badge ${
                              emp.status === 'active'
                                ? 'wcims-badge-approved'
                                : emp.status === 'on_leave'
                                  ? 'wcims-badge-pending'
                                  : 'wcims-badge-rejected'
                            }`}
                          >
                            {titleCase(emp.status)}
                          </span>
                        </td>
                        {canManageEmployees && (
                          <td>
                            <div className="wcims-row-actions">
                              <button
                                type="button"
                                className="wcims-btn-icon-subtle"
                                onClick={() => openEditStaff(emp)}
                                title="Edit employee"
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                className="wcims-btn-icon-subtle wcims-btn-icon-danger-subtle"
                                onClick={() => handleDeleteStaff(emp)}
                                title="Delete employee"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'departments' ? (
          <div className="wcims-table-scroll">
            <table className="wcims-data-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Description</th>
                  {canReadEmployees && <th className="wcims-col-num">Staff</th>}
                  <th>Created</th>
                  {canManageDepartments && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredDepartments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3 + (canReadEmployees ? 1 : 0) + (canManageDepartments ? 1 : 0)}
                      className="wcims-muted"
                      style={{ textAlign: 'center', padding: '1.5rem' }}
                    >
                      No departments found.
                    </td>
                  </tr>
                ) : (
                  filteredDepartments.map((dept) => {
                    const count = staff.filter(
                      (emp) => Number(emp.department_id) === Number(dept.id)
                    ).length;
                    return (
                      <tr key={dept.id}>
                        <td>
                          <strong>{dept.name}</strong>
                        </td>
                        <td>{dept.description || '—'}</td>
                        {canReadEmployees && <td className="wcims-col-num">{count}</td>}
                        <td>{formatDate(dept.created_at)}</td>
                        {canManageDepartments && (
                          <td>
                            <div className="wcims-row-actions">
                              <button
                                type="button"
                                className="wcims-btn-icon-subtle"
                                onClick={() => openEditDept(dept)}
                                title="Edit department"
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                className="wcims-btn-icon-subtle wcims-btn-icon-danger-subtle"
                                onClick={() => handleDeleteDept(dept)}
                                title="Delete department"
                              >
                                <Trash2 size={15} />
                              </button>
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
        ) : (
          <div className="wcims-table-scroll">
            <table className="wcims-data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="wcims-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const isSelf = String(user.id) === String(currentUser?.id);
                    const busy = updatingUserId === user.id;
                    return (
                      <tr key={user.id}>
                        <td>
                          <strong>{user.fullName}</strong>
                          {isSelf && (
                            <span className="wcims-muted" style={{ marginLeft: '6px', fontSize: '12px' }}>
                              (You)
                            </span>
                          )}
                        </td>
                        <td>{user.email}</td>
                        <td>
                          <select
                            className="wcims-select"
                            aria-label={`Role for ${user.fullName}`}
                            value={user.role || 'worker'}
                            disabled={isSelf || busy}
                            onChange={(e) => handleRoleChange(user, e.target.value)}
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <option key={r} value={r}>
                                {roleLabel(r)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <span
                            className={`wcims-badge ${
                              user.isActive ? 'wcims-badge-approved' : 'wcims-badge-rejected'
                            }`}
                          >
                            {user.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="wcims-btn wcims-btn-ghost wcims-btn-xs"
                            disabled={isSelf || busy}
                            onClick={() => handleToggleActive(user)}
                          >
                            <UserCheck size={13} />
                            <span>{user.isActive ? 'Deactivate' : 'Activate'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Department Modal */}
      <Modal
        isOpen={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title={editingDeptId ? 'Edit Department' : 'Create Department'}
        subtitle="Organize company workforce and projects by department."
        size="md"
      >
        <form className="wcims-form" onSubmit={handleSaveDept}>
          <div className="wcims-field">
            <label htmlFor="org-dept-name">
              Department Name <span className="wcims-required">*</span>
            </label>
            <input
              id="org-dept-name"
              className="wcims-input"
              value={deptForm.name}
              onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
              required
            />
          </div>
          <div className="wcims-field">
            <label htmlFor="org-dept-desc">Description</label>
            <textarea
              id="org-dept-desc"
              className="wcims-input wcims-textarea"
              rows={3}
              value={deptForm.description}
              onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
            />
          </div>
          {deptError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <span>{deptError}</span>
            </div>
          )}
          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setDeptModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingDeptId ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Employee Modal */}
      <Modal
        isOpen={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title={editingStaffId ? 'Edit Employee' : 'Add Employee'}
        subtitle="Maintain staff records for project assignments and management."
        size="lg"
      >
        <form className="wcims-form" onSubmit={handleSaveStaff}>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="org-emp-code">
                Employee Code <span className="wcims-required">*</span>
              </label>
              <input
                id="org-emp-code"
                className="wcims-input"
                value={staffForm.employee_code}
                onChange={(e) => setStaffForm({ ...staffForm, employee_code: e.target.value })}
                required
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="org-emp-name">
                Full Name <span className="wcims-required">*</span>
              </label>
              <input
                id="org-emp-name"
                className="wcims-input"
                value={staffForm.full_name}
                onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="org-emp-email">
                Email <span className="wcims-required">*</span>
              </label>
              <input
                id="org-emp-email"
                type="email"
                className="wcims-input"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                required
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="org-emp-pos">
                Position <span className="wcims-required">*</span>
              </label>
              <input
                id="org-emp-pos"
                className="wcims-input"
                value={staffForm.position}
                onChange={(e) => setStaffForm({ ...staffForm, position: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="org-emp-dept">Department</label>
              <select
                id="org-emp-dept"
                className="wcims-input"
                value={staffForm.department_id}
                onChange={(e) => setStaffForm({ ...staffForm, department_id: e.target.value })}
              >
                <option value="">Unassigned</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="wcims-field">
              <label htmlFor="org-emp-phone">Phone</label>
              <input
                id="org-emp-phone"
                className="wcims-input"
                value={staffForm.phone}
                onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="org-emp-hire">
                Hire Date <span className="wcims-required">*</span>
              </label>
              <input
                id="org-emp-hire"
                type="date"
                className="wcims-input"
                value={staffForm.hire_date}
                onChange={(e) => setStaffForm({ ...staffForm, hire_date: e.target.value })}
                required
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="org-emp-status">Status</label>
              <select
                id="org-emp-status"
                className="wcims-input"
                value={staffForm.status}
                onChange={(e) => setStaffForm({ ...staffForm, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {staffError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <span>{staffError}</span>
            </div>
          )}
          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setStaffModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingStaffId ? 'Save Changes' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* User Account Modal */}
      <Modal
        isOpen={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Create User Account"
        subtitle="Provision a new login account with role-based permissions."
        size="md"
      >
        <form className="wcims-form" onSubmit={handleCreateUser}>
          <div className="wcims-field">
            <label htmlFor="org-user-name">
              Full Name <span className="wcims-required">*</span>
            </label>
            <input
              id="org-user-name"
              className="wcims-input"
              value={userForm.fullName}
              onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
              required
            />
          </div>
          <div className="wcims-field">
            <label htmlFor="org-user-email">
              Email <span className="wcims-required">*</span>
            </label>
            <input
              id="org-user-email"
              type="email"
              className="wcims-input"
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              required
            />
          </div>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="org-user-phone">Phone</label>
              <input
                id="org-user-phone"
                className="wcims-input"
                value={userForm.phone}
                onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="org-user-role">Role</label>
              <select
                id="org-user-role"
                className="wcims-input"
                value={userForm.role}
                onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
              >
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="wcims-field">
            <label htmlFor="org-user-pass">
              Password <span className="wcims-required">*</span>
            </label>
            <input
              id="org-user-pass"
              type="password"
              minLength={8}
              className="wcims-input"
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              placeholder="8+ chars with upper, lower, and digit"
              required
            />
          </div>
          {userError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <span>{userError}</span>
            </div>
          )}
          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setUserModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
