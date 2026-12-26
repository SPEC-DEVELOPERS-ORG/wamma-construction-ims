import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Plus } from 'lucide-react';
import Modal from '../../components/Modal';
import { MATERIAL_CATEGORIES, MATERIAL_UNITS } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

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

const EMPTY_MOVEMENT = {
  type: 'Stock In',
  quantity: '',
  from_project_id: '',
  to_project_id: '',
  reference: '',
  notes: '',
};

function StockPage() {
  const { materials, suppliers, projects, addMaterial, recordMovement, hasPermission, addToast } = useAdmin();
  const canManage = hasPermission('inventory:manage');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [addOpen, setAddOpen] = useState(false);
  const [movTarget, setMovTarget] = useState(null);
  const [movForm, setMovForm] = useState(EMPTY_MOVEMENT);
  const [movError, setMovError] = useState('');
  const [saving, setSaving] = useState(false);
  const [matForm, setMatForm] = useState(EMPTY_MATERIAL);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (category !== 'All' && m.category !== category) return false;
      if (!q) return true;
      return (m.name || '').toLowerCase().includes(q) || (m.sku || '').toLowerCase().includes(q);
    });
  }, [materials, search, category]);

  const handleAddMaterial = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addMaterial({
        sku: matForm.sku.trim(),
        name: matForm.name.trim(),
        category: matForm.category,
        unit: matForm.unit,
        quantity_in_stock: Number(matForm.quantity_in_stock) || 0,
        reorder_level: Number(matForm.reorder_level) || 0,
        unit_cost: Number(matForm.unit_cost) || 0,
        supplier_id: matForm.supplier_id ? Number(matForm.supplier_id) : null,
      });
      setAddOpen(false);
      setMatForm(EMPTY_MATERIAL);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to add material.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMovement = async (e) => {
    e.preventDefault();
    setMovError('');
    setSaving(true);
    try {
      await recordMovement({
        materialId: movTarget.id,
        type: movForm.type,
        quantity: Number(movForm.quantity),
        fromProjectId: movForm.from_project_id ? Number(movForm.from_project_id) : null,
        toProjectId: movForm.to_project_id ? Number(movForm.to_project_id) : null,
        reference: movForm.reference.trim() || null,
        notes: movForm.notes.trim() || null,
      });
      setMovTarget(null);
      setMovForm(EMPTY_MOVEMENT);
    } catch (err) {
      setMovError(getApiErrorMessage(err, 'Unable to record movement.'));
    } finally {
      setSaving(false);
    }
  };

  const openMovement = (material, type) => {
    setMovError('');
    setMovTarget(material);
    setMovForm({ ...EMPTY_MOVEMENT, type });
  };

  return (
    <div className="adm-page">
      <div className="adm-toolbar">
        <div className="adm-toolbar-left">
          <input
            className="adm-input"
            type="search"
            placeholder="Search SKU or material..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="adm-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All Categories</option>
            {MATERIAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {canManage && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setAddOpen(true)}>
            <Plus size={16} /> Add Material
          </button>
        )}
      </div>

      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Material</th>
                <th>Category</th>
                <th>Supplier</th>
                <th>On Hand</th>
                <th>Reorder Level</th>
                <th>Unit Cost (ETB)</th>
                <th>Status</th>
                {canManage && <th>Stock Action</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => {
                const isLow = m.quantity <= m.reorderLevel;
                return (
                  <tr key={m.id}>
                    <td><code>{m.sku}</code></td>
                    <td><strong>{m.name}</strong></td>
                    <td>{m.category}</td>
                    <td>{m.supplier}</td>
                    <td>{m.quantity} {m.unit}</td>
                    <td>{m.reorderLevel} {m.unit}</td>
                    <td>{Number(m.unitCost).toLocaleString()}</td>
                    <td>
                      <span className={`adm-badge ${m.quantity <= 0 ? 'adm-badge-red' : isLow ? 'adm-badge-amber' : 'adm-badge-green'}`}>
                        {m.quantity <= 0 ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                      </span>
                    </td>
                    {canManage && (
                      <td>
                        <div className="adm-row-btns">
                          <button
                            type="button"
                            className="adm-btn adm-btn-outline adm-btn-xs"
                            onClick={() => openMovement(m, 'Stock In')}
                          >
                            <ArrowDownLeft size={13} /> In
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-outline adm-btn-xs"
                            onClick={() => openMovement(m, 'Stock Out')}
                          >
                            <ArrowUpRight size={13} /> Out
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-outline adm-btn-xs"
                            onClick={() => openMovement(m, 'Transfer')}
                            title="Transfer between projects"
                          >
                            <ArrowLeftRight size={13} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add Material to Catalog">
        <form className="adm-form" onSubmit={handleAddMaterial}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>SKU *</label>
              <input value={matForm.sku} onChange={(e) => setMatForm({ ...matForm, sku: e.target.value })} placeholder="STL-ANG-40" required />
            </div>
            <div className="adm-field">
              <label>Category *</label>
              <select value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })}>
                {MATERIAL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
              <label>Material Name *</label>
              <input value={matForm.name} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} required />
            </div>
            <div className="adm-field">
              <label>Opening Qty</label>
              <input type="number" min="0" value={matForm.quantity_in_stock} onChange={(e) => setMatForm({ ...matForm, quantity_in_stock: e.target.value })} />
            </div>
            <div className="adm-field">
              <label>Reorder Level</label>
              <input type="number" min="0" value={matForm.reorder_level} onChange={(e) => setMatForm({ ...matForm, reorder_level: e.target.value })} />
            </div>
            <div className="adm-field">
              <label>Unit *</label>
              <select value={matForm.unit} onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })}>
                {MATERIAL_UNITS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </div>
            <div className="adm-field">
              <label>Unit Cost (ETB)</label>
              <input type="number" min="0" value={matForm.unit_cost} onChange={(e) => setMatForm({ ...matForm, unit_cost: e.target.value })} />
            </div>
            <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
              <label>Supplier</label>
              <select value={matForm.supplier_id} onChange={(e) => setMatForm({ ...matForm, supplier_id: e.target.value })}>
                <option value="">— None —</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setAddOpen(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Add Material'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(movTarget)}
        onClose={() => setMovTarget(null)}
        title="Record Stock Movement"
        subtitle={movTarget ? `${movTarget.name} (${movTarget.quantity} ${movTarget.unit} on hand)` : ''}
      >
        <form className="adm-form" onSubmit={handleMovement}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>Type</label>
              <select value={movForm.type} onChange={(e) => setMovForm({ ...movForm, type: e.target.value })}>
                <option value="Stock In">Stock In</option>
                <option value="Stock Out">Stock Out</option>
                <option value="Transfer">Transfer</option>
              </select>
            </div>
            <div className="adm-field">
              <label>Quantity *</label>
              <input type="number" min="0.01" step="any" value={movForm.quantity} onChange={(e) => setMovForm({ ...movForm, quantity: e.target.value })} required />
            </div>
            {movForm.type === 'Transfer' && (
              <>
                <div className="adm-field">
                  <label>From Project (optional)</label>
                  <select value={movForm.from_project_id} onChange={(e) => setMovForm({ ...movForm, from_project_id: e.target.value })}>
                    <option value="">Central Warehouse</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="adm-field">
                  <label>To Project (optional)</label>
                  <select value={movForm.to_project_id} onChange={(e) => setMovForm({ ...movForm, to_project_id: e.target.value })}>
                    <option value="">Central Warehouse</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              </>
            )}
            <div className="adm-field">
              <label>Reference</label>
              <input value={movForm.reference} onChange={(e) => setMovForm({ ...movForm, reference: e.target.value })} placeholder="PO / MR #" />
            </div>
            <div className="adm-field">
              <label>Notes</label>
              <input value={movForm.notes} onChange={(e) => setMovForm({ ...movForm, notes: e.target.value })} />
            </div>
          </div>
          {movError && <div className="adm-error-box">{movError}</div>}
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setMovTarget(null)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Movement'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default StockPage;
