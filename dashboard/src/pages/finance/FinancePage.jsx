import { useState } from 'react';
import { Plus } from 'lucide-react';
import Modal from '../../components/Modal';
import { EXPENSE_STATUSES, INVOICE_STATUSES, titleCase } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

function FinancePage() {
  const { finance, projects, metrics, addTransaction, toggleTransactionStatus, hasPermission, addToast } = useAdmin();
  const canManage = hasPermission('finance:manage');
  const [typeFilter, setTypeFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => ({
    kind: 'expense',
    category: '',
    project_id: '',
    invoice_number: '',
    description: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    due_date: '',
    status: 'pending',
  }));

  const filtered = finance.filter((f) => typeFilter === 'All' || f.type === typeFilter);
  const pendingTotal = finance
    .filter((f) => f.rawStatus === 'pending' || f.rawStatus === 'issued' || f.rawStatus === 'draft')
    .reduce((s, f) => s + f.amount, 0);

  const openModal = () => {
    setForm({
      kind: 'expense',
      category: '',
      project_id: projects[0] ? String(projects[0].id) : '',
      invoice_number: '',
      description: '',
      amount: '',
      date: new Date().toISOString().slice(0, 10),
      due_date: '',
      status: 'pending',
    });
    setModalOpen(true);
  };

  const switchKind = (kind) => {
    setForm((prev) => ({
      ...prev,
      kind,
      status: kind === 'invoice' ? 'draft' : 'pending',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (form.kind === 'invoice') {
        await addTransaction({
          kind: 'invoice',
          invoice_number: form.invoice_number.trim(),
          amount: Number(form.amount),
          body: {
            invoice_number: form.invoice_number.trim(),
            project_id: Number(form.project_id),
            amount: Number(form.amount),
            issue_date: form.date || null,
            due_date: form.due_date || form.date,
            status: form.status,
          },
        });
      } else {
        await addTransaction({
          kind: 'expense',
          category: form.category.trim(),
          amount: Number(form.amount),
          body: {
            project_id: Number(form.project_id),
            category: form.category.trim(),
            description: form.description.trim(),
            amount: Number(form.amount),
            expense_date: form.date || null,
            status: form.status,
          },
        });
      }
      setModalOpen(false);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to save transaction.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (entry, nextStatus) => {
    try {
      await toggleTransactionStatus(entry, nextStatus);
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update status.'), 'error');
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card"><div><span>Total Invoiced</span><strong className="adm-kpi-sm" style={{ color: '#15803d' }}>ETB {metrics.income.toLocaleString()}</strong></div></div>
        <div className="adm-kpi-card"><div><span>Total Expenses</span><strong className="adm-kpi-sm" style={{ color: '#dc2626' }}>ETB {metrics.expenses.toLocaleString()}</strong></div></div>
        <div className="adm-kpi-card"><div><span>Net Balance</span><strong className="adm-kpi-sm">ETB {metrics.netBalance.toLocaleString()}</strong></div></div>
        <div className="adm-kpi-card"><div><span>Pending / Unpaid</span><strong className="adm-kpi-sm" style={{ color: '#b45309' }}>ETB {pendingTotal.toLocaleString()}</strong></div></div>
      </div>

      <section className="adm-card">
        <div className="adm-panel-head">
          <div className="adm-tabs">
            {['All', 'Income', 'Expense'].map((t) => (
              <button
                key={t}
                type="button"
                className={`adm-tab ${typeFilter === t ? 'is-active' : ''}`}
                onClick={() => setTypeFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {canManage && (
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openModal}>
              <Plus size={15} /> Record Transaction
            </button>
          )}
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Ref #</th>
                <th>Type</th>
                <th>Category</th>
                <th>Project</th>
                <th>Description</th>
                <th>Date</th>
                <th>Amount (ETB)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan="8">No financial records match this filter.</td></tr>
              ) : (
                filtered.map((f) => {
                  const statuses = f.kind === 'invoice' ? INVOICE_STATUSES : EXPENSE_STATUSES;
                  return (
                    <tr key={f.id}>
                      <td><code>{f.id}</code></td>
                      <td>
                        <span className={`adm-badge ${f.type === 'Income' ? 'adm-badge-green' : 'adm-badge-red'}`}>
                          {f.type}
                        </span>
                      </td>
                      <td>{f.category}</td>
                      <td>{f.project}</td>
                      <td><strong>{f.description}</strong></td>
                      <td>{f.date || '—'}</td>
                      <td><strong>{Number(f.amount).toLocaleString()}</strong></td>
                      <td>
                        {canManage ? (
                          <select
                            className="adm-select adm-select-sm"
                            value={f.rawStatus}
                            onChange={(e) => handleStatus(f, e.target.value)}
                          >
                            {statuses.map((st) => (
                              <option key={st} value={st}>{titleCase(st)}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="adm-badge">{titleCase(f.rawStatus)}</span>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Record Financial Transaction">
        <form className="adm-form" onSubmit={handleSubmit}>
          <div className="adm-form-grid">
            <div className="adm-field">
              <label>Type</label>
              <select
                value={form.kind}
                onChange={(e) => switchKind(e.target.value)}
              >
                <option value="expense">Expense</option>
                <option value="invoice">Invoice (Income)</option>
              </select>
            </div>
            <div className="adm-field">
              <label>Project *</label>
              <select
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                required
              >
                <option value="">— Select project —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            {form.kind === 'invoice' ? (
              <div className="adm-field">
                <label>Invoice Number *</label>
                <input value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} placeholder="INV-2026-001" required />
              </div>
            ) : (
              <div className="adm-field">
                <label>Category *</label>
                <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Materials & Procurement" required />
              </div>
            )}
            <div className="adm-field">
              <label>Amount (ETB) *</label>
              <input type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
            {form.kind === 'expense' && (
              <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
                <label>Description *</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
              </div>
            )}
            <div className="adm-field">
              <label>{form.kind === 'invoice' ? 'Issue Date' : 'Expense Date'}</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            {form.kind === 'invoice' && (
              <div className="adm-field">
                <label>Due Date *</label>
                <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} required />
              </div>
            )}
            <div className="adm-field">
              <label>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {(form.kind === 'invoice' ? INVOICE_STATUSES : EXPENSE_STATUSES).map((st) => (
                  <option key={st} value={st}>{titleCase(st)}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="adm-modal-actions">
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default FinancePage;
