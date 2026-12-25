import { useState } from 'react';
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShoppingCart,
  Star,
} from 'lucide-react';
import Modal from '../components/Modal';
import { MATERIAL_CATEGORIES, PO_STATUSES } from '../data/mockRequests';
import { useApp } from '../hooks/useApp';
import {
  formatCurrency,
  formatDate,
  getRequestEstimatedValue,
} from '../services/requestService';

export default function ProcurementPage() {
  const {
    suppliers,
    purchaseOrders,
    requests,
    projects,
    addSupplier,
    createPOFromRequest,
    updatePOStatus,
  } = useApp();

  const [tab, setTab] = useState('orders');
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [supForm, setSupForm] = useState({
    name: '',
    category: MATERIAL_CATEGORIES[0],
    contactPerson: '',
    email: '',
    phone: '',
    location: '',
  });
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [poError, setPoError] = useState('');

  const approvedRequests = requests.filter((r) => r.status === 'Approved');
  const totalSpend = purchaseOrders
    .filter((po) => po.status !== 'Cancelled')
    .reduce((sum, po) => sum + (Number(po.totalAmount) || 0), 0);

  const handleAddSupplier = (e) => {
    e.preventDefault();
    if (!supForm.name.trim()) return;
    addSupplier(supForm);
    setSupForm({
      name: '',
      category: MATERIAL_CATEGORIES[0],
      contactPerson: '',
      email: '',
      phone: '',
      location: '',
    });
    setSupplierModalOpen(false);
  };

  const handleOpenPoModal = () => {
    setPoError('');
    setSelectedRequestId(approvedRequests[0]?.id || '');
    setSelectedSupplierId(suppliers[0]?.id || '');
    setPoModalOpen(true);
  };

  const handleCreatePO = (e) => {
    e.preventDefault();
    setPoError('');
    try {
      createPOFromRequest(selectedRequestId, selectedSupplierId);
      setPoModalOpen(false);
    } catch (err) {
      setPoError(err.message || 'Could not create purchase order.');
    }
  };

  return (
    <div className="wcims-stack-lg">
      {/* KPIs */}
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

      {/* Main Panel */}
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
              onClick={() => setSupplierModalOpen(true)}
            >
              <Plus size={15} />
              <span>Add Supplier</span>
            </button>
            <button
              type="button"
              className="wcims-btn wcims-btn-primary"
              onClick={handleOpenPoModal}
              disabled={approvedRequests.length === 0 || suppliers.length === 0}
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
                  <th>Expected</th>
                  <th className="wcims-col-num">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {purchaseOrders.map((po) => (
                  <tr key={po.id}>
                    <td>
                      <code className="wcims-code-id">{po.id}</code>
                    </td>
                    <td>
                      <strong>{po.supplierName}</strong>
                    </td>
                    <td>{po.projectName}</td>
                    <td>
                      {po.request_id ? (
                        <code className="wcims-code-id">{po.request_id}</code>
                      ) : (
                        'Manual'
                      )}
                    </td>
                    <td>{formatDate(po.expectedDate)}</td>
                    <td className="wcims-col-num">{formatCurrency(po.totalAmount)}</td>
                    <td>
                      <select
                        className="wcims-select wcims-select-sm"
                        value={po.status}
                        onChange={(e) => updatePOStatus(po.id, e.target.value)}
                        aria-label={`Status for ${po.id}`}
                      >
                        {PO_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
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
                    <span>{sup.category}</span>
                  </div>
                  <span className="wcims-rating-chip">
                    <Star size={12} fill="currentColor" /> {sup.rating.toFixed(1)}
                  </span>
                </div>
                <div className="wcims-supplier-meta">
                  <span>
                    <MapPin size={13} /> {sup.location}
                  </span>
                  <span>
                    <Mail size={13} /> {sup.email}
                  </span>
                  <span>
                    <Phone size={13} /> {sup.phone}
                  </span>
                </div>
                <small className="wcims-muted">Contact: {sup.contactPerson}</small>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Add Supplier Modal */}
      <Modal
        isOpen={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Register New Supplier"
        subtitle={`Added to ${projects.length} active project procurement pool.`}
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
              <label htmlFor="sup-cat">Category</label>
              <select
                id="sup-cat"
                className="wcims-input"
                value={supForm.category}
                onChange={(e) => setSupForm({ ...supForm, category: e.target.value })}
              >
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="wcims-field">
              <label htmlFor="sup-loc">City / Location</label>
              <input
                id="sup-loc"
                className="wcims-input"
                value={supForm.location}
                onChange={(e) => setSupForm({ ...supForm, location: e.target.value })}
              />
            </div>
          </div>
          <div className="wcims-field-row">
            <div className="wcims-field">
              <label htmlFor="sup-person">Contact Person</label>
              <input
                id="sup-person"
                className="wcims-input"
                value={supForm.contactPerson}
                onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })}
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
          <div className="wcims-modal-actions">
            <button
              type="button"
              className="wcims-btn wcims-btn-outline"
              onClick={() => setSupplierModalOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="wcims-btn wcims-btn-primary">
              Save Supplier
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert Approved Request to PO Modal */}
      <Modal
        isOpen={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Convert Approved Request to PO"
        subtitle="Creates a draft purchase order using the approved request's line items."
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
                  {req.id} — {req.project_name} ({formatCurrency(getRequestEstimatedValue(req))})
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
                  {sup.name} ({sup.category})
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
            <button type="submit" className="wcims-btn wcims-btn-primary">
              Create Draft PO
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
