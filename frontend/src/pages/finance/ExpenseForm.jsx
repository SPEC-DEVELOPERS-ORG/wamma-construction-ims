import { useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../../services/api";

const empty = { project_id: "", category: "", description: "", amount: "", expense_date: "" };

export default function ExpenseForm({ onSaved }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    api
      .get("/projects")
      .then((res) => setProjects(res.data.data || []))
      .catch((err) => setError(getApiErrorMessage(err)));
  }, [open]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.post("/finance/expenses", {
        ...form,
        project_id: Number(form.project_id),
        amount: Number(form.amount),
        expense_date: form.expense_date || null,
      });
      setForm(empty);
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return <button className="fin-add" onClick={() => setOpen(true)}>+ Add expense</button>;
  }

  return (
    <form className="fin-panel fin-form" onSubmit={submit}>
      <select name="project_id" value={form.project_id} onChange={change} required aria-label="Project">
        <option value="">Select project</option>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <input name="category" placeholder="Category" value={form.category} onChange={change} required />
      <input name="description" placeholder="Description" value={form.description} onChange={change} required />
      <input name="amount" type="number" min="0.01" step="0.01" placeholder="Amount (ETB)" value={form.amount} onChange={change} required />
      <input name="expense_date" type="date" value={form.expense_date} onChange={change} aria-label="Expense date" />
      <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
      <button type="button" onClick={() => setOpen(false)}>Cancel</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
