import { useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../../services/api";

const empty = { invoice_number: "", project_id: "", amount: "", issue_date: "", due_date: "", status: "draft" };

export default function InvoiceForm({ onSaved }) {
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
      await api.post("/finance/invoices", {
        ...form,
        project_id: Number(form.project_id),
        amount: Number(form.amount),
        issue_date: form.issue_date || null,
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
    return <button className="fin-add" onClick={() => setOpen(true)}>+ Add invoice</button>;
  }

  return (
    <form className="fin-panel fin-form" onSubmit={submit}>
      <input name="invoice_number" placeholder="Invoice number" value={form.invoice_number} onChange={change} required />
      <select name="project_id" value={form.project_id} onChange={change} required aria-label="Project">
        <option value="">Select project</option>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <input name="amount" type="number" min="0.01" step="0.01" placeholder="Amount (ETB)" value={form.amount} onChange={change} required />
      <label>Issue date <input name="issue_date" type="date" value={form.issue_date} onChange={change} /></label>
      <label>Due date <input name="due_date" type="date" min={form.issue_date || undefined} value={form.due_date} onChange={change} required /></label>
      <select name="status" value={form.status} onChange={change} aria-label="Status">
        <option value="draft">Draft</option>
        <option value="issued">Issued</option>
      </select>
      <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
      <button type="button" onClick={() => setOpen(false)}>Cancel</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
