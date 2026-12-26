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

export function AppProvider({ children }) {
  const [session, setSession] = useState(EMPTY_SESSION);
  const sessionRef = useRef(EMPTY_SESSION);
  const [data, setData] = useState(EMPTY_DATA);
  const [initializing, setInitializing] = useState(() => Boolean(getAccessToken()));
  const [refreshing, setRefreshing] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [activityLog, setActivityLog] = useState([]);
  const [toasts, setToasts] = useState([]);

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

  const recordActivity = useCallback((module, action, target, detail) => {
    setActivityLog((prev) =>
      [
        {
          id: `event-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          module,
          action,
          actor: sessionRef.current.user?.fullName || sessionRef.current.user?.email || 'User',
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
    clearAccessToken();
    clearRememberedItem(USER_KEY);
    clearRememberedItem(COMPANY_KEY);
    updateSession(EMPTY_SESSION);
    setData(EMPTY_DATA);
    setActivityLog([]);
    setConnectionError('');
  }, [updateSession]);

  const loadProfile = useCallback(async () => {
    const res = await api.get('/auth/me');
    const profile = responseData(res);
    if (!profile?.user) {
      throw new Error('Unable to load authenticated profile.');
    }
    const user = {
      ...profile.user,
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
      isSystemAdmin: Boolean(profile.isSystemAdmin),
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

    const endpointRequests = {
      departments: api.get('/departments', { params: { limit: 100 } }),
      projects: api.get('/projects', { params: { limit: 100 } }),
      users: api.get('/auth/users', { params: { limit: 100 } }),
      staff: api.get('/employees', { params: { limit: 100 } }),
      attendance: api.get('/attendance', { params: { limit: 100 } }),
      milestones: api.get('/milestones', { params: { limit: 100 } }),
    };

    if (companyId) {
      const can = (permission) =>
        (current.permissions || []).includes('*') ||
        (current.permissions || []).includes(permission);

      Object.assign(endpointRequests, {
        materials: api.get('/materials', { params: { limit: 100 } }),
        suppliers: api.get('/suppliers', { params: { limit: 100 } }),
        purchaseOrders: api.get('/purchase-orders', { params: { limit: 100 } }),
        materialRequests: api.get('/material-requests', { params: { limit: 100 } }),
      });
      if (can('finance:read')) {
        Object.assign(endpointRequests, {
          expenses: api.get('/finance/expenses', { params: { limit: 100 } }),
          invoices: api.get('/finance/invoices', { params: { limit: 100 } }),
        });
      }
      if (can('reports:read')) {
        Object.assign(endpointRequests, {
          operations: api.get('/dashboard/operations'),
          summary: api.get('/dashboard/summary'),
        });
      }
    }

    const entries = Object.entries(endpointRequests);
    const settled = await Promise.allSettled(
      entries.map(([, request]) => request.then((res) => res.data))
    );
    const bodies = {};
    settled.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        bodies[entries[index][0]] = result.value;
      }
    });

    if (Object.keys(bodies).length === 0) {
      const firstError = settled.find((r) => r.status === 'rejected')?.reason;
      if (firstError && !firstError.response) {
        setConnectionError(getApiErrorMessage(firstError, 'Unable to reach the API.'));
      }
      return EMPTY_DATA;
    }
    setConnectionError('');

    const rawUsers = getList(bodies.users);
    const rawStaff = getList(bodies.staff);
    const rawDepartments = getList(bodies.departments).map(normalizeDepartment);
    const rawProjects = getList(bodies.projects);
    const rawMilestones = getList(bodies.milestones);
    const rawAttendance = getList(bodies.attendance);
    const rawMaterials = getList(bodies.materials).map(normalizeMaterial);
    const rawSuppliers = getList(bodies.suppliers).map(normalizeSupplier);
    const rawOrders = getList(bodies.purchaseOrders);
    const rawRequests = getList(bodies.materialRequests);
    const rawExpenses = getList(bodies.expenses);
    const rawInvoices = getList(bodies.invoices);
    const operations = dataOf({ data: bodies.operations }) || {};
    const summary = dataOf({ data: bodies.summary }) || null;

    const departmentsById = buildMap(rawDepartments, 'id');
    const employeesByEmail = new Map(
      rawStaff.map((emp) => [String(emp.email || '').toLowerCase(), emp])
    );
    const baseUsers = rawUsers.length
      ? rawUsers
      : rawStaff.map((emp) => ({
          id: emp.id,
          fullName: emp.full_name,
          email: emp.email,
          phone: emp.phone,
          role: emp.position || '',
          isActive: String(emp.status || '').toLowerCase() === 'active',
        }));
    const users = baseUsers.map((u) =>
      normalizeUser(u, employeesByEmail, departmentsById)
    );
    const usersById = buildMap(users, 'id');

    const progressSums = new Map();
    const progressCounts = new Map();
    rawMilestones.forEach((m) => {
      const key = getId(m.project_id);
      if (key === null) return;
      progressSums.set(key, (progressSums.get(key) || 0) + toNumber(m.progress_percent));
      progressCounts.set(key, (progressCounts.get(key) || 0) + 1);
    });
    const progressByProject = new Map();
    progressCounts.forEach((count, key) => {
      progressByProject.set(key, progressSums.get(key) / count);
    });

    const projects = rawProjects.map((p) => normalizeProject(p, progressByProject));
    const projectsById = buildMap(projects, 'id');
    const materialsById = buildMap(rawMaterials, 'id');

    const requestDetails = await Promise.allSettled(
      rawRequests.map((r) => api.get(`/material-requests/${r.id}`))
    );
    const requests = rawRequests.map((r, index) => {
      const detailResult = requestDetails[index];
      const detail = detailResult.status === 'fulfilled' ? dataOf(detailResult.value) : null;
      return normalizeMaterialRequest(r, {
        usersById,
        projectsById,
        materialsById,
        detail,
      });
    });
    const requestsById = buildMap(rawRequests, 'id');

    const requestLogsList = await Promise.allSettled(
      rawRequests.map((r) => api.get(`/material-requests/${r.id}/logs`))
    );
    const requestLogs = requestLogsList.flatMap((result, index) => {
      if (result.status !== 'fulfilled') return [];
      const logs = dataOf(result.value) || [];
      return logs.map((log) => ({
        id: `log-${log.id}`,
        module: 'Requests',
        action: titleCase(log.action),
        actor: log.actor_name || (log.actor_id ? `User #${log.actor_id}` : 'System'),
        target: `MR-${log.request_id || rawRequests[index]?.id}`,
        detail: log.comment || `${titleCase(log.from_status)} → ${titleCase(log.to_status)}`,
        timestamp: log.created_at,
      }));
    });

    const loaded = {
      projects,
      departments: rawDepartments,
      users,
      staff: rawStaff,
      materials: rawMaterials,
      movements: (operations.recent_stock_movements || []).map((movement) =>
        normalizeMovement(movement, materialsById)
      ),
      suppliers: rawSuppliers,
      purchaseOrders: rawOrders.map((po) =>
        normalizePurchaseOrder(po, projectsById, requestsById)
      ),
      requests,
      attendance: rawAttendance.map((a) => normalizeAttendance(a, usersById)),
      finance: [
        ...rawExpenses.map(normalizeExpense),
        ...rawInvoices.map(normalizeInvoice),
      ].sort((a, b) => String(b.date).localeCompare(String(a.date))),
      requestLogs,
      summary,
      milestones: rawMilestones,
    };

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
    let active = true;
    (async () => {
      try {
        const profile = await loadProfile();
        if (active && !profile.needsCompanySelection) {
          await loadWorkspace();
        }
      } catch (err) {
        if (!active) return;
        if (!err.response) {
          setConnectionError(getApiErrorMessage(err, 'Unable to reach the API.'));
        } else {
          clearSession();
        }
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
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
        ...payload.user,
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
        isSystemAdmin: Boolean(user.isSystemAdmin),
        activeCompanyId: null,
        activeCompany: null,
        needsCompanySelection,
        remember,
      });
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
      updateSession({
        token: payload.accessToken,
        activeCompany,
        activeCompanyId: getId(payload.activeCompany?.company_id ?? companyId),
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
      const result = await request();
      recordActivity(module, action, target, detail);
      await refresh();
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
      const request = data.requests.find((r) => r.id === requestId || String(r.numericId) === String(requestId));
      if (!request || request.rawStatus !== 'approved') {
        throw new Error('Only approved material requests can be converted to a PO.');
      }
      const items = (request.items || [])
        .map((item) => {
          const material = data.materials.find((m) => String(m.id) === String(item.material_id));
          return {
            material_id: Number(item.material_id),
            quantity: Number(item.quantity_requested),
            unit_price: material?.unitCost || 0,
          };
        })
        .filter((item) => item.material_id && item.quantity > 0);
      if (items.length === 0) {
        throw new Error('This request has no valid material line items.');
      }
      return createPurchaseOrder({
        supplier_id: Number(supplierId),
        request_id: Number(request.numericId),
        order_date: new Date().toISOString().slice(0, 10),
        notes: `Generated from approved request ${request.id}.`,
        items,
      });
    },
    [data.requests, data.materials, createPurchaseOrder]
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
    (id, decision, comment) => {
      const numericId = String(id).replace(/^MR-/, '');
      const normalized = String(decision || '').toLowerCase();
      const endpoint = normalized === 'approved' ? 'approve' : 'reject';
      return mutate(
        'Requests',
        `Request ${titleCase(normalized)}`,
        `MR-${numericId}`,
        comment || `Request ${normalized}.`,
        () =>
          api.post(`/material-requests/${numericId}/${endpoint}`, {
            review_comment: comment?.trim() || null,
          })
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
    addDepartment,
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
    addTransaction,
    toggleTransactionStatus,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
