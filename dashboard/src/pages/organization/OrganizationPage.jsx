import { useEffect, useMemo, useState } from "react";
import { Building2, RefreshCw, ShieldCheck, UserCheck, Users } from "lucide-react";
import api, { fetchAllPages, getApiErrorMessage } from "../../services/api";

const EMPTY_DEPT_FORM = { name: "", description: "" };
const EMPTY_EMP_FORM = {
  employee_code: "",
  full_name: "",
  email: "",
  position: "",
  department_id: "",
  phone: "",
  hire_date: new Date().toISOString().slice(0, 10),
  status: "active",
};
const EMPTY_USER_FORM = {
  fullName: "",
  email: "",
  phone: "",
  role: "worker",
  password: "",
};

const ROLE_LABELS = {
  administrator: "Administrator",
  general_manager: "General Manager",
  department_manager: "Department Manager",
  project_manager: "Project Manager",
  engineer: "Engineer",
  procurement_officer: "Procurement Officer",
  storekeeper: "Storekeeper",
  finance_officer: "Finance Officer",
  worker: "Worker",
};

function formatRoleLabel(roleName) {
  if (!roleName) return "—";
  return ROLE_LABELS[roleName] || roleName.replace(/_/g, " ");
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

export default function OrganizationPage() {
  const [activeTab, setActiveTab] = useState("employees");
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    loadedVersion: -1,
    departments: [],
    employees: [],
    users: [],
    roles: [],
    currentUser: null,
    error: "",
  });
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Filters
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState("all");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [userActiveFilter, setUserActiveFilter] = useState("all");

  // Forms
  const [showDeptForm, setShowDeptForm] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deptForm, setDeptForm] = useState(EMPTY_DEPT_FORM);

  const [showEmpForm, setShowEmpForm] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [empForm, setEmpForm] = useState(EMPTY_EMP_FORM);

  const [showUserForm, setShowUserForm] = useState(false);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);

  const [saving, setSaving] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    Promise.all([
      fetchAllPages("/departments", {}, { signal: controller.signal }),
      fetchAllPages("/employees", {}, { signal: controller.signal }),
      fetchAllPages("/auth/users", {}, { signal: controller.signal }),
      api.get("/auth/roles", { signal: controller.signal }),
      api.get("/auth/me", { signal: controller.signal }),
    ])
      .then(([departments, employees, users, rolesRes, meRes]) => {
        if (!active) return;
        setState({
          loadedVersion: version,
          departments,
          employees,
          users,
          roles: Array.isArray(rolesRes.data?.data) ? rolesRes.data.data : [],
          currentUser: meRes.data?.data?.user || null,
          error: "",
        });
      })
      .catch((err) => {
        if (!active || err?.name === "CanceledError") return;
        setState((prev) => ({
          ...prev,
          loadedVersion: version,
          error: getApiErrorMessage(err, "Unable to load organization data."),
        }));
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [version]);

  const loading = state.loadedVersion !== version;
  const { departments, employees, users, roles, currentUser, error } = state;

  const activeEmployeesCount = useMemo(
    () => employees.filter((e) => e.status === "active").length,
    [employees],
  );

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter(
      (dept) =>
        !q ||
        String(dept.name || "").toLowerCase().includes(q) ||
        String(dept.description || "").toLowerCase().includes(q),
    );
  }, [departments, search]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesSearch =
        !q ||
        String(emp.full_name || "").toLowerCase().includes(q) ||
        String(emp.employee_code || "").toLowerCase().includes(q) ||
        String(emp.email || "").toLowerCase().includes(q) ||
        String(emp.position || "").toLowerCase().includes(q);
      const matchesDept =
        departmentFilter === "all" ||
        String(emp.department_id ?? "") === String(departmentFilter);
      const matchesStatus =
        employeeStatusFilter === "all" || emp.status === employeeStatusFilter;
      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [employees, search, departmentFilter, employeeStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch =
        !q ||
        String(user.fullName || "").toLowerCase().includes(q) ||
        String(user.email || "").toLowerCase().includes(q) ||
        String(user.role || "").toLowerCase().includes(q);
      const matchesRole = userRoleFilter === "all" || user.role === userRoleFilter;
      const matchesActive =
        userActiveFilter === "all" ||
        (userActiveFilter === "active" ? user.isActive : !user.isActive);
      return matchesSearch && matchesRole && matchesActive;
    });
  }, [users, search, userRoleFilter, userActiveFilter]);

  const refresh = () => setVersion((v) => v + 1);

  // Department handlers
  const openCreateDepartment = () => {
    setEditingDept(null);
    setDeptForm(EMPTY_DEPT_FORM);
    setShowDeptForm(true);
    setFeedback({ type: "", text: "" });
  };

  const openEditDepartment = (dept) => {
    setEditingDept(dept);
    setDeptForm({ name: dept.name || "", description: dept.description || "" });
    setShowDeptForm(true);
    setFeedback({ type: "", text: "" });
  };

  const handleSaveDepartment = async (event) => {
    event.preventDefault();
    if (!deptForm.name.trim()) {
      setFeedback({ type: "error", text: "Department name is required." });
      return;
    }
    try {
      setSaving(true);
      setFeedback({ type: "", text: "" });
      const payload = {
        name: deptForm.name.trim(),
        description: deptForm.description.trim() || null,
      };
      if (editingDept) {
        await api.put(`/departments/${editingDept.id}`, payload);
      } else {
        await api.post("/departments", payload);
      }
      setShowDeptForm(false);
      setEditingDept(null);
      setDeptForm(EMPTY_DEPT_FORM);
      setFeedback({
        type: "success",
        text: editingDept
          ? "Department updated successfully."
          : "Department created successfully.",
      });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to save department."),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDepartment = async (dept) => {
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    try {
      setFeedback({ type: "", text: "" });
      await api.delete(`/departments/${dept.id}`);
      setFeedback({ type: "success", text: `Department "${dept.name}" deleted.` });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to delete department."),
      });
    }
  };

  // Employee handlers
  const openCreateEmployee = () => {
    setEditingEmp(null);
    setEmpForm({
      ...EMPTY_EMP_FORM,
      hire_date: new Date().toISOString().slice(0, 10),
    });
    setShowEmpForm(true);
    setFeedback({ type: "", text: "" });
  };

  const openEditEmployee = (emp) => {
    setEditingEmp(emp);
    setEmpForm({
      employee_code: emp.employee_code || "",
      full_name: emp.full_name || "",
      email: emp.email || "",
      position: emp.position || "",
      department_id: emp.department_id ? String(emp.department_id) : "",
      phone: emp.phone || "",
      hire_date: emp.hire_date ? String(emp.hire_date).slice(0, 10) : "",
      status: emp.status || "active",
    });
    setShowEmpForm(true);
    setFeedback({ type: "", text: "" });
  };

  const handleSaveEmployee = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      setFeedback({ type: "", text: "" });
      const payload = {
        employee_code: empForm.employee_code.trim(),
        full_name: empForm.full_name.trim(),
        email: empForm.email.trim(),
        position: empForm.position.trim(),
        department_id: empForm.department_id ? Number(empForm.department_id) : null,
        phone: empForm.phone.trim() || null,
        hire_date: empForm.hire_date,
        status: empForm.status,
      };
      if (editingEmp) {
        await api.put(`/employees/${editingEmp.id}`, payload);
      } else {
        await api.post("/employees", payload);
      }
      setShowEmpForm(false);
      setEditingEmp(null);
      setEmpForm(EMPTY_EMP_FORM);
      setFeedback({
        type: "success",
        text: editingEmp
          ? "Employee updated successfully."
          : "Employee added successfully.",
      });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to save employee."),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEmployee = async (emp) => {
    if (!window.confirm(`Delete employee ${emp.full_name} (${emp.employee_code})?`)) {
      return;
    }
    try {
      setFeedback({ type: "", text: "" });
      await api.delete(`/employees/${emp.id}`);
      setFeedback({ type: "success", text: `Employee "${emp.full_name}" deleted.` });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to delete employee."),
      });
    }
  };

  // User account handlers
  const handleCreateUser = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      setFeedback({ type: "", text: "" });
      await api.post("/auth/users", {
        fullName: userForm.fullName.trim(),
        email: userForm.email.trim(),
        phone: userForm.phone.trim() || null,
        role: userForm.role,
        password: userForm.password,
      });
      setShowUserForm(false);
      setUserForm(EMPTY_USER_FORM);
      setFeedback({ type: "success", text: "User account created successfully." });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to create user account."),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangeUserRole = async (user, nextRole) => {
    if (!nextRole || nextRole === user.role) return;
    try {
      setUpdatingUserId(user.id);
      setFeedback({ type: "", text: "" });
      await api.patch(`/auth/users/${user.id}/role`, { role: nextRole });
      setFeedback({
        type: "success",
        text: `Updated role for ${user.fullName} to ${formatRoleLabel(nextRole)}.`,
      });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to update user role."),
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleToggleUserStatus = async (user) => {
    try {
      setUpdatingUserId(user.id);
      setFeedback({ type: "", text: "" });
      await api.patch(`/auth/users/${user.id}/status`, { isActive: !user.isActive });
      setFeedback({
        type: "success",
        text: `${user.fullName} is now ${!user.isActive ? "active" : "inactive"}.`,
      });
      refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Unable to update user status."),
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  return (
    <div className="projects-page">
      <div className="page-heading">
        <div>
          <h1>Organization</h1>
          <p>Manage company departments, employees, user accounts, and roles.</p>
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

          {activeTab === "employees" && (
            <button type="button" className="add-project-btn" onClick={openCreateEmployee}>
              + Add Employee
            </button>
          )}
          {activeTab === "departments" && (
            <button type="button" className="add-project-btn" onClick={openCreateDepartment}>
              + Add Department
            </button>
          )}
          {activeTab === "users" && (
            <button
              type="button"
              className="add-project-btn"
              onClick={() => {
                setShowUserForm(true);
                setFeedback({ type: "", text: "" });
              }}
            >
              + Create User
            </button>
          )}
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
            <span>Total Employees</span>
            <span className="stat-icon blue"><Users size={18} /></span>
          </div>
          <h3>{loading ? "—" : employees.length}</h3>
          <p>Registered workforce records</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Active Employees</span>
            <span className="stat-icon green"><UserCheck size={18} /></span>
          </div>
          <h3>{loading ? "—" : activeEmployeesCount}</h3>
          <p>Currently active staff</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>Departments</span>
            <span className="stat-icon orange"><Building2 size={18} /></span>
          </div>
          <h3>{loading ? "—" : departments.length}</h3>
          <p>Operational units</p>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span>User Accounts</span>
            <span className="stat-icon purple"><ShieldCheck size={18} /></span>
          </div>
          <h3>{loading ? "—" : users.length}</h3>
          <p>System login accounts</p>
        </div>
      </section>

      <div className="wf-tabs" role="tablist" aria-label="Organization sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "employees"}
          className={`wf-tab-btn ${activeTab === "employees" ? "active" : ""}`}
          onClick={() => setActiveTab("employees")}
        >
          Employees ({employees.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "departments"}
          className={`wf-tab-btn ${activeTab === "departments" ? "active" : ""}`}
          onClick={() => setActiveTab("departments")}
        >
          Departments ({departments.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "users"}
          className={`wf-tab-btn ${activeTab === "users" ? "active" : ""}`}
          onClick={() => setActiveTab("users")}
        >
          Users & Roles ({users.length})
        </button>
      </div>

      {activeTab === "departments" && showDeptForm && (
        <div className="dashboard-panel project-form-panel">
          <h2>{editingDept ? "Edit Department" : "Create Department"}</h2>
          <form onSubmit={handleSaveDepartment}>
            <div>
              <label htmlFor="dept-name">Department Name *</label>
              <input
                id="dept-name"
                type="text"
                value={deptForm.name}
                onChange={(e) => setDeptForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>

            <div className="wf-full-row">
              <label htmlFor="dept-desc">Description</label>
              <textarea
                id="dept-desc"
                rows={3}
                value={deptForm.description}
                onChange={(e) =>
                  setDeptForm((f) => ({ ...f, description: e.target.value }))
                }
              />
            </div>

            <div>
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : editingDept ? "Update Department" : "Create Department"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowDeptForm(false);
                  setEditingDept(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === "employees" && showEmpForm && (
        <div className="dashboard-panel project-form-panel">
          <h2>{editingEmp ? "Edit Employee" : "Add Employee"}</h2>
          <form onSubmit={handleSaveEmployee}>
            <div>
              <label htmlFor="emp-code">Employee Code *</label>
              <input
                id="emp-code"
                type="text"
                value={empForm.employee_code}
                onChange={(e) =>
                  setEmpForm((f) => ({ ...f, employee_code: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label htmlFor="emp-name">Full Name *</label>
              <input
                id="emp-name"
                type="text"
                value={empForm.full_name}
                onChange={(e) =>
                  setEmpForm((f) => ({ ...f, full_name: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label htmlFor="emp-email">Email *</label>
              <input
                id="emp-email"
                type="email"
                value={empForm.email}
                onChange={(e) => setEmpForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>

            <div>
              <label htmlFor="emp-position">Position / Title *</label>
              <input
                id="emp-position"
                type="text"
                value={empForm.position}
                onChange={(e) =>
                  setEmpForm((f) => ({ ...f, position: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label htmlFor="emp-dept">Department</label>
              <select
                id="emp-dept"
                value={empForm.department_id}
                onChange={(e) =>
                  setEmpForm((f) => ({ ...f, department_id: e.target.value }))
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
              <label htmlFor="emp-phone">Phone</label>
              <input
                id="emp-phone"
                type="text"
                value={empForm.phone}
                onChange={(e) => setEmpForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>

            <div>
              <label htmlFor="emp-hire-date">Hire Date *</label>
              <input
                id="emp-hire-date"
                type="date"
                value={empForm.hire_date}
                onChange={(e) =>
                  setEmpForm((f) => ({ ...f, hire_date: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label htmlFor="emp-status">Status</label>
              <select
                id="emp-status"
                value={empForm.status}
                onChange={(e) => setEmpForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div>
              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : editingEmp ? "Update Employee" : "Create Employee"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowEmpForm(false);
                  setEditingEmp(null);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === "users" && showUserForm && (
        <div className="dashboard-panel project-form-panel">
          <h2>Create User Account</h2>
          <form onSubmit={handleCreateUser}>
            <div>
              <label htmlFor="user-name">Full Name *</label>
              <input
                id="user-name"
                type="text"
                value={userForm.fullName}
                onChange={(e) =>
                  setUserForm((f) => ({ ...f, fullName: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label htmlFor="user-email">Email *</label>
              <input
                id="user-email"
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>

            <div>
              <label htmlFor="user-phone">Phone</label>
              <input
                id="user-phone"
                type="text"
                value={userForm.phone}
                onChange={(e) => setUserForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>

            <div>
              <label htmlFor="user-role">Role *</label>
              <select
                id="user-role"
                value={userForm.role}
                onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value }))}
              >
                {(roles.length > 0
                  ? roles
                  : Object.keys(ROLE_LABELS).map((name) => ({ id: name, name }))
                ).map((role) => (
                  <option key={role.name} value={role.name}>
                    {formatRoleLabel(role.name)}
                  </option>
                ))}
              </select>
            </div>

            <div className="wf-full-row">
              <label htmlFor="user-password">
                Password * (8+ chars with uppercase, lowercase, and number)
              </label>
              <input
                id="user-password"
                type="password"
                minLength={8}
                value={userForm.password}
                onChange={(e) =>
                  setUserForm((f) => ({ ...f, password: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <button type="submit" disabled={saving}>
                {saving ? "Creating..." : "Create User"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowUserForm(false);
                  setUserForm(EMPTY_USER_FORM);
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
            placeholder={
              activeTab === "employees"
                ? "Search employees by name, code, email, or position..."
                : activeTab === "departments"
                  ? "Search departments..."
                  : "Search users by name, email, or role..."
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {activeTab === "employees" && (
            <>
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
                value={employeeStatusFilter}
                onChange={(e) => setEmployeeStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </>
          )}

          {activeTab === "users" && (
            <>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
              >
                <option value="all">All Roles</option>
                {(roles.length > 0
                  ? roles
                  : Object.keys(ROLE_LABELS).map((name) => ({ id: name, name }))
                ).map((role) => (
                  <option key={role.name} value={role.name}>
                    {formatRoleLabel(role.name)}
                  </option>
                ))}
              </select>

              <select
                value={userActiveFilter}
                onChange={(e) => setUserActiveFilter(e.target.value)}
              >
                <option value="all">All Account States</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </>
          )}
        </div>

        {loading ? (
          <p className="inventory-empty">Loading organization records...</p>
        ) : activeTab === "employees" ? (
          <div className="projects-table-wrapper">
            <table className="projects-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Position</th>
                  <th>Department</th>
                  <th>Hire Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan="8">No matching employees found.</td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id}>
                      <td>{emp.employee_code}</td>
                      <td><strong>{emp.full_name}</strong></td>
                      <td>{emp.email}</td>
                      <td>{emp.position}</td>
                      <td>{emp.department_name || "Unassigned"}</td>
                      <td>{formatDate(emp.hire_date)}</td>
                      <td>
                        <span className={`project-status ${emp.status}`}>
                          {emp.status?.replace("_", " ") || "active"}
                        </span>
                      </td>
                      <td className="wf-table-actions">
                        <button
                          type="button"
                          className="wf-btn-sm"
                          onClick={() => openEditEmployee(emp)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="wf-btn-sm danger"
                          onClick={() => handleDeleteEmployee(emp)}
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
        ) : activeTab === "departments" ? (
          <div className="projects-table-wrapper">
            <table className="projects-table">
              <thead>
                <tr>
                  <th>Department Name</th>
                  <th>Description</th>
                  <th>Employees</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDepartments.length === 0 ? (
                  <tr>
                    <td colSpan="5">No matching departments found.</td>
                  </tr>
                ) : (
                  filteredDepartments.map((dept) => {
                    const memberCount = employees.filter(
                      (emp) => Number(emp.department_id) === Number(dept.id),
                    ).length;
                    return (
                      <tr key={dept.id}>
                        <td><strong>{dept.name}</strong></td>
                        <td>{dept.description || "—"}</td>
                        <td>{memberCount}</td>
                        <td>{formatDate(dept.created_at)}</td>
                        <td className="wf-table-actions">
                          <button
                            type="button"
                            className="wf-btn-sm"
                            onClick={() => openEditDepartment(dept)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="wf-btn-sm danger"
                            onClick={() => handleDeleteDepartment(dept)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="projects-table-wrapper">
            <table className="projects-table">
              <thead>
                <tr>
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="6">No matching users found.</td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => {
                    const isSelf =
                      currentUser && String(currentUser.id) === String(user.id);
                    const busy = updatingUserId === user.id;
                    return (
                      <tr key={user.id}>
                        <td>
                          <strong>{user.fullName}</strong>
                          {isSelf && <span className="wf-self-tag"> (You)</span>}
                        </td>
                        <td>{user.email}</td>
                        <td>{user.phone || "—"}</td>
                        <td>
                          <select
                            className="wf-inline-select"
                            aria-label={`Role for ${user.fullName}`}
                            value={user.role || "worker"}
                            disabled={isSelf || busy}
                            onChange={(e) => handleChangeUserRole(user, e.target.value)}
                          >
                            {(roles.length > 0
                              ? roles
                              : Object.keys(ROLE_LABELS).map((name) => ({ id: name, name }))
                            ).map((role) => (
                              <option key={role.name} value={role.name}>
                                {formatRoleLabel(role.name)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <span
                            className={`project-status ${user.isActive ? "active" : "on_hold"}`}
                          >
                            {user.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="wf-table-actions">
                          <button
                            type="button"
                            className={`wf-btn-sm ${user.isActive ? "danger" : ""}`}
                            disabled={isSelf || busy}
                            onClick={() => handleToggleUserStatus(user)}
                          >
                            {user.isActive ? "Deactivate" : "Activate"}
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
      </div>
    </div>
  );
}
