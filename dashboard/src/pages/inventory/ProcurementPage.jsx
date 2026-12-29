import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { getApiErrorMessage } from "../../services/api";
import {
  fetchAllPages,
  formatDate,
  getPoStatusLabel,
  toNumber,
} from "../../services/inventoryApi";

function getPoBadgeClass(status) {
  const key = String(status || "").toLowerCase();
  if (key === "delivered") return "normal";
  if (key === "confirmed") return "approved";
  if (key === "cancelled") return "cancelled";
  return "low";
}

function ProcurementPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    loadedVersion: -1,
    suppliers: [],
    purchaseOrders: [],
    error: "",
    warning: "",
  });

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      fetchAllPages("/suppliers"),
      fetchAllPages("/purchase-orders"),
    ]).then(([suppliersRes, ordersRes]) => {
      if (!active) return;

      const allFailed =
        suppliersRes.status === "rejected" && ordersRes.status === "rejected";
      if (allFailed) {
        setState({
          loadedVersion: version,
          suppliers: [],
          purchaseOrders: [],
          error: getApiErrorMessage(ordersRes.reason, "Failed to load procurement data."),
          warning: "",
        });
        return;
      }

      const warningParts = [];
      if (suppliersRes.status === "rejected") {
        warningParts.push(`suppliers (${getApiErrorMessage(suppliersRes.reason)})`);
      }
      if (ordersRes.status === "rejected") {
        warningParts.push(`purchase orders (${getApiErrorMessage(ordersRes.reason)})`);
      }

      setState({
        loadedVersion: version,
        suppliers: suppliersRes.status === "fulfilled" ? suppliersRes.value : [],
        purchaseOrders: ordersRes.status === "fulfilled" ? ordersRes.value : [],
        error: "",
        warning: warningParts.length ? `Could not load ${warningParts.join(", ")}.` : "",
      });
    });

    return () => {
      active = false;
    };
  }, [version]);

  const loading = state.loadedVersion !== version;
  const { suppliers, purchaseOrders, error, warning } = state;

  const totalValue = useMemo(
    () =>
      purchaseOrders
        .filter((order) => String(order.status || "").toLowerCase() !== "cancelled")
        .reduce((sum, order) => sum + toNumber(order.total_amount), 0),
    [purchaseOrders]
  );

  const createdCount = useMemo(
    () =>
      purchaseOrders.filter((order) => String(order.status || "").toLowerCase() === "created")
        .length,
    [purchaseOrders]
  );

  const confirmedCount = useMemo(
    () =>
      purchaseOrders.filter((order) => String(order.status || "").toLowerCase() === "confirmed")
        .length,
    [purchaseOrders]
  );

  const deliveredCount = useMemo(
    () =>
      purchaseOrders.filter((order) => String(order.status || "").toLowerCase() === "delivered")
        .length,
    [purchaseOrders]
  );

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return purchaseOrders.filter((order) => {
      const orderNumber = `PO-${order.id}`.toLowerCase();
      const orderStatus = String(order.status || "").toLowerCase();
      const matchesSearch =
        !query ||
        orderNumber.includes(query) ||
        String(order.supplier_name || "").toLowerCase().includes(query);

      const matchesStatus = status === "All" || orderStatus === status;

      return matchesSearch && matchesStatus;
    });
  }, [purchaseOrders, search, status]);

  return (
    <div className="inventory-page">
      <section className="page-intro">
        <div>
          <h2>Procurement Management</h2>
          <p>Manage suppliers and monitor purchase orders.</p>
        </div>
        <button
          type="button"
          className="inventory-refresh-btn"
          onClick={() => setVersion((v) => v + 1)}
          disabled={loading}
        >
          <RefreshCw size={14} />
          <span>{loading ? "Refreshing..." : "Refresh"}</span>
        </button>
      </section>

      {error && (
        <div className="inventory-feedback error" role="alert">
          {error}
        </div>
      )}
      {warning && !error && (
        <div className="inventory-feedback warning" role="status">
          {warning}
        </div>
      )}

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue">▧</div>
          <div>
            <p className="stat-title">Total Orders</p>
            <h3>{loading ? "—" : purchaseOrders.length.toLocaleString()}</h3>
            <span className="stat-note">All purchase orders</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon orange">◷</div>
          <div>
            <p className="stat-title">Created Orders</p>
            <h3>{loading ? "—" : createdCount.toLocaleString()}</h3>
            <span className="stat-note">Awaiting confirmation</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">✓</div>
          <div>
            <p className="stat-title">Confirmed Orders</p>
            <h3>{loading ? "—" : confirmedCount.toLocaleString()}</h3>
            <span className="stat-note">Confirmed for delivery</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">♙</div>
          <div>
            <p className="stat-title">Total Suppliers</p>
            <h3>{loading ? "—" : suppliers.length.toLocaleString()}</h3>
            <span className="stat-note">Registered suppliers</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">✓</div>
          <div>
            <p className="stat-title">Delivered Orders</p>
            <h3>{loading ? "—" : deliveredCount.toLocaleString()}</h3>
            <span className="stat-note">Successfully delivered</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">ETB</div>
          <div>
            <p className="stat-title">Active Order Value</p>
            <h3>
              {loading
                ? "—"
                : toNumber(totalValue).toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </h3>
            <span className="stat-note">Excluding cancelled orders</span>
          </div>
        </div>
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <h3>Purchase Orders</h3>
            <p>Track your procurement requests and orders.</p>
          </div>
          <span className="alert-count">{filteredOrders.length} orders</span>
        </div>

        <div className="stock-filters">
          <input
            type="text"
            placeholder="Search order number or supplier..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="All">All Statuses</option>
            <option value="created">Created</option>
            <option value="confirmed">Confirmed</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Order Number</th>
                <th>Supplier</th>
                <th>Order Date</th>
                <th>Amount (ETB)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5">Loading purchase orders...</td>
                </tr>
              ) : filteredOrders.length > 0 ? (
                filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td><strong>PO-{order.id}</strong></td>
                    <td>{order.supplier_name || "—"}</td>
                    <td>{formatDate(order.order_date)}</td>
                    <td>{toNumber(order.total_amount).toLocaleString()}</td>
                    <td>
                      <span className={`status-badge ${getPoBadgeClass(order.status)}`}>
                        {getPoStatusLabel(order.status)}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5">No matching purchase orders found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <h3>Registered Suppliers</h3>
            <p>Suppliers available for construction materials.</p>
          </div>
          <span className="alert-count">{suppliers.length} suppliers</span>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Supplier Name</th>
                <th>Contact Person</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5">Loading suppliers...</td>
                </tr>
              ) : suppliers.length > 0 ? (
                suppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td><strong>{supplier.name}</strong></td>
                    <td>{supplier.contact_person || "—"}</td>
                    <td>{supplier.phone || "—"}</td>
                    <td>{supplier.email || "—"}</td>
                    <td>{supplier.address || "—"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5">No suppliers registered yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default ProcurementPage;
