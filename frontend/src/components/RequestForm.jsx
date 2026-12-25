import { useState } from 'react';
import { ClipboardPlus, Plus, Send, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { MATERIAL_UNITS, REQUEST_PRIORITIES } from '../data/mockRequests';
import { formatCurrency } from '../services/requestService';

const createEmptyLineItem = () => ({
  key: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  materialName: '',
  quantity: '',
  unit: MATERIAL_UNITS[0],
  unitCost: '',
});

/**
 * Form component for submitting new material requests scoped to the active tenant's projects,
 * with live material catalog autofill and estimated cost total.
 */
export default function RequestForm({ projects, materials = [], currentUser, onSubmitRequest }) {
  const [projectId, setProjectId] = useState(() => projects[0]?.id ?? '');
  const [priority, setPriority] = useState('Normal');
  const [neededBy, setNeededBy] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState(() => [createEmptyLineItem()]);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const resolvedProjectId = projects.some((p) => p.id === projectId)
    ? projectId
    : (projects[0]?.id ?? '');

  const estimatedTotal = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
    0
  );

  const handleItemChange = (key, field, value) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const updated = { ...item, [field]: value };
        // Autofill unit & unitCost when matching a known catalog material name
        if (field === 'materialName') {
          const match = materials.find(
            (m) => m.name.toLowerCase() === value.trim().toLowerCase()
          );
          if (match) {
            updated.unit = match.unit;
            updated.unitCost = String(match.unitCost);
          }
        }
        return updated;
      })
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

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    try {
      const created = onSubmitRequest({
        projectId: resolvedProjectId,
        description,
        priority,
        neededBy,
        items,
      });
      setDescription('');
      setPriority('Normal');
      setNeededBy('');
      setItems([createEmptyLineItem()]);
      setSuccessMessage(`Request ${created.id} submitted as Pending.`);
    } catch (err) {
      setError(err.message || 'Could not submit material request.');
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
          Submitting as <strong>{currentUser.name}</strong> ({currentUser.role})
        </p>
      </div>

      <datalist id="wcims-materials-catalog">
        {materials.map((m) => (
          <option key={m.id} value={m.name} />
        ))}
      </datalist>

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
            disabled={projects.length === 0}
            required
          >
            {projects.length === 0 ? (
              <option value="">No projects available for your company</option>
            ) : (
              projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name} ({project.location})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="wcims-field-row">
          <div className="wcims-field">
            <label htmlFor="req-priority">Priority</label>
            <select
              id="req-priority"
              className="wcims-input"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {REQUEST_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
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
            {items.map((item, index) => (
              <div key={item.key} className="wcims-item-row-extended">
                <div className="wcims-item-name">
                  <label className="sr-only" htmlFor={`item-name-${item.key}`}>
                    Material name {index + 1}
                  </label>
                  <input
                    id={`item-name-${item.key}`}
                    type="text"
                    list="wcims-materials-catalog"
                    className="wcims-input"
                    placeholder="Material name (type or pick from stock)"
                    value={item.materialName}
                    onChange={(e) =>
                      handleItemChange(item.key, 'materialName', e.target.value)
                    }
                    required
                  />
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
                    value={item.unit}
                    onChange={(e) => handleItemChange(item.key, 'unit', e.target.value)}
                  >
                    {MATERIAL_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>

                  <input
                    id={`item-cost-${item.key}`}
                    type="number"
                    min="0"
                    step="any"
                    className="wcims-input"
                    placeholder="Unit ETB"
                    aria-label={`Estimated unit cost ${index + 1}`}
                    value={item.unitCost}
                    onChange={(e) =>
                      handleItemChange(item.key, 'unitCost', e.target.value)
                    }
                  />

                  <button
                    type="button"
                    className="wcims-icon-btn wcims-icon-btn-danger"
                    onClick={() => handleRemoveItem(item.key)}
                    disabled={items.length === 1}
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
              </div>
            ))}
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

        <button
          type="submit"
          className="wcims-btn wcims-btn-primary wcims-btn-full"
          disabled={projects.length === 0}
        >
          <Send size={16} />
          <span>Submit Material Request</span>
        </button>
      </form>
    </section>
  );
}
