import { useState } from 'react';
import { Plus, ShoppingCart, Trash2 } from 'lucide-react';
import Modal from '../../components/Modal';
import { PO_ALLOWED_TRANSITIONS, titleCase } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

const EMPTY_SUPPLIER = {
  name: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
};

const EMPTY_ITEM = { material_id: '', quantity: '1', unit_price: '0' };

function ProcurementPage() {
  const {
    suppliers,
    purchaseOrders,
    materials,
    requests,
    addSupplier,
    createPurchaseOrder,
    updatePOStatus,
    hasPermission,
    addToast,
  } = useAdmin();
  const canManage = hasPermission('inventory:manage');

  const [supModal, setSupModal] = useState(false);
  const [poModal, setPoModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [supForm, setSupForm] = useState(EMPTY_SUPPLIER);
  const [poForm, setPoForm] = useState({
    supplier_id: '',
    request_id: '',
    items: [EMPTY_ITEM],
    notes: '',
  });

  const approvedRequests = requests.filter((r) => r.rawStatus === 'approved');
  const totalValue = purchaseOrders.reduce((s, po) => s + Number(po.amount || 0), 0);

  const openPoModal = () => {
    setPoForm({
      supplier_id: suppliers[0] ? String(suppliers[0].id) : '',
      request_id: '',
      items: [EMPTY_ITEM],
      notes: '',
    });
    setPoModal(true);
  };

  const handleApprovedRequestChange = (id) => {
    const mr = approvedRequests.find((r) => r.id === id);
    if (!mr) {
      setPoForm((prev) => ({ ...prev, request_id: '' }));
      return;
    }
    const items = (mr.items || []).map((item) => ({
      material_id: String(item.material_id),
      quantity: String(item.quantity_approved ?? item.quantity_requested ?? 1),
      unit_price: String(
        materials.find((m) => String(m.id) === String(item.material_id))?.unitCost || 0
      ),
    }));
    setPoForm((prev) => ({
      ...prev,
      request_id: mr.numericId ? String(mr.numericId) : '',
      items: items.length ? items : [EMPTY_ITEM],
    }));
  };

  const updateItem = (index, patch) => {
    setPoForm((prev) => ({
      ...prev,
      items: prev.items.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    }));
  };

  const handleAddSup = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addSupplier({
        name: supForm.name.trim(),
        contact_person: supForm.contact_person.trim() || null,
        phone: supForm.phone.trim() || null,
        email: supForm.email.trim() || null,
        address: supForm.address.trim() || null,
      });
      setSupModal(false);
      setSupForm(EMPTY_SUPPLIER);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to add supplier.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createPurchaseOrder({
        supplier_id: Number(poForm.supplier_id),
        request_id: poForm.request_id ? Number(poForm.request_id) : null,
        order_date: new Date().toISOString().slice(0, 10),
        notes: poForm.notes.trim() || null,
        items: poForm.items.map((item) => ({
          material_id: Number(item.material_id),
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price) || 0,
        })),
      });
      setPoModal(false);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to create purchase order.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (po, nextStatus) => {
    try {
      await updatePOStatus(po.numericId, nextStatus);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update PO status.'), 'error');
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card">
          <div><span>Purchase Orders</span><strong>{purchaseOrders.length}</strong></div>
        </div>
        <div className="adm-kpi-card">
          <div><span>Total PO Value</span><strong className="adm-kpi-sm">ETB {totalValue.toLocaleString()}</strong></div>
        </div>
        <div className="adm-kpi-card">
          <div><span>Suppliers</span><strong>{suppliers.length}</strong></div>
        </div>
        <div className="adm-kpi-card">
          <div><span>Approved MRs</span><strong>{approvedRequests.length}</strong></div>
        </div>
      </div>

      <section className="adm-card">
        <div className="adm-panel-head">
          <div>
            <h3>Purchase Orders</h3>
            <p>Company-scoped supplier orders and delivery status</p>
          </div>
          {canManage && (
            <div className="adm-row-btns">
              <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={() => setSupModal(true)}>
                <Plus size={14} /> Add Supplier
              </button>
              <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openPoModal}>
                <ShoppingCart size={14} /> New PO
              </button>
            </div>
          )}
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>PO #</th>
                <th>Supplier</th>
                <th>Source MR</th>
                <th>Order Date</th>
                <th>Amount (ETB)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {purchaseOrders.length === 0 ? (
                <tr><td colSpan="6">No purchase orders recorded yet.</td></tr>
              ) : (
                purchaseOrders.map((po) => {
                  const allowed = [...(PO_ALLOWED_TRANSITIONS[po.rawStatus] || [])];
                  return (
                    <tr key={po.id}>
                      <td><code>{po.id}</code></td>
                      <td><strong>{po.supplier}</strong></td>
                      <td>{po.requestId ? <code>{po.requestId}</code> : 'Manual'}</td>
                      <td>{po.date || '—'}</td>
                      <td>{Number(po.amount).toLocaleString()}</td>
                      <td>
                        {canManage && allowed.length > 0 ? (
                          <select
                            className="adm-select adm-select-sm"
                            value={po.rawStatus}
                            onChange={(e) => handleStatus(po, e.target.value)}
                          >
                            <option value={po.rawStatus}>{titleCase(po.rawStatus)}</option>
                            {allowed.map((status) => (
                              <option key={status} value={status}>{titleCase(status)}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="adm-badge">{titleCase(po.rawStatus)}</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-card">
        <div className="adm-panel-head">
          <div>
            <h3>Registered Suppliers</h3>
            <p>Approved vendor directory for this company</p>
          </div>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Contact</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Address</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.length === 0 ? (
                <tr><td colSpan="5">No suppliers registered yet.</td></tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.contact || '—'}</td>
                    <td>{s.phone || '—'}</td>
                    <td>{s.email || '—'}</td>
                    <td>{s.location || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal isOpen={supModal} onClose={() => setSupModal(false)} title="Add New Supplier">
        <form className="adm-form" onSubmit={handleAddSup}>
          <div className="adm-form-grid">
            <div className="adm-field"><label>Name *</label><input value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} required /></div>
            <div className="adm-field"><label>Contact Person</label><input value={supForm.contact_person} onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })} /></div>
            <div className="adm-field"><label>Phone</label><input value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} /></div>
            <div className="adm-field"><label>Email</label><input type="email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} /></div>
            <div className="adm-field" style={{ gridColumn: '1 / -1' }}><label>Address</label><input value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} /></div>
          </div>
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setSupModal(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Supplier'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={poModal} onClose={() => setPoModal(false)} title="Create Purchase Order">
        <form className="adm-form" onSubmit={handleCreatePO}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>Supplier *</label>
              <select value={poForm.supplier_id} onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })} required>
                <option value="">— Select supplier —</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="adm-field">
              <label>Link Approved Request (Optional)</label>
              <select
                value={approvedRequests.find((r) => String(r.numericId) === String(poForm.request_id))?.id || ''}
                onChange={(e) => handleApprovedRequestChange(e.target.value)}
              >
                <option value="">Manual PO</option>
                {approvedRequests.map((r) => (
                  <option key={r.id} value={r.id}>{r.id} — {r.project}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="adm-field">
            <label>Line Items</label>
            <div style={{ display: 'grid', gap: 8 }}>
              {poForm.items.map((item, index) => (
                <div key={index} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: 8 }}>
                  <select
                    className="adm-select"
                    value={item.material_id}
                    onChange={(e) => {
                      const mat = materials.find((m) => String(m.id) === e.target.value);
                      updateItem(index, {
                        material_id: e.target.value,
                        unit_price: String(mat?.unitCost || item.unit_price),
                      });
                    }}
                    required
                  >
                    <option value="">— Material —</option>
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>{m.sku} · {m.name}</option>
                    ))}
                  </select>
                  <input
                    className="adm-input"
                    type="number"
                    min="0.01"
                    step="any"
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => updateItem(index, { quantity: e.target.value })}
                    required
                  />
                  <input
                    className="adm-input"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Unit price"
                    value={item.unit_price}
                    onChange={(e) => updateItem(index, { unit_price: e.target.value })}
                    required
                  />
                  <button
                    type="button"
                    className="adm-icon-btn adm-danger"
                    disabled={poForm.items.length === 1}
                    onClick={() =>
                      setPoForm((prev) => ({
                        ...prev,
                        items: prev.items.filter((_, idx) => idx !== index),
                      }))
                    }
                    title="Remove item"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="adm-btn adm-btn-outline adm-btn-xs"
                style={{ justifySelf: 'start' }}
                onClick={() => setPoForm((prev) => ({ ...prev, items: [...prev.items, EMPTY_ITEM] }))}
              >
                <Plus size={13} /> Add Line Item
              </button>
            </div>
          </div>

          <div className="adm-field">
            <label>Notes</label>
            <textarea rows="2" value={poForm.notes} onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })} />
          </div>

          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setPoModal(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Create PO'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default ProcurementPage;
