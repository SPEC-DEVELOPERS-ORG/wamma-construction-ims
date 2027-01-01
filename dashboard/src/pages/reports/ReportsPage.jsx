
import { useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../../services/api";
import "./ReportsPage.css";

const money = (value) =>
  `ETB ${Number(value || 0).toLocaleString()}`;

const day = (value) =>
  value ? new Date(value).toLocaleDateString() : "—";

function Table({ title, head, rows }) {
  return (
    <section className="rep-panel">
      <h3>{title}</h3>

      {!rows ? (
        <p>Not available.</p>
      ) : rows.length === 0 ? (
        <p>No records yet.</p>
      ) : (
        <div className="rep-table">
          <table>
            <thead>
              <tr>
                {head.map((heading) => (
                  <th key={heading}>{heading}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rows.map((cells, index) => (
                <tr key={index}>
                  {cells.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function ReportsPage() {
  const [data, setData] = useState(null);

  useEffect(() => {
    Promise.allSettled(
      ["summary", "finance", "operations"].map((name) =>
        api.get(`/dashboard/${name}`)
      )
    ).then((results) => {
      const [summary, finance, operations] = results.map((result) =>
        result.status === "fulfilled"
          ? result.value.data.data
          : null
      );

      const failed = results.find(
        (result) => result.status === "rejected"
      );

      setData({
        summary,
        finance,
        operations,
        error: failed
          ? getApiErrorMessage(failed.reason)
          : "",
      });
    });
  }, []);

  if (!data) {
    return (
      <div className="reports-page">
        <p>Loading reports...</p>
      </div>
    );
  }

  const { summary, finance, operations, error } = data;

  const cards = [
    ["Projects", summary?.projects, "active"],
    ["Employees", summary?.employees, "active"],
    ["Material requests", summary?.material_requests, "pending"],
    ["Materials", summary?.materials, "low_stock"],
  ];

  const byStatus = (list) =>
    list?.map((row) => [
      row.status,
      row.count,
      money(row.total_amount),
    ]);

  return (
    <div className="reports-page">
      <div>
        <h2>Reports</h2>
        <p>Company performance, finance and operations.</p>
      </div>

      {error && <p role="alert">{error}</p>}

      <div className="rep-cards">
        {cards.map(([label, item, key]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{item ? item.total : "—"}</strong>
            <small>
              {item
                ? `${Number(item[key])} ${key.replace("_", " ")}`
                : ""}
            </small>
          </article>
        ))}
      </div>

      <div className="rep-grid">
        <Table
          title="Expenses by status"
          head={["Status", "Count", "Total"]}
          rows={byStatus(finance?.expenses_by_status)}
        />

        <Table
          title="Invoices by status"
          head={["Status", "Count", "Total"]}
          rows={byStatus(finance?.invoices_by_status)}
        />
      </div>

      <Table
        title="Expenses by project"
        head={["Project", "Count", "Total"]}
        rows={finance?.expenses_by_project?.map((row) => [
          row.project_name,
          row.expense_count,
          money(row.total_expenses),
        ])}
      />

      <div className="rep-grid">
        <Table
          title="Low stock materials"
          head={["Material", "In stock", "Reorder level"]}
          rows={operations?.low_stock_materials?.map((row) => [
            row.name,
            `${Number(row.quantity_in_stock)} ${row.unit}`,
            Number(row.reorder_level),
          ])}
        />

        <Table
          title="Pending material requests"
          head={["Project", "Requested by", "Needed by"]}
          rows={operations?.pending_material_requests?.map((row) => [
            row.project_name,
            row.requester_name || "—",
            day(row.needed_by),
          ])}
        />
      </div>
    </div>
  );
}
