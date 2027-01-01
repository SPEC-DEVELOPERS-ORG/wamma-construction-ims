import { useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../../services/api";
import "./FinancePage.css";
import ExpenseForm from "./ExpenseForm";
import InvoiceForm from "./InvoiceForm";
import EditForm from "./EditForm";

const statuses = {
  expenses: ["pending", "approved", "rejected", "paid"],
  invoices: ["draft", "issued", "paid", "overdue", "cancelled"],
};

const money = (value) => `ETB ${Number(value || 0).toLocaleString()}`;
const date = (value) => (value ? new Date(value).toLocaleDateString() : "—");
const sum = (list = [], wanted) =>
  list
    .filter((row) => wanted.includes(row.status))
    .reduce((total, row) => total + Number(row.total_amount), 0);

export default function FinancePage() {
  const [tab, setTab] = useState("expenses");
  const [status, setStatus] = useState("");
  const [summary, setSummary] = useState(null);
  const [result, setResult] = useState({ key: "", rows: [], error: "" });
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(null);
  const key = `${tab}:${status}:${version}`;
  const loading = result.key !== key;
  const refresh = () => setVersion((v) => v + 1);

  useEffect(() => {
    api
      .get("/dashboard/finance")
      .then((res) => setSummary(res.data.data))
      .catch(() => setSummary(null));
  }, [version]);

  useEffect(() => {
    let active = true;
    api
      .get(`/finance/${tab}`, { params: status ? { status } : {} })
      .then((res) => {
        if (active) setResult({ key, rows: res.data.data || [], error: "" });
      })
      .catch((err) => {
        if (active) setResult({ key, rows: [], error: getApiErrorMessage(err) });
      });
    return () => {
      active = false;
    };
  }, [tab, status, key]);

  const expenses = summary?.expenses_by_status;
  const invoices = summary?.invoices_by_status;
  const cards = [
    ["Total expenses", expenses, ["pending", "approved", "paid"]],
    ["Pending expenses", expenses, ["pending"]],
    ["Total invoiced", invoices, ["issued", "paid", "overdue"]],
    ["Overdue invoices", invoices, ["overdue"]],
  ];
  const isExpense = tab === "expenses";

  return (
    <div className="finance-page">
      <div>
        <h2>Finance</h2>
        <p>Monitor expenses and invoices.</p>
      </div>

      <section className="fin-cards">
        {isExpense ? (
          <ExpenseForm onSaved={refresh} />
        ) : (
          <InvoiceForm onSaved={refresh} />
        )}
        {cards.map(([label, list, wanted]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{summary ? money(sum(list, wanted)) : "—"}</strong>
          </article>
        ))}
      </section>

      {editing?.type === tab && (
        <EditForm
          key={`${tab}-${editing.row.id}`}
          type={tab}
          row={editing.row}
          statusList={statuses[tab]}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}

      <section className="fin-panel">
        <div className="fin-toolbar">
          <div>
            {Object.keys(statuses).map((name) => (
              <button
                key={name}
                className={tab === name ? "active" : ""}
                onClick={() => {
                  setTab(name);
                  setStatus("");
                }}
              >
                {name === "expenses" ? "Expenses" : "Invoices"}
              </button>
            ))}
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {statuses[tab].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <p>Loading...</p>
        ) : result.error ? (
          <p>{result.error}</p>
        ) : result.rows.length === 0 ? (
          <p>No records yet.</p>
        ) : (
          <div className="fin-table">
            <table>
              <thead>
                <tr>
                  <th>{isExpense ? "Description" : "Invoice number"}</th>
                  <th>Project</th>
                  <th>{isExpense ? "Date" : "Due date"}</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.id}>
                    <td>{isExpense ? row.description : row.invoice_number}</td>
                    <td>{row.project_name}</td>
                    <td>{date(isExpense ? row.expense_date : row.due_date)}</td>
                    <td>{money(row.amount)}</td>
                    <td><span className={`fin-badge ${row.status}`}>{row.status}</span></td>
                    <td>
                      <button className="fin-add" onClick={() => setEditing({ type: tab, row })}>
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
