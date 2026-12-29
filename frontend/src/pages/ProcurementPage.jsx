import { useState } from 'react';
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShoppingCart,
} from 'lucide-react';
import Modal from '../components/Modal';
import { PO_ALLOWED_TRANSITIONS, titleCase } from '../data/constants';
import { getApiErrorMessage } from '../services/api';
import { useApp } from '../hooks/useApp';
import {
  formatCurrency,
  formatDate,
  getRequestEstimatedValue,
} from '../services/requestService';

const EMPTY_SUPPLIER = {
  name: '',
  contact_person: '',
  email: '',
  phone: '',
  address: '',
};

export default function ProcurementPage() {
  const {
    suppliers,
    purchaseOrders,
    requests,
    addSupplier,
    createPOFromRequest,
    updatePOStatus,
    addToast,
    hasPermission,
    isSystemAdmin,
  } = useApp();
  const canManageProcurement =
    isSystemAdmin === true || hasPermission('inventory:manage');

  const [tab, setTab] = useState('orders');
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [supForm, setSupForm] = useState(EMPTY_SUPPLIER);
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [supError, setSupError] = useState('');
  const [poError, setPoError] = useState('');
  const [saving, setSaving] = useState(false);

  const approvedRequests = requests.filter((r) => r.rawStatus === 'approved');
  const totalSpend = purchaseOrders
    .filter((po) => po.rawStatus !== 'cancelled')
    .reduce((sum, po) => sum + (Number(po.amount) || 0), 0);

  const handleAddSupplier = async (e) => {
    e.preventDefault();
    setSupError('');
    setSaving(true);
    try {
      await addSupplier({
        name: supForm.name.trim(),
        contact_person: supForm.contact_person.trim() || null,
        email: supForm.email.trim() || null,
        phone: supForm.phone.trim() || null,
        address: supForm.address.trim() || null,
      });
      setSupForm(EMPTY_SUPPLIER);
      setSupplierModalOpen(false);
      addToast('Supplier registered.');
    } catch (err) {
      setSupError(getApiErrorMessage(err, 'Unable to register supplier.'));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPoModal = () => {
    setPoError('');
    setSelectedRequestId(approvedRequests[0]?.id || '');
    setSelectedSupplierId(suppliers[0]?.id ? String(suppliers[0].id) : '');
    setPoModalOpen(true);
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    setPoError('');
    setSaving(true);
    try {
      await createPOFromRequest(selectedRequestId, selectedSupplierId);
      setPoModalOpen(false);
    } catch (err) {
      setPoError(getApiErrorMessage(err, 'Could not create purchase order.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (po, status) => {
    try {
      await updatePOStatus(po.id, status);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update PO status.'), 'error');
    }
  };

  return (
    <div className="wcims-stack-lg">
      <div className="wcims-summary-grid">
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Purchase Orders</span>
          <strong className="wcims-stat-value">{purchaseOrders.length}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-approved">
          <span className="wcims-stat-label">Total Committed Spend</span>
          <strong className="wcims-stat-value wcims-stat-value-sm">
            {formatCurrency(totalSpend)}
          </strong>
        </div>
        <div className="wcims-stat-card wcims-stat-pending">
          <span className="wcims-stat-label">Approved Requests Ready</span>
          <strong className="wcims-stat-value">{approvedRequests.length}</strong>
        </div>
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Active Suppliers</span>
          <strong className="wcims-stat-value">{suppliers.length}</strong>
        </div>
      </div>

      <section className="wcims-card wcims-stack-md">
        <div className="wcims-queue-toolbar">
          <div className="wcims-filter-tabs" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <button
              type="button"
              className={`wcims-filter-tab ${tab === 'orders' ? 'is-active' : ''}`}
              onClick={() => setTab('orders')}
            >
              Purchase Orders <span className="wcims-tab-count">{purchaseOrders.length}</span>
            </button>
            <button
              type="button"
              className={`wcims-filter-tab ${tab === 'suppliers' ? 'is-active' : ''}`}
              onClick={() => setTab('suppliers')}
            >
              Suppliers <span className="wcims-tab-count">{suppliers.length}</span>
            </button>
          </div>

          <div className="wcims-row-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => {
                setSupError('');
                setSupplierModalOpen(true);
              }}
              disabled={!canManageProcurement}
            >
              <Plus size={15} />
              <span>Add Supplier</span>
            </button>
            <button
              type="button"
              className="wcims-btn wcims-btn-primary"
              onClick={handleOpenPoModal}
              disabled={!canManageProcurement || approvedRequests.length === 0 || suppliers.length === 0}
            >
              <ShoppingCart size={15} />
              <span>Convert Approved Request</span>
            </button>
          </div>
        </div>

        {tab === 'orders' ? (
          <div className="wcims-table-scroll">
            <table className="wcims-data-table">
              <thead>
                <tr>
                  <th>PO #</th>
                  <th>Supplier</th>
                  <th>Project</th>
                  <th>Source MR</th>
                  <th>Order Date</th>
                  <th className="wcims-col-num">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {purchaseOrders.map((po) => {
                  const allowed = PO_ALLOWED_TRANSITIONS[po.rawStatus] || [];
                  return (
                    <tr key={po.id}>
                      <td>
                        <code className="wcims-code-id">{po.id}</code>
                      </td>
                      <td>
                        <strong>{po.supplier || '—'}</strong>
                      </td>
                      <td>{po.project}</td>
                      <td>
                        {po.requestId ? (
                          <code className="wcims-code-id">{po.requestId}</code>
                        ) : (
                          'Manual'
                        )}
                      </td>
                      <td>{formatDate(po.date)}</td>
                      <td className="wcims-col-num">{formatCurrency(po.amount)}</td>
                      <td>
                        {allowed.length > 0 && canManageProcurement ? (
                          <select
                            className="wcims-select wcims-select-sm"
                            value={po.rawStatus}
                            onChange={(e) => handleStatusChange(po, e.target.value)}
                            aria-label={`Status for ${po.id}`}
                          >
                            <option value={po.rawStatus}>{titleCase(po.rawStatus)}</option>
                            {allowed.map((st) => (
                              <option key={st} value={st}>
                                {titleCase(st)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="wcims-badge wcims-badge-approved">
                            {titleCase(po.rawStatus)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="wcims-projects-grid">
            {suppliers.map((sup) => (
              <article key={sup.id} className="wcims-supplier-card">
                <div className="wcims-supplier-head">
                  <div className="wcims-supplier-icon">
                    <Building2 size={18} />
                  </div>
                  <div>
                    <strong>{sup.name}</strong>
                    <span>Supplier #{sup.id}</span>
                  </div>
                </div>
                <div className="wcims-supplier-meta">
                  {sup.location && (
                    <span>
                      <MapPin size={13} /> {sup.location}
                    </span>
                  )}
                  {sup.email && (
                    <span>
                      <Mail size={13} /> {sup.email}
                    </span>
                  )}
                  {sup.phone && (
                    <span>
                      <Phone size={13} /> {sup.phone}
                    </span>
                  )}
                </div>
                <small className="wcims-muted">Contact: {sup.contact || '—'}</small>
              </article>
            ))}
          </div>
        )}
      </section>

      <Modal
        isOpen={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Register New Supplier"
        subtitle="Suppliers are available for company-scoped purchase orders."
      >
        <form className="wcims-form" onSubmit={handleAddSupplier}>
          <div className="wcims-field">
            <label htmlFor="sup-name">
              Company Name <span className="wcims-required">*</span>
            </label>
            <input
              id="sup-name"
              className="wcims-input"
              value={supForm.name}
              onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
              required
            />
          </div>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="sup-person">Contact Person</label>
              <input
                id="sup-person"
                className="wcims-input"
                value={supForm.contact_person}
                onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })}
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="sup-phone">Phone</label>
              <input
                id="sup-phone"
                className="wcims-input"
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              />
            </div>
          </div>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="sup-email">Email</label>
              <input
                id="sup-email"
                type="email"
                className="wcims-input"
                value={supForm.email}
                onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
              />
            </div>
            <div className="wcims-field">
              <label htmlFor="sup-loc">Address / Location</label>
              <input
                id="sup-loc"
                className="wcims-input"
                value={supForm.address}
                onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
              />
            </div>
          </div>
          {supError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <span>{supError}</span>
            </div>
          )}
          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setSupplierModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              Save Supplier
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Convert Approved Request to PO"
        subtitle="Creates a purchase order using the approved request's line items."
      >
        <form className="wcims-form" onSubmit={handleCreatePO}>
          <div className="wcims-field">
            <label htmlFor="po-request">Approved Material Request</label>
            <select
              id="po-request"
              className="wcims-input"
              value={selectedRequestId}
              onChange={(e) => setSelectedRequestId(e.target.value)}
              required
            >
              {approvedRequests.map((req) => (
                <option key={req.id} value={req.id}>
                  {req.id} — {req.project} ({formatCurrency(getRequestEstimatedValue(req))})
                </option>
              ))}
            </select>
          </div>

          <div className="wcims-field">
            <label htmlFor="po-supplier">Select Supplier</label>
            <select
              id="po-supplier"
              className="wcims-input"
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              required
            >
              {suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name}
                </option>
              ))}
            </select>
          </div>

          {poError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <span>{poError}</span>
            </div>
          )}

          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setPoModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary" disabled={saving}>
              Create Purchase Order
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
