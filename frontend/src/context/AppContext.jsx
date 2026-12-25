import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppContext } from './appContextObject';
import {
  ACTIVE_COMPANY,
  INITIAL_AUDIT_LOGS,
  INITIAL_MATERIALS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_SUPPLIERS,
  MOCK_PROJECTS,
  MOCK_USERS,
} from '../data/mockRequests';
import {
  createMaterialRequest,
  decideMaterialRequest,
  getInitialRequests,
  getRequestEstimatedValue,
} from '../services/requestService';

const STORAGE_KEY = 'wcims_demo_state_v1';
const AUTH_KEY = 'wcims_demo_auth_v1';

function appendAudit(prev, companyId, { action, category, actor, target, detail }) {
  return [
    {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      company_id: companyId,
      action,
      category,
      actor,
      target,
      detail,
      timestamp: new Date().toISOString(),
    },
    ...prev,
  ];
}

function createSeedState() {
  return {
    users: MOCK_USERS.map((u) => ({ ...u })),
    projects: MOCK_PROJECTS.map((p) => ({ ...p })),
    requests: getInitialRequests(),
    materials: INITIAL_MATERIALS.map((m) => ({ ...m })),
    stockMovements: INITIAL_STOCK_MOVEMENTS.map((sm) => ({ ...sm })),
    suppliers: INITIAL_SUPPLIERS.map((s) => ({ ...s })),
    purchaseOrders: INITIAL_PURCHASE_ORDERS.map((po) => ({
      ...po,
      items: po.items.map((i) => ({ ...i })),
    })),
    auditLogs: INITIAL_AUDIT_LOGS.map((l) => ({ ...l })),
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.requests) || !Array.isArray(parsed.users)) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

function loadAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function AppProvider({ children }) {
  const [state, setState] = useState(loadState);
  const [auth, setAuth] = useState(loadAuth);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [state]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const currentUser = useMemo(() => {
    if (!auth?.userId) return null;
    return state.users.find((u) => u.id === auth.userId) || null;
  }, [auth, state.users]);

  const activeCompanyId = currentUser?.company_id || ACTIVE_COMPANY.id;

  // Strict multi-tenant slices scoped to active user's company_id
  const companyProjects = useMemo(
    () => state.projects.filter((p) => p.company_id === activeCompanyId),
    [state.projects, activeCompanyId]
  );

  const companyRequests = useMemo(
    () => state.requests.filter((r) => r.company_id === activeCompanyId),
    [state.requests, activeCompanyId]
  );

  const companyMaterials = useMemo(
    () => state.materials.filter((m) => m.company_id === activeCompanyId),
    [state.materials, activeCompanyId]
  );

  const companyMovements = useMemo(
    () =>
      state.stockMovements
        .filter((m) => m.company_id === activeCompanyId)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
    [state.stockMovements, activeCompanyId]
  );

  const companySuppliers = useMemo(
    () => state.suppliers.filter((s) => s.company_id === activeCompanyId),
    [state.suppliers, activeCompanyId]
  );

  const companyPurchaseOrders = useMemo(
    () =>
      state.purchaseOrders
        .filter((po) => po.company_id === activeCompanyId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [state.purchaseOrders, activeCompanyId]
  );

  const companyAuditLogs = useMemo(
    () =>
      state.auditLogs
        .filter((l) => l.company_id === activeCompanyId)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
    [state.auditLogs, activeCompanyId]
  );

  const pendingRequestCount = useMemo(
    () => companyRequests.filter((r) => r.status === 'Pending').length,
    [companyRequests]
  );

  const lowStockCount = useMemo(
    () => companyMaterials.filter((m) => Number(m.quantity) <= Number(m.minThreshold)).length,
    [companyMaterials]
  );

  const pushAudit = useCallback(
    (prev, entry) => appendAudit(prev, activeCompanyId, entry),
    [activeCompanyId]
  );

  // --- Auth actions ---
  const login = useCallback(
    async ({ email, password, remember = true }) => {
      const normalizedEmail = email.trim().toLowerCase();
      // Short delay for realistic sign-in UX feedback
      await new Promise((resolve) => window.setTimeout(resolve, 420));

      const matched = state.users.find(
        (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
      );

      if (!matched) {
        throw new Error(
          'Invalid email or password. Use one of the demo credentials listed below.'
        );
      }

      const authData = {
        userId: matched.id,
        token: `demo-jwt-${matched.id}-${Date.now()}`,
        loggedInAt: new Date().toISOString(),
      };

      localStorage.removeItem(AUTH_KEY);
      sessionStorage.removeItem(AUTH_KEY);
      if (remember) {
        localStorage.setItem(AUTH_KEY, JSON.stringify(authData));
      } else {
        sessionStorage.setItem(AUTH_KEY, JSON.stringify(authData));
      }

      setAuth(authData);
      setState((prev) => ({
        ...prev,
        auditLogs: [
          {
            id: `log-${Date.now()}`,
            company_id: matched.company_id,
            action: 'User Signed In',
            category: 'Auth',
            actor: `${matched.name} (${matched.role})`,
            target: matched.email,
            detail: 'Authenticated in demo mode.',
            timestamp: new Date().toISOString(),
          },
          ...prev.auditLogs,
        ],
      }));
      addToast(`Welcome back, ${matched.name}!`);
      return matched;
    },
    [state.users, addToast]
  );

  const logout = useCallback(() => {
    if (currentUser) {
      setState((prev) => ({
        ...prev,
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'User Signed Out',
          category: 'Auth',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: currentUser.email,
          detail: 'Session ended.',
        }),
      }));
    }
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem(AUTH_KEY);
    setAuth(null);
    addToast('Signed out successfully.', 'info');
  }, [currentUser, addToast, pushAudit]);

  const switchUser = useCallback(
    (userId) => {
      const next = state.users.find((u) => u.id === userId);
      if (!next) return;
      const updatedAuth = { ...(auth || {}), userId: next.id };
      if (localStorage.getItem(AUTH_KEY)) {
        localStorage.setItem(AUTH_KEY, JSON.stringify(updatedAuth));
      } else {
        sessionStorage.setItem(AUTH_KEY, JSON.stringify(updatedAuth));
      }
      setAuth(updatedAuth);
      setState((prev) => ({
        ...prev,
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Role Switched',
          category: 'Auth',
          actor: `${next.name} (${next.role})`,
          target: next.email,
          detail: `Switched active preview session to ${next.role}.`,
        }),
      }));
      addToast(`Switched to ${next.name} (${next.role})`, 'info');
    },
    [auth, state.users, addToast, pushAudit]
  );

  // --- Material Request actions ---
  const submitRequest = useCallback(
    ({ projectId, description, priority, neededBy, items }) => {
      const created = createMaterialRequest({
        existingRequests: state.requests,
        availableProjects: state.projects,
        currentUser,
        projectId,
        description,
        priority,
        neededBy,
        items,
      });

      setState((prev) => ({
        ...prev,
        requests: [created, ...prev.requests],
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Request Submitted',
          category: 'Requests',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: created.id,
          detail: `Submitted ${created.priority} request for ${created.project_name} (${created.items.length} items).`,
        }),
      }));
      addToast(`Material request ${created.id} submitted as Pending.`);
      return created;
    },
    [state.requests, state.projects, currentUser, addToast, pushAudit]
  );

  const decideRequest = useCallback(
    (requestId, decision, comment) => {
      const updated = decideMaterialRequest({
        requests: state.requests,
        requestId,
        decision,
        comment,
        currentUser,
      });

      setState((prev) => ({
        ...prev,
        requests: updated,
        auditLogs: pushAudit(prev.auditLogs, {
          action: `Request ${decision}`,
          category: 'Requests',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: requestId,
          detail: comment?.trim()
            ? `${decision}: "${comment.trim()}"`
            : `${decision} without comment.`,
        }),
      }));
      addToast(
        `Request ${requestId} ${decision.toLowerCase()} and permanently locked.`,
        decision === 'Approved' ? 'success' : 'warning'
      );
    },
    [state.requests, currentUser, addToast, pushAudit]
  );

  const deletePendingRequest = useCallback(
    (requestId) => {
      const target = state.requests.find((r) => r.id === requestId);
      if (!target) throw new Error('Request not found.');
      if (target.status !== 'Pending') {
        throw new Error('Only Pending requests can be withdrawn.');
      }
      if (target.requester_id !== currentUser?.id && !currentUser?.canApprove) {
        throw new Error('You can only withdraw your own pending request.');
      }
      setState((prev) => ({
        ...prev,
        requests: prev.requests.filter((r) => r.id !== requestId),
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Request Withdrawn',
          category: 'Requests',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: requestId,
          detail: `Withdrew pending request for ${target.project_name}.`,
        }),
      }));
      addToast(`Pending request ${requestId} withdrawn.`, 'info');
    },
    [state.requests, currentUser, addToast, pushAudit]
  );

  // --- Project CRUD ---
  const addProject = useCallback(
    (payload) => {
      const nextNum = state.projects.filter((p) => p.company_id === activeCompanyId).length + 1;
      const newProject = {
        id: `proj-wamma-${Date.now()}`,
        company_id: activeCompanyId,
        code: `WC-PRJ-${String(nextNum).padStart(2, '0')}`,
        name: payload.name.trim(),
        location: payload.location.trim(),
        status: payload.status || 'Planned',
        manager: payload.manager?.trim() || currentUser.name,
        budget: Number(payload.budget) || 0,
        spent: Number(payload.spent) || 0,
        progress: Math.min(100, Math.max(0, Number(payload.progress) || 0)),
        startDate: payload.startDate || new Date().toISOString().slice(0, 10),
        endDate: payload.endDate || '',
        description: payload.description?.trim() || '',
      };
      setState((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Project Created',
          category: 'Projects',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: newProject.code,
          detail: `Created project "${newProject.name}" in ${newProject.location}.`,
        }),
      }));
      addToast(`Project "${newProject.name}" created.`);
      return newProject;
    },
    [state.projects, activeCompanyId, currentUser, addToast, pushAudit]
  );

  const updateProject = useCallback(
    (projectId, patch) => {
      setState((prev) => {
        const updatedProjects = prev.projects.map((p) =>
          p.id === projectId ? { ...p, ...patch } : p
        );
        const updatedName = patch.name?.trim();
        const updatedRequests = updatedName
          ? prev.requests.map((r) =>
              r.project_id === projectId ? { ...r, project_name: updatedName } : r
            )
          : prev.requests;
        const proj = updatedProjects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: updatedProjects,
          requests: updatedRequests,
          auditLogs: pushAudit(prev.auditLogs, {
            action: 'Project Updated',
            category: 'Projects',
            actor: `${currentUser.name} (${currentUser.role})`,
            target: proj?.code || projectId,
            detail: `Updated "${proj?.name || projectId}" (${proj?.status}, ${proj?.progress}%).`,
          }),
        };
      });
      addToast('Project updated successfully.');
    },
    [currentUser, addToast, pushAudit]
  );

  const deleteProject = useCallback(
    (projectId) => {
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return;
      const hasRequests = state.requests.some((r) => r.project_id === projectId);
      if (hasRequests) {
        addToast('Cannot delete project with linked material requests.', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== projectId),
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Project Deleted',
          category: 'Projects',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: target.code,
          detail: `Removed project "${target.name}".`,
        }),
      }));
      addToast(`Project "${target.name}" removed.`, 'info');
    },
    [state.projects, state.requests, currentUser, addToast, pushAudit]
  );

  // --- Inventory & Stock Movements ---
  const addMaterial = useCallback(
    (payload) => {
      const newMat = {
        id: `mat-${Date.now()}`,
        company_id: activeCompanyId,
        sku: payload.sku.trim().toUpperCase(),
        name: payload.name.trim(),
        category: payload.category,
        quantity: Number(payload.quantity) || 0,
        minThreshold: Number(payload.minThreshold) || 0,
        unit: payload.unit,
        unitCost: Number(payload.unitCost) || 0,
        warehouse: payload.warehouse.trim() || 'Central Store — Addis',
        lastUpdated: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        materials: [newMat, ...prev.materials],
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Material Added',
          category: 'Inventory',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: newMat.sku,
          detail: `Added "${newMat.name}" (${newMat.quantity} ${newMat.unit}).`,
        }),
      }));
      addToast(`Material "${newMat.name}" added to catalog.`);
      return newMat;
    },
    [activeCompanyId, currentUser, addToast, pushAudit]
  );

  const recordStockMovement = useCallback(
    ({ materialId, type, quantity, reference, warehouse, notes }) => {
      const qty = Number(quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error('Quantity must be greater than zero.');
      }
      const mat = state.materials.find((m) => m.id === materialId);
      if (!mat) throw new Error('Material not found.');

      const delta = type === 'Stock Out' ? -qty : type === 'Stock In' ? qty : 0;
      const nextQty = mat.quantity + delta;
      if (type === 'Stock Out' && nextQty < 0) {
        throw new Error(
          `Insufficient stock. Only ${mat.quantity} ${mat.unit} currently available.`
        );
      }

      const movement = {
        id: `mov-${Date.now()}`,
        company_id: activeCompanyId,
        material_id: mat.id,
        materialName: mat.name,
        type,
        quantity: qty,
        unit: mat.unit,
        warehouse: warehouse?.trim() || mat.warehouse,
        reference: reference?.trim() || `MOV-${Date.now().toString().slice(-4)}`,
        performedBy: currentUser.name,
        notes: notes?.trim() || '',
        timestamp: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === mat.id
            ? {
                ...m,
                quantity: type === 'Transfer' ? m.quantity : Number(nextQty.toFixed(2)),
                warehouse: type === 'Transfer' ? movement.warehouse : m.warehouse,
                lastUpdated: movement.timestamp,
              }
            : m
        ),
        stockMovements: [movement, ...prev.stockMovements],
        auditLogs: pushAudit(prev.auditLogs, {
          action: type,
          category: 'Inventory',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: mat.sku,
          detail: `${type}: ${qty} ${mat.unit} of ${mat.name} (${movement.warehouse}).`,
        }),
      }));
      addToast(`${type} recorded for ${mat.name}.`);
    },
    [state.materials, activeCompanyId, currentUser, addToast, pushAudit]
  );

  // --- Suppliers & Purchase Orders ---
  const addSupplier = useCallback(
    (payload) => {
      const sup = {
        id: `sup-${Date.now()}`,
        company_id: activeCompanyId,
        name: payload.name.trim(),
        category: payload.category,
        contactPerson: payload.contactPerson.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        location: payload.location.trim(),
        rating: Number(payload.rating) || 4.5,
      };
      setState((prev) => ({
        ...prev,
        suppliers: [sup, ...prev.suppliers],
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Supplier Added',
          category: 'Procurement',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: sup.name,
          detail: `Registered supplier under ${sup.category}.`,
        }),
      }));
      addToast(`Supplier "${sup.name}" added.`);
      return sup;
    },
    [activeCompanyId, currentUser, addToast, pushAudit]
  );

  const createPurchaseOrder = useCallback(
    ({ supplierId, projectId, requestId = null, expectedDate, items, notes }) => {
      const supplier = state.suppliers.find((s) => s.id === supplierId);
      const project = state.projects.find((p) => p.id === projectId);
      if (!supplier) throw new Error('Please select a supplier.');
      if (!project) throw new Error('Please select a project.');

      const cleanedItems = (items || [])
        .map((item, idx) => ({
          id: `poi-${Date.now()}-${idx}`,
          materialName: item.materialName.trim(),
          quantity: Number(item.quantity),
          unit: item.unit,
          unitCost: Number(item.unitCost) || 0,
        }))
        .filter((i) => i.materialName && i.quantity > 0);

      if (cleanedItems.length === 0) {
        throw new Error('Add at least one valid line item.');
      }

      const year = new Date().getFullYear();
      const nextNum =
        state.purchaseOrders.reduce((max, po) => {
          const match = po.id.match(/(\d+)$/);
          return Math.max(max, match ? Number(match[1]) : 0);
        }, 15) + 1;

      const totalAmount = cleanedItems.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);

      const po = {
        id: `PO-${year}-${String(nextNum).padStart(3, '0')}`,
        company_id: activeCompanyId,
        supplier_id: supplier.id,
        supplierName: supplier.name,
        project_id: project.id,
        projectName: project.name,
        request_id: requestId,
        status: 'Draft',
        expectedDate: expectedDate || '',
        totalAmount,
        items: cleanedItems,
        createdBy: currentUser.name,
        createdAt: new Date().toISOString(),
        notes: notes?.trim() || '',
      };

      setState((prev) => ({
        ...prev,
        purchaseOrders: [po, ...prev.purchaseOrders],
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'PO Created',
          category: 'Procurement',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: po.id,
          detail: `Created PO for ${supplier.name} (${po.items.length} items).`,
        }),
      }));
      addToast(`Purchase order ${po.id} created.`);
      return po;
    },
    [state.suppliers, state.projects, state.purchaseOrders, activeCompanyId, currentUser, addToast, pushAudit]
  );

  const createPOFromRequest = useCallback(
    (requestId, supplierId) => {
      const req = state.requests.find((r) => r.id === requestId);
      if (!req || req.status !== 'Approved') {
        throw new Error('Only approved material requests can be converted to a PO.');
      }
      return createPurchaseOrder({
        supplierId,
        projectId: req.project_id,
        requestId: req.id,
        expectedDate: req.needed_by || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        items: req.items.map((item) => ({
          materialName: item.materialName,
          quantity: item.quantity,
          unit: item.unit,
          unitCost: item.unitCost || 0,
        })),
        notes: `Generated from approved request ${req.id}.`,
      });
    },
    [state.requests, createPurchaseOrder]
  );

  const updatePOStatus = useCallback(
    (poId, status) => {
      setState((prev) => ({
        ...prev,
        purchaseOrders: prev.purchaseOrders.map((po) =>
          po.id === poId ? { ...po, status } : po
        ),
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'PO Status Updated',
          category: 'Procurement',
          actor: `${currentUser.name} (${currentUser.role})`,
          target: poId,
          detail: `Updated purchase order status to ${status}.`,
        }),
      }));
      addToast(`Purchase order ${poId} marked as ${status}.`);
    },
    [currentUser, addToast, pushAudit]
  );

  // --- Profile & Reset ---
  const updateProfile = useCallback(
    (patch) => {
      if (!currentUser) return;
      const trimmedName = patch.name?.trim();
      const initials = trimmedName
        ? trimmedName
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() || '')
            .join('')
        : currentUser.avatarInitials;

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? {
                ...u,
                name: trimmedName || u.name,
                phone: patch.phone?.trim() ?? u.phone,
                department: patch.department?.trim() ?? u.department,
                avatarInitials: initials,
              }
            : u
        ),
        auditLogs: pushAudit(prev.auditLogs, {
          action: 'Profile Updated',
          category: 'Settings',
          actor: `${trimmedName || currentUser.name} (${currentUser.role})`,
          target: currentUser.email,
          detail: 'Updated profile details.',
        }),
      }));
      addToast('Profile changes saved.');
    },
    [currentUser, addToast, pushAudit]
  );

  const resetDemoData = useCallback(() => {
    const seed = createSeedState();
    setState(seed);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    addToast('Demo data restored to default state.', 'info');
  }, [addToast]);

  const totalPendingValue = useMemo(
    () =>
      companyRequests
        .filter((r) => r.status === 'Pending')
        .reduce((sum, r) => sum + getRequestEstimatedValue(r), 0),
    [companyRequests]
  );

  const value = {
    company: ACTIVE_COMPANY,
    users: state.users,
    currentUser,
    isAuthenticated: Boolean(currentUser),
    projects: companyProjects,
    requests: companyRequests,
    materials: companyMaterials,
    stockMovements: companyMovements,
    suppliers: companySuppliers,
    purchaseOrders: companyPurchaseOrders,
    auditLogs: companyAuditLogs,
    pendingRequestCount,
    lowStockCount,
    totalPendingValue,
    toasts,
    dismissToast,
    addToast,
    login,
    logout,
    switchUser,
    submitRequest,
    decideRequest,
    deletePendingRequest,
    addProject,
    updateProject,
    deleteProject,
    addMaterial,
    recordStockMovement,
    addSupplier,
    createPurchaseOrder,
    createPOFromRequest,
    updatePOStatus,
    updateProfile,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
