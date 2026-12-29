import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock, Eye, RefreshCw, Send, X } from "lucide-react";
import api, { fetchAllPages, getApiErrorMessage } from "../../services/api";

const STATUS_OPTIONS = ["All", "pending", "approved", "rejected"];
let nextFormItemKey = 0;
const makeItem = () => ({ key: ++nextFormItemKey, material_id: "", quantity_requested: "" });

function qtyByItemFrom(request) {
  return Object.fromEntries(
    (request?.items || []).map((it) => [it.id, it.quantity_approved ?? it.quantity_requested ?? ""]),
  );
}

function fmtDate(value) {
  if (!value) return "—";
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(value);
  const [, year, month, day] = match;
  const d = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
function fmtDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
function label(v) {
  return v ? String(v).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—";
}
function itemsSummary(items = []) {
  if (!items.length) return "No items";
  const head = items.slice(0, 2).map((i) => `${i.material_name || i.sku || "Material"} x ${Number(i.quantity_requested) || 0}`);
  const rest = items.length - head.length;
  return rest > 0 ? `${head.join(", ")} +${rest} more` : head.join(", ");
}

export default function MaterialRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [status, setStatus] = useState("All");
  const [projectId, setProjectId] = useState("All");
  const [search, setSearch] = useState("");

  const [detail, setDetail] = useState(null);
  const [detailLoaded, setDetailLoaded] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(() => ({ project_id: "", needed_by: "", notes: "", items: [makeItem()] }));
  const [saving, setSaving] = useState(false);
  const [decision, setDecision] = useState({ comment: "", busyId: null, qtyByItem: {} });

  const loadSeqRef = useRef(0);
  const abortRef = useRef(null);
  const detailGenRef = useRef(0);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++loadSeqRef.current;
    const isCurrent = () => seq === loadSeqRef.current;

    setLoading(true);
    setError("");
    try {
      const [reqRes, projRes, matRes] = await Promise.allSettled([
        fetchAllPages("/material-requests", {}, { signal: controller.signal }),
        fetchAllPages("/projects", {}, { signal: controller.signal }),
        fetchAllPages("/materials", {}, { signal: controller.signal }),
      ]);
      if (!isCurrent()) return;

      const errors = [];
      if (reqRes.status === "fulfilled") {
        setRequests(reqRes.value);
      } else {
        setRequests([]);
        errors.push(getApiErrorMessage(reqRes.reason, "Unable to load material requests."));
      }
      if (projRes.status === "fulfilled") {
        setProjects(projRes.value);
      } else {
        setProjects([]);
        errors.push(getApiErrorMessage(projRes.reason, "Unable to load projects."));
      }
      if (matRes.status === "fulfilled") {
        setMaterials(matRes.value);
      } else {
        setMaterials([]);
        errors.push(getApiErrorMessage(matRes.reason, "Unable to load materials."));
      }
      if (errors.length) setError(errors.join(" "));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) load();
    });
    return () => {
      cancelled = true;
      loadSeqRef.current += 1;
      abortRef.current?.abort();
      detailGenRef.current += 1;
    };
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (status !== "All" && r.status !== status) return false;
      if (projectId !== "All" && String(r.project_id) !== String(projectId)) return false;
      if (!q) return true;
      const hay = [r.id, r.project_name, r.notes, r.status, ...(r.items || []).map((i) => `${i.material_name} ${i.sku}`)].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [requests, status, projectId, search]);

  const counts = useMemo(() => ({
    total: requests.length,
    pending: requests.filter((r) => r.status === "pending").length,
    approved: requests.filter((r) => r.status === "approved").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  }), [requests]);

  const loadDetail = async (id, { resetComment = false } = {}) => {
    const gen = ++detailGenRef.current;
    const isCurrent = () => gen === detailGenRef.current;
    setDetailLoaded(false);
    setDetailError("");
    setLogs([]);
    setLogsError("");
    setLogsLoading(true);
    try {
      const [detailRes, logsRes] = await Promise.allSettled([
        api.get(`/material-requests/${id}`),
        api.get(`/material-requests/${id}/logs`),
      ]);
      if (!isCurrent()) return;
      if (detailRes.status === "fulfilled" && detailRes.value.data?.data) {
        const fresh = detailRes.value.data.data;
        setDetail(fresh);
        setDetailLoaded((fresh.items || []).length > 0);
        setRequests((prev) => prev.map((r) => (r.id === id ? fresh : r)));
        setDecision((d) => ({
          ...d,
          comment: resetComment ? "" : d.comment,
          qtyByItem: qtyByItemFrom(fresh),
        }));
      } else {
        setDetailError(getApiErrorMessage(detailRes.reason, "Unable to load request items."));
      }
      if (logsRes.status === "fulfilled") {
        setLogs(logsRes.value.data?.data || []);
      } else {
        setLogsError(getApiErrorMessage(logsRes.reason, "Unable to load request logs."));
      }
    } finally {
      if (isCurrent()) setLogsLoading(false);
    }
  };

  const openDetail = (request) => {
    setDetail(request);
    setDecision({ comment: "", busyId: null, qtyByItem: qtyByItemFrom(request) });
    loadDetail(request.id, { resetComment: true });
  };

  const handleDecision = async (request, action) => {
    const gen = detailGenRef.current;
    setError(""); setNotice("");
    setDecision((d) => ({ ...d, busyId: request.id }));
    try {
      const payload = { review_comment: decision.comment?.trim() || null };
      if (action === "approve") {
        payload.items = (request.items || []).map((it) => ({
          id: it.id,
          quantity_approved: decision.qtyByItem[it.id] === "" || decision.qtyByItem[it.id] === undefined
            ? Number(it.quantity_requested)
            : Number(decision.qtyByItem[it.id]),
        }));
      }
      const res = await api.post(`/material-requests/${request.id}/${action}`, payload);
      const committed = res.data?.data || { ...request, status: action === "approve" ? "approved" : "rejected" };
      setRequests((prev) => prev.map((r) => (r.id === request.id ? committed : r)));
      setNotice(`Request #${request.id} ${action === "approve" ? "approved" : "rejected"}.`);
      if (gen === detailGenRef.current && detail?.id === request.id) {
        setDetail(committed);
        setDecision((d) => ({ ...d, qtyByItem: qtyByItemFrom(committed) }));
        await loadDetail(request.id);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, `Unable to ${action} request.`));
    } finally {
      setDecision((d) => ({ ...d, busyId: null, comment: "" }));
    }
  };

  const setFormItem = (idx, patch) => {
    setForm((f) => ({ ...f, items: f.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) }));
  };

  const submitRequest = async (e) => {
    e.preventDefault();
    setError(""); setNotice("");
    const items = form.items
      .filter((it) => it.material_id && Number(it.quantity_requested) > 0)
      .map((it) => ({ material_id: Number(it.material_id), quantity_requested: Number(it.quantity_requested) }));
    if (!form.project_id) return setError("Select a project.");
    if (items.length === 0) return setError("Add at least one material with quantity > 0.");
    setSaving(true);
    try {
      await api.post("/material-requests", {
        project_id: Number(form.project_id),
        needed_by: form.needed_by || null,
        notes: form.notes?.trim() || null,
        items,
      });
      setShowForm(false);
      setForm({ project_id: "", needed_by: "", notes: "", items: [makeItem()] });
      setNotice("Material request submitted.");
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to submit request."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="inventory-page">
      <section className="page-intro">
        <div>
          <h2>Material Requests & Approvals</h2>
          <p>Submit, review, and track company material requests.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="add-project-btn" type="button" onClick={() => setShowForm((v) => !v)}>
            <Send size={14} /> {showForm ? "Close" : "New Request"}
          </button>
          <button className="add-project-btn" type="button" onClick={load} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </section>

      {error && <p className="login-error">{error}</p>}
      {notice && <div className="dashboard-panel" style={{ padding: 12, color: "#9ae6b4" }}>{notice}</div>}

      <section className="stats-grid">
        <div className="stat-card"><div><p className="stat-title">Total Requests</p><h3>{counts.total}</h3><span className="stat-note">All company requests</span></div></div>
        <div className="stat-card"><div className="stat-icon orange"><Clock size={22} /></div><div><p className="stat-title">Pending</p><h3>{counts.pending}</h3><span className="stat-note">Awaiting review</span></div></div>
        <div className="stat-card"><div className="stat-icon green"><Check size={22} /></div><div><p className="stat-title">Approved</p><h3>{counts.approved}</h3><span className="stat-note">Ready for procurement</span></div></div>
        <div className="stat-card"><div className="stat-icon blue"><X size={22} /></div><div><p className="stat-title">Rejected</p><h3>{counts.rejected}</h3><span className="stat-note">Not approved</span></div></div>
      </section>

      {showForm && (
        <section className="dashboard-panel">
          <div className="panel-heading"><div><h3>Submit Material Request</h3><p>Create a request for project materials.</p></div></div>
          <form onSubmit={submitRequest} className="project-form-panel" style={{ padding: 0, border: 0, background: "transparent" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12 }}>
              <div>
                <label>Project *</label>
                <select value={form.project_id} onChange={(e) => setForm((f) => ({ ...f, project_id: e.target.value }))} required>
                  <option value="">Select project</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name || p.project_code || `Project #${p.id}`}</option>)}
                </select>
              </div>
              <div>
                <label>Needed By</label>
                <input type="date" value={form.needed_by} onChange={(e) => setForm((f) => ({ ...f, needed_by: e.target.value }))} />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label>Notes / Purpose</label>
                <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Why are these materials needed?" />
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <label>Items *</label>
              {form.items.map((it, idx) => (
                <div key={it.key} style={{ display: "grid", gridTemplateColumns: "1fr 140px auto", gap: 8, marginTop: 8 }}>
                  <select value={it.material_id} onChange={(e) => setFormItem(idx, { material_id: e.target.value })} required>
                    <option value="">Select material</option>
                    {materials.map((m) => <option key={m.id} value={m.id}>{m.name} {m.sku ? `(${m.sku})` : ""}</option>)}
                  </select>
                  <input type="number" min="0.01" step="any" placeholder="Qty" value={it.quantity_requested} onChange={(e) => setFormItem(idx, { quantity_requested: e.target.value })} required />
                  <button type="button" className="add-project-btn" onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))} disabled={form.items.length === 1}>Remove</button>
                </div>
              ))}
              <button type="button" className="add-project-btn" style={{ marginTop: 8 }} onClick={() => setForm((f) => ({ ...f, items: [...f.items, makeItem()] }))}>+ Add item</button>
            </div>
            <div style={{ marginTop: 14 }}>
              <button type="submit" className="add-project-btn" disabled={saving}>{saving ? "Submitting..." : "Submit Request"}</button>
            </div>
          </form>
        </section>
      )}

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div><h3>Request Queue</h3><p>Review requested items and make approval decisions.</p></div>
          <span className="alert-count">{filtered.length} requests</span>
        </div>
        <div className="stock-filters">
          <input type="text" placeholder="Search request, project, material..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s === "All" ? "All Statuses" : label(s)}</option>)}
          </select>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="All">All Projects</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name || `Project #${p.id}`}</option>)}
          </select>
        </div>
        {loading ? <p>Loading requests...</p> : (
          <div className="table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Project</th>
                  <th>Items</th>
                  <th>Needed By</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan="7">No material requests found.</td></tr>
                ) : filtered.map((r) => (
                  <tr key={r.id}>
                    <td><strong>MR-{r.id}</strong></td>
                    <td>{r.project_name || `#${r.project_id}`}</td>
                    <td>{itemsSummary(r.items)}</td>
                    <td>{fmtDate(r.needed_by)}</td>
                    <td><span className={`status-badge ${r.status === "approved" ? "approved" : r.status === "rejected" ? "low" : "normal"}`}>{label(r.status)}</span></td>
                    <td>{fmtDate(r.created_at)}</td>
                    <td>
                      <button type="button" className="add-project-btn" onClick={() => openDetail(r)}><Eye size={14} /> View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detail && (
        <section className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <h3>Request MR-{detail.id}</h3>
              <p>{detail.project_name || `Project #${detail.project_id}`} · submitted {fmtDateTime(detail.created_at)}</p>
            </div>
            <span className={`status-badge ${detail.status === "approved" ? "approved" : detail.status === "rejected" ? "low" : "normal"}`}>{label(detail.status)}</span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12, marginBottom: 16 }}>
            <div><strong>Needed by:</strong> {fmtDate(detail.needed_by)}</div>
            <div><strong>Requested by:</strong> {detail.requested_by ? `User #${detail.requested_by}` : "—"}</div>
            <div><strong>Reviewed by:</strong> {detail.reviewed_by ? `User #${detail.reviewed_by}` : "—"}</div>
            <div style={{ gridColumn: "1 / -1" }}><strong>Notes:</strong> {detail.notes || "—"}</div>
            {detail.review_comment && <div style={{ gridColumn: "1 / -1" }}><strong>Review comment:</strong> {detail.review_comment}</div>}
          </div>

          {detailError && (
            <div style={{ marginBottom: 12 }}>
              <p className="login-error" style={{ display: "inline", marginRight: 8 }}>{detailError}</p>
              <button type="button" className="add-project-btn" onClick={() => loadDetail(detail.id)}>Retry loading items</button>
            </div>
          )}

          <div className="table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>SKU</th>
                  <th>Requested</th>
                  <th>Approved Qty</th>
                  <th>Unit</th>
                  <th>Item Notes</th>
                </tr>
              </thead>
              <tbody>
                {(detail.items || []).map((it) => (
                  <tr key={it.id || it.material_id}>
                    <td><strong>{it.material_name || `Material #${it.material_id}`}</strong></td>
                    <td>{it.sku || "—"}</td>
                    <td>{Number(it.quantity_requested)}</td>
                    <td>
                      {detail.status === "pending" ? (
                        <input
                          type="number" min="0" max={Number(it.quantity_requested)} step="any"
                          value={decision.qtyByItem[it.id] ?? it.quantity_requested}
                          onChange={(e) => setDecision((d) => ({ ...d, qtyByItem: { ...d.qtyByItem, [it.id]: e.target.value } }))}
                          style={{ width: 100 }}
                        />
                      ) : (it.quantity_approved ?? "—")}
                    </td>
                    <td>{it.unit || "—"}</td>
                    <td>{it.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {detail.status === "pending" && (
            <div style={{ marginTop: 16 }}>
              <label style={{ display: "block", marginBottom: 6 }}>Review comment</label>
              <input
                value={decision.comment}
                onChange={(e) => setDecision((d) => ({ ...d, comment: e.target.value }))}
                placeholder="Optional comment for approval/rejection"
                style={{ width: "100%", marginBottom: 10 }}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="add-project-btn" disabled={decision.busyId === detail.id || !detailLoaded} onClick={() => handleDecision(detail, "approve")}>
                  <Check size={14} /> Approve
                </button>
                <button type="button" className="add-project-btn" disabled={decision.busyId === detail.id} onClick={() => handleDecision(detail, "reject")}>
                  <X size={14} /> Reject
                </button>
              </div>
              <p style={{ marginTop: 8, color: "#b7c9e8", fontSize: 12 }}>Approval uses RBAC permission <code>requests:approve</code>. Backend also blocks self-approval and locks non-pending requests.</p>
            </div>
          )}

          <div style={{ marginTop: 20 }}>
            <h4 style={{ marginBottom: 8 }}>Request Logs</h4>
            {logsError && <p className="login-error">{logsError}</p>}
            {logsLoading ? <p>Loading logs...</p> : logs.length === 0 ? <p>No logs found.</p> : (
              <div className="table-wrapper">
                <table className="inventory-table">
                  <thead><tr><th>Time</th><th>Action</th><th>From</th><th>To</th><th>Actor</th><th>Comment</th></tr></thead>
                  <tbody>
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td>{fmtDateTime(l.created_at)}</td>
                        <td>{label(l.action)}</td>
                        <td>{label(l.from_status)}</td>
                        <td>{label(l.to_status)}</td>
                        <td>{l.actor_name || (l.actor_id ? `User #${l.actor_id}` : "—")}</td>
                        <td>{l.comment || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
