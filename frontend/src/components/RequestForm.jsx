import { useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardPlus, Plus, Send, Trash2 } from 'lucide-react';
import { MATERIAL_UNITS, roleLabel } from '../data/constants';
import { formatCurrency } from '../services/requestService';

const createEmptyLineItem = () => ({
  key: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  materialId: '',
  quantity: '',
  notes: '',
});

export default function RequestForm({ projects, materials = [], currentUser, role, onSubmitRequest, canSubmit = false }) {
  const [projectId, setProjectId] = useState(() => projects[0]?.id ?? '');
  const [neededBy, setNeededBy] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState(() => [createEmptyLineItem()]);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resolvedProjectId = projects.some((p) => p.id === projectId)
    ? projectId
    : (projects[0]?.id ?? '');

  const materialsById = new Map(materials.map((m) => [String(m.id), m]));

  const estimatedTotal = items.reduce((sum, item) => {
    const material = materialsById.get(String(item.materialId));
    return (
      sum +
      (Number(item.quantity) || 0) *
        (Number(material?.unitCost) || 0)
    );
  }, 0);

  const handleItemChange = (key, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: value } : item))
    );
    if (error) setError('');
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, createEmptyLineItem()]);
  };

  const handleRemoveItem = (key) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) {
      setError('You do not have permission to submit material requests.');
      return;
    }
    setError('');
    setSuccessMessage('');
    setSubmitting(true);

    try {
      await onSubmitRequest({
        projectId: resolvedProjectId,
        description,
        neededBy,
        items,
      });
      setDescription('');
      setNeededBy('');
      setItems([createEmptyLineItem()]);
      setSuccessMessage('Material request submitted as Pending.');
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Could not submit material request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="wcims-card wcims-form-card" aria-labelledby="new-request-heading">
      <div className="wcims-card-header">
        <div className="wcims-card-title-row">
          <ClipboardPlus size={20} className="wcims-icon-accent" />
          <h2 id="new-request-heading">New Material Request</h2>
        </div>
        <p className="wcims-card-subtitle">
          Submitting as <strong>{currentUser?.fullName || 'User'}</strong> ({roleLabel(role)})
        </p>
      </div>

      <form className="wcims-form" onSubmit={handleSubmit} noValidate>
        <div className="wcims-field">
          <label htmlFor="req-project">
            Project <span className="wcims-required">*</span>
          </label>
          <select
            id="req-project"
            className="wcims-input"
            value={resolvedProjectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              if (error) setError('');
            }}
            disabled={projects.length === 0 || submitting}
            required
          >
            {projects.length === 0 ? (
              <option value="">No projects available for your company</option>
            ) : (
              projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} ({project.site_location})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="wcims-field">
          <label htmlFor="req-needed-by">Needed By</label>
          <input
            id="req-needed-by"
            type="date"
            className="wcims-input"
            value={neededBy}
            onChange={(e) => setNeededBy(e.target.value)}
          />
        </div>

        <div className="wcims-field">
          <label htmlFor="req-description">
            Purpose / Site Notes <span className="wcims-required">*</span>
          </label>
          <textarea
            id="req-description"
            className="wcims-input wcims-textarea"
            rows={3}
            placeholder="Describe where and why these materials are needed (e.g., Block B foundation pour)..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (error) setError('');
            }}
            required
          />
        </div>

        <div className="wcims-items-section">
          <div className="wcims-items-header">
            <span className="wcims-items-label">
              Material Line Items <span className="wcims-required">*</span>
            </span>
            <button
              type="button"
              className="wcims-btn wcims-btn-ghost wcims-btn-sm"
              onClick={handleAddItem}
            >
              <Plus size={15} />
              <span>Add Item</span>
            </button>
          </div>

          <div className="wcims-items-list">
            {items.map((item, index) => {
              const material = materialsById.get(String(item.materialId));
              return (
                <div key={item.key} className="wcims-item-row-extended">
                  <div className="wcims-item-name">
                    <label className="sr-only" htmlFor={`item-name-${item.key}`}>
                      Material {index + 1}
                    </label>
                    <select
                      id={`item-name-${item.key}`}
                      className="wcims-input"
                      value={item.materialId}
                      onChange={(e) =>
                        handleItemChange(item.key, 'materialId', e.target.value)
                      }
                      required
                    >
                      <option value="">Select catalog material...</option>
                      {materials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.sku} · {m.name} ({m.quantity} {m.unit})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="wcims-item-subrow">
                    <input
                      id={`item-qty-${item.key}`}
                      type="number"
                      min="0.01"
                      step="any"
                      className="wcims-input"
                      placeholder="Qty"
                      aria-label={`Quantity ${index + 1}`}
                      value={item.quantity}
                      onChange={(e) =>
                        handleItemChange(item.key, 'quantity', e.target.value)
                      }
                      required
                    />

                    <select
                      id={`item-unit-${item.key}`}
                      className="wcims-input"
                      aria-label={`Unit ${index + 1}`}
                      value={material?.unit || MATERIAL_UNITS[0]}
                      disabled
                    >
                      <option value={material?.unit || MATERIAL_UNITS[0]}>
                        {material?.unit || '—'}
                      </option>
                    </select>

                    <input
                      id={`item-notes-${item.key}`}
                      type="text"
                      className="wcims-input"
                      placeholder="Item note (optional)"
                      aria-label={`Item note ${index + 1}`}
                      value={item.notes}
                      onChange={(e) =>
                        handleItemChange(item.key, 'notes', e.target.value)
                      }
                    />

                    <button
                      type="button"
                      className="wcims-icon-btn wcims-icon-btn-danger"
                      onClick={() => handleRemoveItem(item.key)}
                      disabled={items.length === 1 || submitting}
                      title={
                        items.length === 1
                          ? 'At least one line item is required'
                          : 'Remove line item'
                      }
                      aria-label={`Remove line item ${index + 1}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {material && (
                    <small className="wcims-muted">
                      Unit cost: {formatCurrency(material.unitCost)} · Available: {material.quantity} {material.unit}
                    </small>
                  )}
                </div>
              );
            })}
          </div>

          {estimatedTotal > 0 && (
            <div className="wcims-estimate-bar">
              <span>Estimated Total</span>
              <strong>{formatCurrency(estimatedTotal)}</strong>
            </div>
          )}
        </div>

        {error && (
          <div className="wcims-alert wcims-alert-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {successMessage && (
          <div className="wcims-alert wcims-alert-success" role="status">
            <CheckCircle2 size={16} />
            <span>{successMessage}</span>
          </div>
        )}

        {!canSubmit && (
          <div className="wcims-alert wcims-alert-error" role="alert">
            <AlertCircle size={16} />
            <span>You do not have permission to submit material requests.</span>
          </div>
        )}

        <button
          type="submit"
          className="wcims-btn wcims-btn-primary wcims-btn-full"
          disabled={!canSubmit || projects.length === 0 || materials.length === 0 || submitting}
          title={canSubmit ? 'Submit material request' : 'No permission to submit requests'}
        >
          <Send size={16} />
          <span>{submitting ? 'Submitting...' : 'Submit Material Request'}</span>
        </button>
      </form>
    </section>
  );
}
