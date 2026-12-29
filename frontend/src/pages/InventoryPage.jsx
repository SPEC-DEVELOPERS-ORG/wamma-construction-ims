import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  FileSearch,
  Plus,
} from 'lucide-react';
import Modal from '../components/Modal';
import { MATERIAL_CATEGORIES, MATERIAL_UNITS } from '../data/constants';
import { getApiErrorMessage } from '../services/api';
import { useApp } from '../hooks/useApp';
import {
  formatCurrency,
  formatTimestamp,
  getStockStatus,
} from '../services/requestService';

const EMPTY_MATERIAL = {
  sku: '',
  name: '',
  category: MATERIAL_CATEGORIES[0],
  quantity_in_stock: '0',
  reorder_level: '20',
  unit: MATERIAL_UNITS[0],
  unit_cost: '',
  supplier_id: '',
};

export default function InventoryPage() {
  const {
    materials,
    movements = [],
    movementsAvailable = false,
    projects,
    suppliers,
    addMaterial,
    recordStockMovement,
    addToast,
    hasPermission,
  } = useApp();
  const canManageInventory = hasPermission('inventory:manage') || hasPermission('inventory:write');
  const canReadMovements = hasPermission('reports:read');

  const [activeTab, setActiveTab] = useState('catalog');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [materialForm, setMaterialForm] = useState(EMPTY_MATERIAL);

  const [movementModal, setMovementModal] = useState(null);
  const [movForm, setMovForm] = useState({
    type: 'Stock In',
    quantity: '',
    reference: '',
    from_project_id: '',
    to_project_id: '',
    notes: '',
  });
  const [movError, setMovError] = useState('');
  const [addError, setAddError] = useState('');
  const [saving, setSaving] = useState(false);

  const categoryOptions = useMemo(
    () => Array.from(new Set([...MATERIAL_CATEGORIES, ...materials.map((m) => m.category).filter(Boolean)])),
    [materials]
  );

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      const status = getStockStatus(m);
      if (categoryFilter && m.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.sku || '').toLowerCase().includes(q) ||
        String(m.supplier || '').toLowerCase().includes(q)
      );
    });
  }, [materials, search, categoryFilter, statusFilter]);

  const counts = useMemo(() => {
    const inStock = materials.filter((m) => getStockStatus(m) === 'In Stock').length;
    const lowStock = materials.filter((m) => getStockStatus(m) === 'Low Stock').length;
    const outStock = materials.filter((m) => getStockStatus(m) === 'Out of Stock').length;
    const totalValue = materials.reduce(
      (sum, m) => sum + (Number(m.quantity) || 0) * (Number(m.unitCost) || 0),
      0
    );
    return { inStock, lowStock, outStock, totalValue };
  }, [materials]);

  const openMovement = (material, defaultType = 'Stock In') => {
    setMovError('');
    setMovementModal(material);
    setMovForm({
      type: defaultType,
      quantity: '',
      reference: '',
      from_project_id: '',
      to_project_id: '',
      notes: '',
    });
  };

  const handleAddMaterial = async (e) => {
    e.preventDefault();
    setAddError('');
    setSaving(true);
    try {
      await addMaterial({
        sku: materialForm.sku.trim(),
        name: materialForm.name.trim(),
        category: materialForm.category,
        unit: materialForm.unit,
        quantity_in_stock: Number(materialForm.quantity_in_stock) || 0,
        reorder_level: Number(materialForm.reorder_level) || 0,
        unit_cost: Number(materialForm.unit_cost) || 0,
        supplier_id: materialForm.supplier_id ? Number(materialForm.supplier_id) : null,
      });
      setMaterialForm(EMPTY_MATERIAL);
      setAddModalOpen(false);
      addToast('Material added to catalog.');
    } catch (err) {
      setAddError(getApiErrorMessage(err, 'Unable to add material.'));
    } finally {
      setSaving(false);
    }
  };

  const handleMovementSubmit = async (e) => {
    e.preventDefault();
    setMovError('');
    setSaving(true);
    try {
      await recordStockMovement({
        materialId: movementModal.id,
        type: movForm.type,
        quantity: Number(movForm.quantity),
        reference: movForm.reference.trim() || null,
        notes: movForm.notes.trim() || null,
        fromProjectId: movForm.from_project_id ? Number(movForm.from_project_id) : null,
        toProjectId: movForm.to_project_id ? Number(movForm.to_project_id) : null,
      });
      setMovementModal(null);
    } catch (err) {
      setMovError(getApiErrorMessage(err, 'Could not record stock movement.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="wcims-stack-lg">
      {/* KPIs */}
      <div className="wcims-summary-grid">
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Total Stock Value</span>
          <strong className="wcims-stat-value wcims-stat-value-sm">
            {formatCurrency(counts.totalValue)}
          </strong>
        </div>
        <div className="wcims-stat-card wcims-stat-approved">
          <span className="wcims-stat-label">Healthy Stock SKUs</span>
          <strong className="wcims-stat-value">{counts.inStock}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-pending">
          <span className="wcims-stat-label">Low Stock Alerts</span>
          <strong className="wcims-stat-value">{counts.lowStock}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-rejected">
          <span className="wcims-stat-label">Out of Stock</span>
          <strong className="wcims-stat-value">{counts.outStock}</strong>
        </div>
      </div>

      {/* Main Card */}
      <section className="wcims-card wcims-stack-md">
        <div className="wcims-queue-toolbar">
          <div className="wcims-filter-tabs" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <button
              type="button"
              className={`wcims-filter-tab ${activeTab === 'catalog' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('catalog')}
            >
              Materials Catalog <span className="wcims-tab-count">{materials.length}</span>
            </button>
            <button
              type="button"
              className={`wcims-filter-tab ${activeTab === 'movements' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('movements')}
            >
              Stock Movements{' '}
              <span className="wcims-tab-count">
                {movementsAvailable ? movements.length : '—'}
              </span>
            </button>
          </div>

          <button
            type="button"
            className="wcims-btn wcims-btn-primary"
            onClick={() => setAddModalOpen(true)}
            disabled={!canManageInventory}
            title={canManageInventory ? 'Add material' : 'No permission to manage inventory'}
          >
            <Plus size={16} />
            <span>Add Material</span>
          </button>
        </div>

        {activeTab === 'catalog' ? (
          <>
            <div className="wcims-toolbar-left">
              <div className="wcims-search-box">
                <FileSearch size={15} className="wcims-search-icon" />
                <input
                  type="search"
                  className="wcims-input wcims-search-input"
                  placeholder="Search SKU, material, warehouse..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <select
                className="wcims-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
              >
                <option value="">All Categories</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                className="wcims-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by stock status"
              >
                <option value="All">All Statuses</option>
                <option value="In Stock">In Stock</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>

            <div className="wcims-table-scroll">
              <table className="wcims-data-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Material</th>
                    <th>Category</th>
                    <th>Supplier</th>
                    <th className="wcims-col-num">On Hand</th>
                    <th className="wcims-col-num">Unit Cost</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="wcims-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                        No materials match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredMaterials.map((mat) => {
                      const status = getStockStatus(mat);
                      return (
                        <tr key={mat.id}>
                          <td>
                            <code className="wcims-code-id">{mat.sku}</code>
                          </td>
                          <td>
                            <strong>{mat.name}</strong>
                          </td>
                          <td>{mat.category}</td>
                          <td>{mat.supplier || '—'}</td>
                          <td className="wcims-col-num">
                            {mat.quantity} {mat.unit}{' '}
                            <small className="wcims-muted">(min {mat.reorderLevel})</small>
                          </td>
                          <td className="wcims-col-num">{formatCurrency(mat.unitCost)}</td>
                          <td>
                            <span
                              className={`wcims-badge ${
                                status === 'In Stock'
                                  ? 'wcims-badge-approved'
                                  : status === 'Low Stock'
                                    ? 'wcims-badge-pending'
                                    : 'wcims-badge-rejected'
                              }`}
                            >
                              {status}
                            </span>
                          </td>
                          <td>
                            <div className="wcims-row-actions">
                              <button
                                type="button"
                                className="wcims-btn wcims-btn-ghost wcims-btn-xs"
                                onClick={() => openMovement(mat, 'Stock In')}
                                disabled={!canManageInventory}
                                title={canManageInventory ? 'Record Stock In' : 'No permission'}
                              >
                                <ArrowDownLeft size={13} /> In
                              </button>
                              <button
                                type="button"
                                className="wcims-btn wcims-btn-outline wcims-btn-xs"
                                onClick={() => openMovement(mat, 'Stock Out')}
                                disabled={!canManageInventory}
                                title={canManageInventory ? 'Record Stock Out' : 'No permission'}
                              >
                                <ArrowUpRight size={13} /> Out
                              </button>
                              <button
                                type="button"
                                className="wcims-btn wcims-btn-outline wcims-btn-xs"
                                onClick={() => openMovement(mat, 'Transfer')}
                                disabled={!canManageInventory}
                                title={canManageInventory ? 'Transfer warehouse' : 'No permission'}
                              >
                                <ArrowLeftRight size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="wcims-table-scroll">
            <table className="wcims-data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Material</th>
                  <th className="wcims-col-num">Quantity</th>
                  <th>Project / Warehouse</th>
                  <th>Reference</th>
                  <th>Performed By</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {!movementsAvailable ? (
                  <tr>
                    <td colSpan={8} className="wcims-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                      {canReadMovements
                        ? 'Stock movements could not be loaded. Refresh to try again.'
                        : 'Stock movement history is unavailable for your role.'}
                    </td>
                  </tr>
                ) : movements.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="wcims-muted" style={{ textAlign: 'center', padding: '1.5rem' }}>
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  movements.map((mov) => (
                    <tr key={mov.id}>
                      <td>{formatTimestamp(mov.timestamp)}</td>
                      <td>
                        <span
                          className={`wcims-badge ${
                            mov.type === 'Stock In'
                              ? 'wcims-badge-approved'
                              : mov.type === 'Stock Out'
                                ? 'wcims-badge-pending'
                                : 'wcims-badge-neutral'
                          }`}
                        >
                          {mov.type}
                        </span>
                      </td>
                      <td>
                        <strong>{mov.materialName}</strong>
                      </td>
                      <td className="wcims-col-num">
                        {mov.type === 'Stock Out' ? '-' : mov.type === 'Stock In' ? '+' : ''}
                        {mov.quantity} {mov.unit}
                      </td>
                      <td>{mov.warehouse}</td>
                      <td>
                        <code className="wcims-code-id">{mov.reference}</code>
                      </td>
                      <td>{mov.performedBy}</td>
                      <td>{mov.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add Material Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Material"
        subtitle="Added materials appear automatically in request form autocomplete."
      >
        <form className="wcims-form" onSubmit={handleAddMaterial}>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="mat-sku">
                SKU Code <span className="wcims-required">*</span>
              </label>
              <input
                id="mat-sku"
                className="wcims-input"
                placeholder="e.g., PNT-EXT-20"
                value={materialForm.sku}
                onChange={(e) => setMaterialForm({ ...materialForm, sku: e.target.value })}
                required
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="mat-cat">Category</label>
              <select
                id="mat-cat"
                className="wcims-input"
                value={materialForm.category}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, category: e.target.value })
                }
              >
                {MATERIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="wcims-field">
            <label htmlFor="mat-name">
              Material Name <span className="wcims-required">*</span>
            </label>
            <input
              id="mat-name"
              className="wcims-input"
              placeholder="e.g., Weatherproof Exterior Paint (20L)"
              value={materialForm.name}
              onChange={(e) => setMaterialForm({ ...materialForm, name: e.target.value })}
              required
            />
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="mat-qty">Opening Quantity</label>
              <input
                id="mat-qty"
                type="number"
                min="0"
                step="any"
                className="wcims-input"
                value={materialForm.quantity_in_stock}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, quantity_in_stock: e.target.value })
                }
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="mat-min">Reorder Threshold</label>
              <input
                id="mat-min"
                type="number"
                min="0"
                step="any"
                className="wcims-input"
                value={materialForm.reorder_level}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, reorder_level: e.target.value })
                }
              />
            </div>
          </div>

          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="mat-unit">Unit</label>
              <select
                id="mat-unit"
                className="wcims-input"
                value={materialForm.unit}
                onChange={(e) => setMaterialForm({ ...materialForm, unit: e.target.value })}
              >
                {MATERIAL_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="wcims-field">
              <label htmlFor="mat-cost">Unit Cost (ETB)</label>
              <input
                id="mat-cost"
                type="number"
                min="0"
                step="any"
                className="wcims-input"
                value={materialForm.unit_cost}
                onChange={(e) =>
                  setMaterialForm({ ...materialForm, unit_cost: e.target.value })
                }
              />
            </div>
          </div>

          <div className="wcims-field">
            <label htmlFor="mat-supplier">Supplier</label>
            <select
              id="mat-supplier"
              className="wcims-input"
              value={materialForm.supplier_id}
              onChange={(e) =>
                setMaterialForm({ ...materialForm, supplier_id: e.target.value })
              }
            >
              <option value="">Unassigned</option>
              {suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name}
                </option>
              ))}
            </select>
          </div>

          {addError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <AlertCircle size={16} />
              <span>{addError}</span>
            </div>
          )}

          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setAddModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              Add Material
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        isOpen={Boolean(movementModal)}
        onClose={() => setMovementModal(null)}
        title={`Record Stock Movement`}
        subtitle={
          movementModal
            ? `${movementModal.name} (${movementModal.quantity} ${movementModal.unit} currently on hand)`
            : ''
        }
      >
        <form className="wcims-form" onSubmit={handleMovementSubmit}>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="mov-type">Movement Type</label>
              <select
                id="mov-type"
                className="wcims-input"
                value={movForm.type}
                onChange={(e) => setMovForm({ ...movForm, type: e.target.value })}
              >
                <option value="Stock In">Stock In</option>
                <option value="Stock Out">Stock Out</option>
                <option value="Transfer">Transfer</option>
              </select>
            </div>
            <div className="wcims-field">
              <label htmlFor="mov-qty">
                Quantity ({movementModal?.unit}) <span className="wcims-required">*</span>
              </label>
              <input
                id="mov-qty"
                type="number"
                min="0.01"
                step="any"
                className="wcims-input"
                value={movForm.quantity}
                onChange={(e) => setMovForm({ ...movForm, quantity: e.target.value })}
                required
              />
            </div>
          </div>

          {movForm.type === 'Transfer' && (
            <div className="wcims-field-row">
              <div className="wcims-field">
                <label htmlFor="mov-from">From Project</label>
                <select
                  id="mov-from"
                  className="wcims-input"
                  value={movForm.from_project_id}
                  onChange={(e) => setMovForm({ ...movForm, from_project_id: e.target.value })}
                >
                  <option value="">Select source project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="wcims-field">
                <label htmlFor="mov-to">To Project</label>
                <select
                  id="mov-to"
                  className="wcims-input"
                  value={movForm.to_project_id}
                  onChange={(e) => setMovForm({ ...movForm, to_project_id: e.target.value })}
                >
                  <option value="">Select destination project</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="wcims-field">
            <label htmlFor="mov-ref">Reference (PO / MR / Slip)</label>
            <input
              id="mov-ref"
              className="wcims-input"
              placeholder="e.g., MR-2026-003"
              value={movForm.reference}
              onChange={(e) => setMovForm({ ...movForm, reference: e.target.value })}
            />
          </div>

          <div className="wcims-field">
            <label htmlFor="mov-notes">Notes</label>
            <textarea
              id="mov-notes"
              className="wcims-input wcims-textarea"
              rows={2}
              value={movForm.notes}
              onChange={(e) => setMovForm({ ...movForm, notes: e.target.value })}
              placeholder="Reason or delivery verification notes..."
            />
          </div>

          {movError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <AlertCircle size={16} />
              <span>{movError}</span>
            </div>
          )}

          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setMovementModal(null)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              Save Movement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
