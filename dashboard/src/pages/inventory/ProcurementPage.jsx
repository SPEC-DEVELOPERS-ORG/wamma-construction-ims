import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, RefreshCw, ShoppingCart } from "lucide-react";
import api, { fetchAllPages, getApiErrorMessage } from "../../services/api";

const PO_STATUSES = ["created", "confirmed", "delivered", "cancelled"];
const ALLOWED = { created: ["confirmed", "cancelled"], confirmed: ["delivered", "cancelled"], delivered: [], cancelled: [] };

function fmtDate(value) {
  if (!value) return "—";
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return String(value);
  const [, year, month, day] = match;
  const d = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
function money(v) { return Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
function label(v) { return v ? String(v).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "—"; }

export default function ProcurementPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [approvedRequests, setApprovedRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");

  const [showSupplier, setShowSupplier] = useState(false);
  const [showPO, setShowPO] = useState(false);
  const [supplierForm, setSupplierForm] = useState({ name: "", contact_person: "", phone: "", email: "", address: "" });
  const [poForm, setPoForm] = useState({ request_id: "", supplier_id: "", order_date: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const loadSeqRef = useRef(0);
  const abortRef = useRef(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++loadSeqRef.current;
    const isCurrent = () => seq === loadSeqRef.current;

    setLoading(true);
    setError("");
    try {
      const [supRes, poRes, reqRes] = await Promise.allSettled([
        fetchAllPages("/suppliers", {}, { signal: controller.signal }),
        fetchAllPages("/purchase-orders", {}, { signal: controller.signal }),
        fetchAllPages("/material-requests", { status: "approved" }, { signal: controller.signal }),
      ]);
      if (!isCurrent()) return;

      const errors = [];
      if (supRes.status === "fulfilled") {
        setSuppliers(supRes.value);
      } else {
        setSuppliers([]);
        errors.push(getApiErrorMessage(supRes.reason, "Unable to load suppliers."));
      }
      if (poRes.status === "fulfilled") {
        setOrders(poRes.value);
      } else {
        setOrders([]);
        errors.push(getApiErrorMessage(poRes.reason, "Unable to load purchase orders."));
      }
      if (reqRes.status === "fulfilled") {
        setApprovedRequests(reqRes.value);
      } else {
        setApprovedRequests([]);
        errors.push(getApiErrorMessage(reqRes.reason, "Unable to load approved requests."));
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
    };
  }, [load]);

  const stats = useMemo(() => {
    const totalValue = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    return {
      total: orders.length,
      pending: orders.filter((o) => o.status === "created" || o.status === "confirmed").length,
      delivered: orders.filter((o) => o.status === "delivered").length,
      suppliers: suppliers.length,
      totalValue,
    };
  }, [orders, suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (status !== "All" && o.status !== status) return false;
      if (!q) return true;
      return [`PO-${o.id}`, o.supplier_name, o.request_id ? `MR-${o.request_id}` : "", o.notes, o.status]
        .join(" ").toLowerCase().includes(q);
    });
  }, [orders, search, status]);

  const createSupplier = async (e) => {
    e.preventDefault();
    setError(""); setNotice(""); setSaving(true);
    try {
      await api.post("/suppliers", {
        name: supplierForm.name.trim(),
        contact_person: supplierForm.contact_person.trim() || null,
        phone: supplierForm.phone.trim() || null,
        email: supplierForm.email.trim() || null,
        address: supplierForm.address.trim() || null,
      });
      setSupplierForm({ name: "", contact_person: "", phone: "", email: "", address: "" });
      setShowSupplier(false);
      setNotice("Supplier added.");
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to add supplier."));
    } finally {
      setSaving(false);
    }
  };

  const createPO = async (e) => {
    e.preventDefault();
    setError(""); setNotice("");
    if (!poForm.request_id || !poForm.supplier_id) { setError("Select an approved request and supplier."); return; }
    setSaving(true);
    try {
      // request_id only; backend derives items from approved request (PR #17 behavior)
      await api.post("/purchase-orders", {
        request_id: Number(poForm.request_id),
        supplier_id: Number(poForm.supplier_id),
        order_date: poForm.order_date || null,
        notes: poForm.notes?.trim() || null,
      });
      setPoForm({ request_id: "", supplier_id: "", order_date: "", notes: "" });
      setShowPO(false);
      setNotice("Purchase order created from approved request.");
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to create purchase order."));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (order, nextStatus) => {
    setError(""); setNotice("");
    try {
      await api.patch(`/purchase-orders/${order.id}/status`, { status: nextStatus });
      setNotice(`PO-${order.id} updated to ${nextStatus}.`);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update purchase order status."));
    }
  };

  const requestLabel = (r) => {
    const count = (r.items || []).length;
    return `MR-${r.id} · ${r.project_name || `Project #${r.project_id}`}${count ? ` · ${count} item(s)` : ""}`;
  };

  return (
    <div className="inventory-page">
      <section className="page-intro">
        <div>
          <h2>Procurement Management</h2>
          <p>Manage suppliers and purchase orders from approved material requests.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="add-project-btn" type="button" onClick={load} disabled={loading}><RefreshCw size={14} /> Refresh</button>
        </div>
      </section>

      {error && <p className="login-error">{error}</p>}
      {notice && <div className="dashboard-panel" style={{ padding: 12, color: "#9ae6b4" }}>{notice}</div>}

      <section className="stats-grid">
        <div className="stat-card"><div><p className="stat-title">Total Orders</p><h3>{stats.total}</h3><span className="stat-note">All purchase orders</span></div></div>
        <div className="stat-card"><div className="stat-icon orange">⏳</div><div><p className="stat-title">Open Orders</p><h3>{stats.pending}</h3><span className="stat-note">Created / confirmed</span></div></div>
        <div className="stat-card"><div className="stat-icon green">✓</div><div><p className="stat-title">Delivered</p><h3>{stats.delivered}</h3><span className="stat-note">Stock received</span></div></div>
        <div className="stat-card"><div className="stat-icon purple">🏢</div><div><p className="stat-title">Suppliers</p><h3>{stats.suppliers}</h3><span className="stat-note">Registered suppliers</span></div></div>
        <div className="stat-card"><div className="stat-icon blue">ETB</div><div><p className="stat-title">Total Order Value</p><h3>{money(stats.totalValue)}</h3><span className="stat-note">Combined PO value</span></div></div>
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div><h3>Purchase Orders</h3><p>Create POs from approved requests and track delivery status.</p></div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="alert-count">{filtered.length} orders</span>
            <button className="add-project-btn" type="button" onClick={() => setShowPO((v) => !v)} disabled={suppliers.length === 0}>
              <ShoppingCart size={14} /> New PO
            </button>
          </div>
        </div>

        {showPO && (
          <form onSubmit={createPO} className="project-form-panel" style={{ marginBottom: 16 }}>
            <div>
              <label>Approved Material Request *</label>
              <select value={poForm.request_id} onChange={(e) => setPoForm((f) => ({ ...f, request_id: e.target.value }))} required>
                <option value="">Select approved request</option>
                {approvedRequests.map((r) => <option key={r.id} value={r.id}>{requestLabel(r)}</option>)}
              </select>
            </div>
            <div>
              <label>Supplier *</label>
              <select value={poForm.supplier_id} onChange={(e) => setPoForm((f) => ({ ...f, supplier_id: e.target.value }))} required>
                <option value="">Select supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label>Order Date</label>
              <input type="date" value={poForm.order_date} onChange={(e) => setPoForm((f) => ({ ...f, order_date: e.target.value }))} />
            </div>
            <div>
              <label>Notes</label>
              <input value={poForm.notes} onChange={(e) => setPoForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional notes" />
            </div>
            <div style={{ gridColumn: "1 / -1", fontSize: 12, color: "#b7c9e8" }}>
              Items/quantities are derived from the approved request (reviewed quantities) by the backend.
            </div>
            <div>
              <button type="submit" disabled={saving}>{saving ? "Creating..." : "Create Purchase Order"}</button>
              <button type="button" onClick={() => setShowPO(false)} disabled={saving}>Cancel</button>
            </div>
          </form>
        )}

        <div className="stock-filters">
          <input type="text" placeholder="Search PO, supplier, request..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All">All Statuses</option>
            {PO_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </div>

        {loading ? <p>Loading purchase orders...</p> : (
          <div className="table-wrapper">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>PO #</th>
                  <th>Supplier</th>
                  <th>Source MR</th>
                  <th>Order Date</th>
                  <th>Amount (ETB)</th>
                  <th>Status</th>
                  <th>Update Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan="7">No purchase orders found.</td></tr>
                ) : filtered.map((o) => {
                  const next = ALLOWED[o.status] || [];
                  return (
                    <tr key={o.id}>
                      <td><strong>PO-{o.id}</strong></td>
                      <td>{o.supplier_name || "—"}</td>
                      <td>{o.request_id ? `MR-${o.request_id}` : "Manual"}</td>
                      <td>{fmtDate(o.order_date)}</td>
                      <td>{money(o.total_amount)}</td>
                      <td><span className={`status-badge ${o.status === "delivered" ? "approved" : o.status === "cancelled" ? "low" : "normal"}`}>{label(o.status)}</span></td>
                      <td>
                        {next.length === 0 ? "—" : (
                          <select defaultValue="" onChange={(e) => { if (e.target.value) { changeStatus(o, e.target.value); e.target.value = ""; } }}>
                            <option value="" disabled>Change...</option>
                            {next.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                          </select>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div><h3>Registered Suppliers</h3><p>Suppliers available for company purchase orders.</p></div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="alert-count">{suppliers.length} suppliers</span>
            <button className="add-project-btn" type="button" onClick={() => setShowSupplier((v) => !v)}><Plus size={14} /> Add Supplier</button>
          </div>
        </div>

        {showSupplier && (
          <form onSubmit={createSupplier} className="project-form-panel" style={{ marginBottom: 16 }}>
            <div><label>Supplier Name *</label><input value={supplierForm.name} onChange={(e) => setSupplierForm((f) => ({ ...f, name: e.target.value }))} required /></div>
            <div><label>Contact Person</label><input value={supplierForm.contact_person} onChange={(e) => setSupplierForm((f) => ({ ...f, contact_person: e.target.value }))} /></div>
            <div><label>Phone</label><input value={supplierForm.phone} onChange={(e) => setSupplierForm((f) => ({ ...f, phone: e.target.value }))} /></div>
            <div><label>Email</label><input type="email" value={supplierForm.email} onChange={(e) => setSupplierForm((f) => ({ ...f, email: e.target.value }))} /></div>
            <div><label>Address</label><input value={supplierForm.address} onChange={(e) => setSupplierForm((f) => ({ ...f, address: e.target.value }))} /></div>
            <div><button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Supplier"}</button><button type="button" onClick={() => setShowSupplier(false)} disabled={saving}>Cancel</button></div>
          </form>
        )}

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead><tr><th>Supplier Name</th><th>Contact Person</th><th>Phone</th><th>Email</th><th>Address</th></tr></thead>
            <tbody>
              {suppliers.length === 0 ? (
                <tr><td colSpan="5">No suppliers found.</td></tr>
              ) : suppliers.map((s) => (
                <tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.contact_person || "—"}</td><td>{s.phone || "—"}</td><td>{s.email || "—"}</td><td>{s.address || "—"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
