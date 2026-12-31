import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppContext } from './appContextObject';
import api, {
  COMPANY_KEY,
  TOKEN_KEY,
  USER_KEY,
  clearAccessToken,
  clearRememberedItem,
  getAccessToken,
  getApiErrorMessage,
  getUserWithAdminFlag,
  responseData,
  setAccessToken,
  setRememberedItem,
} from '../services/api';
import { titleCase } from '../data/constants';
import {
  normalizeAttendance,
  normalizeDepartment,
  normalizeExpense,
  normalizeInvoice,
  normalizeMaterial,
  normalizeMaterialRequest,
  normalizeMovement,
  normalizePurchaseOrder,
  normalizeProject,
  normalizeSupplier,
  normalizeUser,
  responseData as dataOf,
  toNumber,
} from '../services/normalizers';

const EMPTY_SESSION = {
  token: null,
  user: null,
  memberships: [],
  activeCompany: null,
  activeCompanyId: null,
  permissions: [],
  isSystemAdmin: false,
  needsCompanySelection: false,
  remember: true,
};

const EMPTY_DATA = {
  projects: [],
  departments: [],
  users: [],
  staff: [],
  materials: [],
  movements: [],
  movementsAvailable: false,
  suppliers: [],
  purchaseOrders: [],
  requests: [],
  attendance: [],
  finance: [],
  requestLogs: [],
  summary: null,
  milestones: [],
};

function getId(value) {
  return value === null || value === undefined ? null : String(value);
}

function buildMap(items, key) {
  return new Map(items.map((item) => [getId(item[key]), item]));
}

function getList(body, key = 'items') {
  const data = dataOf({ data: body });
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return Array.isArray(body?.[key]) ? body[key] : [];
}

async function fetchAllPages(path, params = {}, limit = 100) {
  const items = [];
  let pageNum = 1;
  for (;;) {
    const res = await api.get(path, { params: { ...params, limit, page: pageNum } });
    const body = res.data;
    const page = getList(body);
    items.push(...page);
    const pagination = body?.pagination || body?.data?.pagination;
    const total = Number(pagination?.total);
    if (page.length === 0) break;
    if (Number.isFinite(total)) {
      if (items.length >= total) break;
    } else if (page.length < limit) {
      break;
    }
    pageNum += 1;
    if (pageNum > 1000) break; // safety cap
  }
  return items;
}

export function AppProvider({ children }) {
  const [session, setSession] = useState(EMPTY_SESSION);
  const sessionRef = useRef(EMPTY_SESSION);
  const dataRef = useRef(EMPTY_DATA);
  const dataCompanyIdRef = useRef(null);
  const [data, setData] = useState(EMPTY_DATA);
  const [initializing, setInitializing] = useState(() => Boolean(getAccessToken()));
  const [refreshing, setRefreshing] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [activityLog, setActivityLog] = useState([]);
  const [toasts, setToasts] = useState([]);
  const workspaceGenRef = useRef(0);
  const sessionGenRef = useRef(0);

  const updateSession = useCallback((patch) => {
    const next =
      typeof patch === 'function' ? patch(sessionRef.current) : { ...sessionRef.current, ...patch };
    sessionRef.current = next;
    setSession(next);
    return next;
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const recordActivity = useCallback((module, action, target, detail, actor) => {
    const resolvedActor =
      actor || sessionRef.current.user?.fullName || sessionRef.current.user?.email || 'User';
    setActivityLog((prev) =>
      [
        {
          id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          module,
          category: module,
          action,
          actor: resolvedActor,
          target: String(target ?? ''),
          detail: detail || '',
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 100)
    );
  }, []);

  const hasPermission = useCallback(
    (permission) => {
      const permissions = session.permissions || [];
      return permissions.includes('*') || permissions.includes(permission);
    },
    [session.permissions]
  );

  const clearSession = useCallback(() => {
    sessionGenRef.current += 1;
    workspaceGenRef.current += 1;
    clearAccessToken();
    clearRememberedItem(USER_KEY);
    clearRememberedItem(COMPANY_KEY);
    updateSession(EMPTY_SESSION);
    dataRef.current = EMPTY_DATA;
    dataCompanyIdRef.current = null;
    setData(EMPTY_DATA);
    setActivityLog([]);
    setConnectionError('');
    setInitializing(false);
  }, [updateSession]);

  const loadProfile = useCallback(async () => {
    const res = await api.get('/auth/me');
    const profile = responseData(res);
    if (!profile?.user) {
      throw new Error('Unable to load authenticated profile.');
    }
    const user = {
      ...getUserWithAdminFlag(profile),
      role: String(profile.user.role || '').toLowerCase(),
    };
    const memberships = Array.isArray(profile.memberships) ? profile.memberships : [];
    const activeCompanyId = getId(
      profile.activeCompanyId ?? profile.activeCompany?.company_id
    );
    const activeCompany =
      profile.activeCompany ||
      memberships.find((m) => getId(m.company_id) === activeCompanyId) ||
      null;

    updateSession({
      token: getAccessToken(),
      remember: Boolean(window.localStorage.getItem(TOKEN_KEY)),
      user,
      memberships,
      permissions: Array.isArray(profile.permissions) ? profile.permissions : [],
      isSystemAdmin: user.isSystemAdmin === true,
      activeCompanyId,
      activeCompany,
      needsCompanySelection: !activeCompanyId && memberships.length > 0,
    });
    setRememberedItem(USER_KEY, JSON.stringify(user), sessionRef.current.remember);
    return { user, memberships, activeCompanyId, activeCompany };
  }, [updateSession]);

  const loadWorkspace = useCallback(async () => {
    const current = sessionRef.current;
    if (!current.token) return EMPTY_DATA;
    const companyId = current.activeCompanyId;
    const gen = ++workspaceGenRef.current;
    const sessionGen = sessionGenRef.current;
    const isStale = () =>
      gen !== workspaceGenRef.current ||
      sessionGen !== sessionGenRef.current ||
      sessionRef.current.token !== current.token ||
      getId(sessionRef.current.activeCompanyId) !== getId(companyId);

    const can = (permission) =>
      (current.permissions || []).includes('*') ||
      (current.permissions || []).includes(permission);

    const prev =
      getId(dataCompanyIdRef.current) === getId(companyId)
        ? dataRef.current
        : EMPTY_DATA;
    const safe = async (label, fn, fallback) => {
      try { return { ok: true, value: await fn() }; }
      catch (err) { console.warn('[workspace] ' + label + ' failed', err); return { ok: false, value: fallback, err }; }
    };

    const isAdmin =
      current.user?.isSystemAdmin === true ||
      String(current.user?.role || '').toLowerCase() === 'administrator';
    const [
      departmentsR, projectsR, usersR, staffR, attendanceR, milestonesR,
      materialsR, suppliersR, purchaseOrdersR, materialRequestsR,
      expensesR, invoicesR, operationsR, summaryR,
    ] = await Promise.all([
      safe('departments', () => fetchAllPages('/departments'), prev.departments),
      safe('projects', () => fetchAllPages('/projects'), prev.projects),
      isAdmin ? safe('users', () => fetchAllPages('/auth/users'), prev.users) : Promise.resolve({ ok: true, value: prev.users, skipped: true }),
      can('employees:read') ? safe('staff', () => fetchAllPages('/employees'), prev.staff) : Promise.resolve({ ok: true, value: prev.staff, skipped: true }),
      can('attendance:read') ? safe('attendance', () => fetchAllPages('/attendance'), prev.attendance) : Promise.resolve({ ok: true, value: prev.attendance, skipped: true }),
      can('milestones:read') ? safe('milestones', () => fetchAllPages('/milestones'), prev.milestones) : Promise.resolve({ ok: true, value: prev.milestones, skipped: true }),
      companyId ? safe('materials', () => fetchAllPages('/materials'), prev.materials) : Promise.resolve({ ok: true, value: prev.materials, skipped: true }),
      companyId ? safe('suppliers', () => fetchAllPages('/suppliers'), prev.suppliers) : Promise.resolve({ ok: true, value: prev.suppliers, skipped: true }),
      companyId ? safe('purchaseOrders', () => fetchAllPages('/purchase-orders'), prev.purchaseOrders) : Promise.resolve({ ok: true, value: prev.purchaseOrders, skipped: true }),
      companyId ? safe('materialRequests', () => fetchAllPages('/material-requests'), prev.requests) : Promise.resolve({ ok: true, value: prev.requests, skipped: true }),
      companyId && can('finance:read') ? safe('expenses', () => fetchAllPages('/finance/expenses'), prev.finance.filter((f) => f.kind === 'expense')) : Promise.resolve({ ok: true, value: null, skipped: true }),
      companyId && can('finance:read') ? safe('invoices', () => fetchAllPages('/finance/invoices'), prev.finance.filter((f) => f.kind === 'invoice')) : Promise.resolve({ ok: true, value: null, skipped: true }),
      companyId && can('reports:read') ? safe('operations', async () => dataOf(await api.get('/dashboard/operations')), null) : Promise.resolve({ ok: true, value: null, skipped: true }),
      companyId && can('reports:read') ? safe('summary', async () => dataOf(await api.get('/dashboard/summary')), prev.summary) : Promise.resolve({ ok: true, value: prev.summary, skipped: true }),
    ]);

    if (isStale()) return dataRef.current;

    const results = [departmentsR, projectsR, usersR, staffR, attendanceR, milestonesR, materialsR, suppliersR, purchaseOrdersR, materialRequestsR, expensesR, invoicesR, operationsR, summaryR];
    const failed = results.filter((r) => !r.ok && !r.skipped);
    const networkFailure = failed.find((r) => r.err && !r.err.response);
    if (failed.length === results.filter((r) => !r.skipped).length && networkFailure) {
      setConnectionError(getApiErrorMessage(networkFailure.err, 'Unable to reach the API.'));
      return dataRef.current;
    }
    setConnectionError(failed.length ? 'Some workspace data could not be loaded (' + failed.length + ' section(s)). Showing last known values.' : '');

    // Use fresh values when fetch succeeded; preserve previous normalized data on failure.
    const rawUsers = usersR.ok ? usersR.value : null;
    const rawStaff = staffR.ok ? staffR.value : null;
    const rawDepartments = departmentsR.ok ? departmentsR.value.map(normalizeDepartment) : null;
    const rawProjects = projectsR.ok ? projectsR.value : null;
    const rawMilestones = milestonesR.ok ? milestonesR.value : null;
    const rawAttendance = attendanceR.ok ? attendanceR.value : null;
    const rawMaterials = materialsR.ok ? materialsR.value.map(normalizeMaterial) : null;
    const rawSuppliers = suppliersR.ok ? suppliersR.value.map(normalizeSupplier) : null;
    const rawOrders = purchaseOrdersR.ok ? purchaseOrdersR.value : null;
    const rawRequests = materialRequestsR.ok ? materialRequestsR.value : null;
    const rawExpenses = expensesR.ok && Array.isArray(expensesR.value) ? expensesR.value : null;
    const rawInvoices = invoicesR.ok && Array.isArray(invoicesR.value) ? invoicesR.value : null;
    const operations = operationsR.ok && operationsR.value ? operationsR.value : null;
    const summary = summaryR.ok ? summaryR.value : prev.summary;
    const departments = rawDepartments || prev.departments;
    const departmentsById = buildMap(departments, 'id');
    const employeesByEmail = new Map((rawStaff || prev.staff).map((emp) => [String(emp.email || '').toLowerCase(), emp]));
    let users;
    if (rawUsers && rawUsers.length) {
      users = rawUsers.map((u) => normalizeUser(u, employeesByEmail, departmentsById));
    } else if (rawUsers && rawStaff) {
      const baseUsers = (rawUsers.length ? rawUsers : rawStaff).map((emp) => ({
        id: emp.id, fullName: emp.full_name, email: emp.email, phone: emp.phone,
        role: emp.position || '', isActive: String(emp.status || '').toLowerCase() === 'active',
      }));
      users = baseUsers.map((u) => normalizeUser(u, employeesByEmail, departmentsById));
    } else {
      users = prev.users;
    }
    const usersById = buildMap(users, 'id');

    let projects;
    if (rawProjects) {
      const milestones = rawMilestones || [];
      const progressSums = new Map();
      const progressCounts = new Map();
      milestones.forEach((m) => {
        const key = getId(m.project_id); if (key === null) return;
        progressSums.set(key, (progressSums.get(key) || 0) + toNumber(m.progress_percent));
        progressCounts.set(key, (progressCounts.get(key) || 0) + 1);
      });
      const progressByProject = new Map();
      progressCounts.forEach((count, key) => { progressByProject.set(key, progressSums.get(key) / count); });
      projects = rawProjects.map((p) => normalizeProject(p, progressByProject));
    } else {
      projects = prev.projects;
    }
    const projectsById = buildMap(projects, 'id');
    const materials = rawMaterials || prev.materials;
    const materialsById = buildMap(materials, 'id');

    let requests;
    if (rawRequests) {
      const requestDetails = await Promise.allSettled(
        rawRequests.map((r) => api.get('/material-requests/' + r.id))
      );
      if (isStale()) return dataRef.current;
      requests = rawRequests.map((r, index) => {
        const detailResult = requestDetails[index];
        const detail = detailResult.status === 'fulfilled' ? dataOf(detailResult.value) : null;
        return normalizeMaterialRequest(r, { usersById, projectsById, materialsById, detail });
      });
    } else {
      requests = prev.requests;
    }
    const requestsById = buildMap((rawRequests || prev.requests.map(r => ({id: r.numericId, ...r}))), 'id');

    let requestLogs;
    if (rawRequests) {
      const requestLogsList = await Promise.allSettled(
        rawRequests.map((r) => api.get('/material-requests/' + r.id + '/logs'))
      );
      if (isStale()) return dataRef.current;
      requestLogs = requestLogsList.flatMap((result, index) => {
        if (result.status !== 'fulfilled') return [];
        const logs = dataOf(result.value) || [];
        return logs.map((log) => ({
          id: 'log-' + log.id,
          module: 'Requests',
          category: 'Requests',
          action: titleCase(log.action),
          actor: log.actor_name || (log.actor_id ? 'User #' + log.actor_id : 'System'),
          target: 'MR-' + (log.request_id || rawRequests[index]?.id),
          detail: log.comment || (titleCase(log.from_status) + ' -> ' + titleCase(log.to_status)),
          timestamp: log.created_at,
        }));
      });
    } else {
      requestLogs = prev.requestLogs;
    }

    const suppliers = rawSuppliers || prev.suppliers;
    const purchaseOrders = rawOrders
      ? rawOrders.map((po) => normalizePurchaseOrder(po, projectsById, requestsById))
      : prev.purchaseOrders;
    const attendance = rawAttendance
      ? rawAttendance.map((a) => normalizeAttendance(a, usersById))
      : prev.attendance;
    const canReadMovements = Boolean(companyId && can('reports:read'));
    const movements = operations && Array.isArray(operations.recent_stock_movements)
      ? operations.recent_stock_movements.map((movement) => normalizeMovement(movement, materialsById))
      : (operationsR.ok ? [] : prev.movements);
    const movementsAvailable =
      canReadMovements &&
      (operationsR.ok
        ? Boolean(operations && Array.isArray(operations.recent_stock_movements))
        : prev.movementsAvailable);
    const finance = (rawExpenses || rawInvoices)
      ? [
          ...(rawExpenses ? rawExpenses.map(normalizeExpense) : prev.finance.filter((f) => f.kind === 'expense')),
          ...(rawInvoices ? rawInvoices.map(normalizeInvoice) : prev.finance.filter((f) => f.kind === 'invoice')),
        ].sort((a, b) => String(b.date).localeCompare(String(a.date)))
      : prev.finance;

    const loaded = {
      projects,
      departments,
      users,
      staff: rawStaff || prev.staff,
      materials,
      movements,
      movementsAvailable,
      suppliers,
      purchaseOrders,
      requests,
      attendance,
      finance,
      requestLogs,
      summary: summaryR.ok ? summary : prev.summary,
      milestones: rawMilestones || prev.milestones,
    };

    if (isStale()) return dataRef.current;
    dataCompanyIdRef.current = getId(companyId);
    dataRef.current = loaded;
    setData(loaded);
    return loaded;
  }, []);

  const refresh = useCallback(async () => {
    if (!sessionRef.current.token || sessionRef.current.needsCompanySelection) return;
    setRefreshing(true);
    try {
      await loadWorkspace();
    } catch (err) {
      if (!err.response) {
        addToast(getApiErrorMessage(err, 'Failed to refresh data.'), 'error');
      }
    } finally {
      setRefreshing(false);
    }
  }, [addToast, loadWorkspace]);

  useEffect(() => {
    const storedToken = getAccessToken();
    if (!storedToken) return undefined;
    const gen = ++sessionGenRef.current;
    (async () => {
      try {
        const profile = await loadProfile();
        if (gen !== sessionGenRef.current) return;
        if (!profile.needsCompanySelection) {
          await loadWorkspace();
        }
      } catch (err) {
        if (gen !== sessionGenRef.current) return;
        if (!err.response) {
          setConnectionError(getApiErrorMessage(err, 'Unable to reach the API.'));
        } else {
          clearSession();
        }
      } finally {
        if (gen === sessionGenRef.current) setInitializing(false);
      }
    })();
    return () => { sessionGenRef.current += 1; };
  }, [clearSession, loadProfile, loadWorkspace]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
      addToast('Your session has expired. Please sign in again.', 'warning');
    };
    window.addEventListener('wcims:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('wcims:unauthorized', handleUnauthorized);
  }, [addToast, clearSession]);

  const login = useCallback(
    async ({ email, password, remember = true }) => {
      const res = await api.post('/auth/login', {
        email: String(email || '').trim().toLowerCase(),
        password,
      });
      const payload = responseData(res);
      if (!payload?.accessToken || !payload?.user) {
        throw new Error('Authentication server returned an invalid response.');
      }
      const user = {
        ...getUserWithAdminFlag(payload),
        role: String(payload.user.role || '').toLowerCase(),
      };
      const memberships = Array.isArray(payload.memberships) ? payload.memberships : [];
      const needsCompanySelection = memberships.length > 0;

      setAccessToken(payload.accessToken, remember);
      setRememberedItem(USER_KEY, JSON.stringify(user), remember);
      updateSession({
        token: payload.accessToken,
        user,
        memberships,
        permissions: Array.isArray(user.permissions) ? user.permissions : [],
        isSystemAdmin: user.isSystemAdmin === true,
        activeCompanyId: null,
        activeCompany: null,
        needsCompanySelection,
        remember,
      });
      dataCompanyIdRef.current = null;
      dataRef.current = EMPTY_DATA;
      setData(EMPTY_DATA);
      setActivityLog([]);
      setConnectionError('');
      addToast(`Signed in as ${user.fullName || user.email}.`);
      return { user, memberships, needsCompanySelection };
    },
    [addToast, updateSession]
  );

  const selectCompany = useCallback(
    async (companyId) => {
      const res = await api.post('/auth/select-company', {
        companyId: Number(companyId),
      });
      const payload = responseData(res);
      if (!payload?.accessToken) {
        throw new Error('Company selection returned an invalid response.');
      }
      const remember = sessionRef.current.remember;
      setAccessToken(payload.accessToken, remember);
      const activeCompany =
        payload.activeCompany ||
        sessionRef.current.memberships.find(
          (m) => getId(m.company_id) === getId(companyId)
        ) ||
        null;
      setRememberedItem(
        COMPANY_KEY,
        JSON.stringify(activeCompany),
        remember
      );
      const nextCompanyId = getId(payload.activeCompany?.company_id ?? companyId);
      if (getId(dataCompanyIdRef.current) !== nextCompanyId) {
        dataCompanyIdRef.current = null;
        dataRef.current = EMPTY_DATA;
        setData(EMPTY_DATA);
      }
      updateSession({
        token: payload.accessToken,
        activeCompany,
        activeCompanyId: nextCompanyId,
        needsCompanySelection: false,
      });
      const profile = await loadProfile();
      await loadWorkspace();
      addToast(`Workspace: ${activeCompany?.company_name || 'Company'} selected.`);
      return profile;
    },
    [addToast, loadProfile, loadWorkspace, updateSession]
  );

  const logout = useCallback(async () => {
    if (sessionRef.current.token) {
      try {
        await api.post('/auth/logout');
      } catch {
        clearAccessToken();
      }
    }
    clearSession();
    addToast('Signed out.', 'info');
  }, [addToast, clearSession]);

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      await api.patch('/auth/me/password', { currentPassword, newPassword });
      addToast('Password updated. Please sign in again.');
      clearSession();
    },
    [addToast, clearSession]
  );

  const mutate = useCallback(
    async (module, action, target, detail, request) => {
      const sessionGen = sessionGenRef.current;
      const actor = sessionRef.current.user?.fullName || sessionRef.current.user?.email || 'User';
      const result = await request();
      if (sessionGen === sessionGenRef.current) {
        recordActivity(module, action, target, detail, actor);
        await refresh();
      }
      return result;
    },
    [recordActivity, refresh]
  );

  const addProject = useCallback(
    (payload) =>
      mutate(
        'Projects',
        'Project Created',
        payload.project_code,
        `Created project "${payload.name}".`,
        () => api.post('/projects', payload)
      ),
    [mutate]
  );

  const updateProject = useCallback(
    (id, patch) =>
      mutate('Projects', 'Project Updated', id, `Updated project #${id}.`, () =>
        api.patch(`/projects/${id}`, patch)
      ),
    [mutate]
  );

  const deleteProject = useCallback(
    (id) =>
      mutate('Projects', 'Project Deleted', id, `Deleted project #${id}.`, () =>
        api.delete(`/projects/${id}`)
      ),
    [mutate]
  );

  const addEmployee = useCallback(
    (payload) =>
      mutate('Organization', 'User Created', payload.email, `Created user ${payload.fullName}.`, () =>
        api.post('/auth/users', payload)
      ),
    [mutate]
  );

  const updateEmployee = useCallback(
    (id, patch) => {
      if (patch.roleName !== undefined) {
        return mutate(
          'Organization',
          'User Role Updated',
          id,
          `Assigned role ${patch.roleName}.`,
          () => api.patch(`/auth/users/${id}/role`, { roleName: patch.roleName })
        );
      }
      if (patch.isActive !== undefined) {
        return mutate(
          'Organization',
          patch.isActive ? 'User Activated' : 'User Suspended',
          id,
          `Account active: ${patch.isActive}.`,
          () => api.patch(`/auth/users/${id}/status`, { isActive: patch.isActive })
        );
      }
      return Promise.resolve(null);
    },
    [mutate]
  );

  const deleteEmployee = useCallback(
    (id) =>
      mutate('Organization', 'User Suspended', id, `Deactivated user #${id}.`, () =>
        api.patch(`/auth/users/${id}/status`, { isActive: false })
      ),
    [mutate]
  );

  const addDepartment = useCallback(
    (payload) =>
      mutate('Organization', 'Department Created', payload.name, 'Created department.', () =>
        api.post('/departments', payload)
      ),
    [mutate]
  );

  const updateDepartment = useCallback(
    (id, payload) =>
      mutate('Organization', 'Department Updated', payload.name || id, 'Updated department.', () =>
        api.put(`/departments/${id}`, payload)
      ),
    [mutate]
  );

  const deleteDepartment = useCallback(
    (id) =>
      mutate('Organization', 'Department Deleted', id, `Deleted department #${id}.`, () =>
        api.delete(`/departments/${id}`)
      ),
    [mutate]
  );

  const addStaffMember = useCallback(
    (payload) =>
      mutate('Organization', 'Employee Created', payload.employee_code || payload.email, `Added employee ${payload.full_name}.`, () =>
        api.post('/employees', payload)
      ),
    [mutate]
  );

  const updateStaffMember = useCallback(
    (id, payload) =>
      mutate('Organization', 'Employee Updated', payload.employee_code || id, `Updated employee #${id}.`, () =>
        api.put(`/employees/${id}`, payload)
      ),
    [mutate]
  );

  const deleteStaffMember = useCallback(
    (id) =>
      mutate('Organization', 'Employee Deleted', id, `Deleted employee #${id}.`, () =>
        api.delete(`/employees/${id}`)
      ),
    [mutate]
  );

  const addMaterial = useCallback(
    (payload) =>
      mutate('Inventory', 'Material Added', payload.sku, `Added "${payload.name}".`, () =>
        api.post('/materials', payload)
      ),
    [mutate]
  );

  const recordMovement = useCallback(
    async ({ materialId, type, quantity, reference, fromProjectId, toProjectId, notes }) => {
      const qty = Number(quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error('Quantity must be greater than 0.');
      }
      if (type === 'Transfer' || type === 'transfer') {
        await mutate(
          'Inventory',
          'Stock Transfer',
          materialId,
          `Transferred ${qty} units.`,
          () =>
            api.post(`/materials/${materialId}/transfer`, {
              quantity: qty,
              from_project_id: fromProjectId || null,
              to_project_id: toProjectId || null,
              reference: reference || null,
              notes: notes || null,
            })
        );
        return;
      }
      const movementType = type === 'Stock Out' || type === 'out' ? 'out' : 'in';
      await mutate(
        'Inventory',
        type,
        materialId,
        `${type} ${qty} units.`,
        () =>
          api.post(`/materials/${materialId}/stock`, {
            movement_type: movementType,
            quantity: qty,
            reference: reference || null,
            notes: notes || null,
          })
      );
    },
    [mutate]
  );

  const addSupplier = useCallback(
    (payload) =>
      mutate('Procurement', 'Supplier Added', payload.name, 'Registered supplier.', () =>
        api.post('/suppliers', payload)
      ),
    [mutate]
  );

  const createPurchaseOrder = useCallback(
    (payload) =>
      mutate('Procurement', 'PO Created', payload.supplier_id, 'Created purchase order.', () =>
        api.post('/purchase-orders', payload)
      ),
    [mutate]
  );

  const createPOFromRequest = useCallback(
    (requestId, supplierId) => {
      const request = (dataRef.current.requests || []).find(
        (r) => r.id === requestId || String(r.numericId) === String(requestId)
      );
      if (!request || request.rawStatus !== 'approved') {
        throw new Error('Only approved material requests can be converted to a PO.');
      }
      // Backend derives quantities from the approved request (honors quantity_approved).
      return createPurchaseOrder({
        supplier_id: Number(supplierId),
        request_id: Number(request.numericId),
        order_date: new Date().toISOString().slice(0, 10),
        notes: `Generated from approved request ${request.id}.`,
      });
    },
    [createPurchaseOrder]
  );

  const updatePOStatus = useCallback(
    (id, status) => {
      const numericId = String(id).replace(/^PO-/, '');
      return mutate('Procurement', 'PO Updated', `PO-${numericId}`, `Status set to ${status}.`, () =>
        api.patch(`/purchase-orders/${numericId}/status`, { status })
      );
    },
    [mutate]
  );

  const submitRequest = useCallback(
    async ({ projectId, description, neededBy, items }) => {
      const cleanedItems = (items || [])
        .map((item) => ({
          material_id: Number(item.materialId),
          quantity_requested: Number(item.quantity),
          notes: item.notes?.trim() || null,
        }))
        .filter((item) => Number.isFinite(item.material_id) && item.material_id > 0 && item.quantity_requested > 0);
      if (cleanedItems.length === 0) {
        throw new Error('Add at least one catalog material with a quantity greater than 0.');
      }
      const payload = {
        project_id: Number(projectId),
        notes: description?.trim() || null,
        needed_by: neededBy || null,
        items: cleanedItems,
      };
      return mutate(
        'Requests',
        'Request Submitted',
        projectId,
        `Submitted request with ${cleanedItems.length} item(s).`,
        () => api.post('/material-requests', payload)
      );
    },
    [mutate]
  );

  const decideRequest = useCallback(
    (id, decision, comment, items) => {
      const numericId = String(id).replace(/^MR-/, '');
      const normalized = String(decision || '').toLowerCase();
      const endpoint = normalized === 'approved' ? 'approve' : 'reject';
      const payload = { review_comment: comment?.trim() || null };
      if (Array.isArray(items) && items.length > 0) payload.items = items;
      return mutate(
        'Requests',
        `Request ${titleCase(normalized)}`,
        `MR-${numericId}`,
        comment || `Request ${normalized}.`,
        () => api.post(`/material-requests/${numericId}/${endpoint}`, payload)
      );
    },
    [mutate]
  );

  const addAttendance = useCallback(
    (payload) =>
      mutate('Attendance', 'Attendance Recorded', payload.user_id, `Marked ${payload.status}.`, () =>
        api.post('/attendance', payload)
      ),
    [mutate]
  );

  const updateAttendance = useCallback(
    (id, payload) =>
      mutate('Attendance', 'Attendance Updated', id, `Updated attendance #${id}.`, () =>
        api.put(`/attendance/${id}`, payload)
      ),
    [mutate]
  );

  const deleteAttendance = useCallback(
    (id) =>
      mutate('Attendance', 'Attendance Deleted', id, `Deleted attendance #${id}.`, () =>
        api.delete(`/attendance/${id}`)
      ),
    [mutate]
  );

  const addTransaction = useCallback(
    (payload) => {
      if (payload.kind === 'invoice') {
        return mutate(
          'Finance',
          'Invoice Created',
          payload.invoice_number,
          `Invoice ${payload.invoice_number} (${payload.amount}).`,
          () => api.post('/finance/invoices', payload.body)
        );
      }
      return mutate(
        'Finance',
        'Expense Logged',
        payload.category,
        `Expense ${payload.amount}.`,
        () => api.post('/finance/expenses', payload.body)
      );
    },
    [mutate]
  );

  const toggleTransactionStatus = useCallback(
    (entry, status) => {
      const endpoint = entry.kind === 'invoice' ? 'invoices' : 'expenses';
      return mutate(
        'Finance',
        'Payment Updated',
        entry.id,
        `Status set to ${status}.`,
        () => api.put(`/finance/${endpoint}/${entry.numericId}`, { status })
      );
    },
    [mutate]
  );

  const metrics = useMemo(() => {
    const income = data.finance
      .filter((f) => f.type === 'Income' && f.rawStatus !== 'cancelled')
      .reduce((s, f) => s + f.amount, 0);
    const expenses = data.finance
      .filter((f) => f.type === 'Expense' && f.rawStatus !== 'rejected')
      .reduce((s, f) => s + f.amount, 0);
    return {
      activeProjects: data.projects.filter((p) => p.status === 'active').length,
      activeEmployees: data.users.filter((u) => u.status === 'active').length,
      pendingRequests: data.requests.filter((r) => r.rawStatus === 'pending').length,
      lowStock: data.materials.filter((m) => m.quantity <= m.reorderLevel).length,
      income,
      expenses,
      netBalance: income - expenses,
      inventoryValue: data.materials.reduce((s, m) => s + m.quantity * m.unitCost, 0),
    };
  }, [data]);

  const auditLogs = useMemo(
    () =>
      [...activityLog, ...data.requestLogs].sort((a, b) =>
        String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
      ),
    [activityLog, data.requestLogs]
  );

  const pendingRequestCount = metrics.pendingRequests;
  const lowStockCount = metrics.lowStock;
  const totalPendingValue = useMemo(
    () =>
      data.requests
        .filter((r) => r.rawStatus === 'pending')
        .reduce((sum, r) => sum + Number(r.estimatedCost || 0), 0),
    [data.requests]
  );

  const value = {
    ...data,
    auditLogs,
    metrics,
    token: session.token,
    currentUser: session.user || { fullName: 'User', email: '', role: '' },
    user: session.user,
    role: session.user?.role || '',
    activeCompany: session.activeCompany,
    activeCompanyId: session.activeCompanyId,
    memberships: session.memberships,
    permissions: session.permissions,
    isSystemAdmin: session.isSystemAdmin,
    isAuthenticated: Boolean(session.token),
    initializing,
    refreshing,
    connectionError,
    needsCompanySelection: session.needsCompanySelection,
    hasPermission,
    pendingRequestCount,
    lowStockCount,
    totalPendingValue,
    toasts,
    dismissToast,
    addToast,
    login,
    selectCompany,
    logout,
    refresh,
    changePassword,
    addProject,
    updateProject,
    deleteProject,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    addStaffMember,
    updateStaffMember,
    deleteStaffMember,
    addDepartment,
    updateDepartment,
    deleteDepartment,
    addMaterial,
    recordMovement,
    recordStockMovement: recordMovement,
    addSupplier,
    createPurchaseOrder,
    createPOFromRequest,
    updatePOStatus,
    submitRequest,
    decideRequest,
    addAttendance,
    updateAttendance,
    deleteAttendance,
    addTransaction,
    toggleTransactionStatus,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
