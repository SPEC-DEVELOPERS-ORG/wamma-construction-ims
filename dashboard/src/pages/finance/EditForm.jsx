import { useState } from "react";
import api, { getApiErrorMessage } from "../../services/api";

const day = (value) => (value ? new Date(value).toLocaleDateString("en-CA") : "");

const fields = {
  expenses: [
    ["category", "Category", "text"],
    ["description", "Description", "text"],
    ["amount", "Amount (ETB)", "number"],
    ["expense_date", "Expense date", "date"],
  ],
  invoices: [
    ["invoice_number", "Invoice number", "text"],
    ["amount", "Amount (ETB)", "number"],
    ["issue_date", "Issue date", "date"],
    ["due_date", "Due date", "date"],
  ],
};

export default function EditForm({ type, row, statusList, onClose, onSaved }) {
  const [form, setForm] = useState(() => {
    const start = { status: row.status };
    fields[type].forEach(([name, , kind]) => {
      start[name] = kind === "date" ? day(row[name]) : row[name];
    });
    return start;
  });
  const [error, setError] = useState("");

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/finance/${type}/${row.id}`, form);
      onSaved();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <form className="fin-panel fin-form" onSubmit={submit}>
      {fields[type].map(([name, label, kind]) => (
        <label key={name}>
          {label}{" "}
          <input
            name={name}
            type={kind}
            min={kind === "number" ? "0.01" : undefined}
            step={kind === "number" ? "0.01" : undefined}
            value={form[name]}
            onChange={change}
            required
          />
        </label>
      ))}
      <select name="status" value={form.status} onChange={change} aria-label="Status">
        {statusList.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <button type="submit">Save changes</button>
      <button type="button" onClick={onClose}>Cancel</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
