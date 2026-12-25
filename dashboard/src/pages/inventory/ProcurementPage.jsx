
import { useState } from "react";

const suppliers = [
  { id: 1, name: "Jimma Building Materials", contact: "Abebe Mohammed", phone: "0912345678", email: "jimma@example.com" },
  { id: 2, name: "Ethiopian Steel Supply", contact: "Dawit Bekele", phone: "0923456789", email: "steel@example.com" },
  { id: 3, name: "Prime Construction Suppliers", contact: "Hana Tadesse", phone: "0934567890", email: "prime@example.com" },
];

const purchaseOrders = [
  { id: 1, orderNumber: "PO-2026-001", supplier: "Jimma Building Materials", date: "2026-12-10", amount: 85000, status: "Pending" },
  { id: 2, orderNumber: "PO-2026-002", supplier: "Ethiopian Steel Supply", date: "2026-12-11", amount: 120000, status: "Approved" },
  { id: 3, orderNumber: "PO-2026-003", supplier: "Prime Construction Suppliers", date: "2026-12-12", amount: 45000, status: "Delivered" },
  { id: 4, orderNumber: "PO-2026-004", supplier: "Jimma Building Materials", date: "2026-12-13", amount: 65000, status: "Pending" },
];

function ProcurementPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");

  const totalValue = purchaseOrders.reduce(
    (sum, order) => sum + order.amount,
    0
  );

  const pendingCount = purchaseOrders.filter(
    (order) => order.status === "Pending"
  ).length;

  const approvedCount = purchaseOrders.filter(
    (order) => order.status === "Approved"
  ).length;

  const deliveredCount = purchaseOrders.filter(
    (order) => order.status === "Delivered"
  ).length;

  const filteredOrders = purchaseOrders.filter((order) => {
    const matchesSearch =
      order.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      order.supplier.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      status === "All" || order.status === status;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="inventory-page">
      <section className="page-intro">
        <div>
          <h2>Procurement Management</h2>
          <p>Manage suppliers and monitor purchase orders.</p>
        </div>
        <span className="demo-label">DEMO DATA</span>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue">▧</div>
          <div>
            <p className="stat-title">Total Orders</p>
            <h3>{purchaseOrders.length}</h3>
            <span className="stat-note">All purchase orders</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon orange">◷</div>
          <div>
            <p className="stat-title">Pending Orders</p>
            <h3>{pendingCount}</h3>
            <span className="stat-note">Awaiting approval</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">✓</div>
          <div>
            <p className="stat-title">Approved Orders</p>
            <h3>{approvedCount}</h3>
            <span className="stat-note">Approved for purchasing</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">♙</div>
          <div>
            <p className="stat-title">Total Suppliers</p>
            <h3>{suppliers.length}</h3>
            <span className="stat-note">Registered suppliers</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon blue">✓</div>
          <div>
            <p className="stat-title">Delivered Orders</p>
            <h3>{deliveredCount}</h3>
            <span className="stat-note">Successfully delivered</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green">ETB</div>
          <div>
            <p className="stat-title">Total Order Value</p>
            <h3>{totalValue.toLocaleString()}</h3>
            <span className="stat-note">Combined order value</span>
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
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Delivered">Delivered</option>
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
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td><strong>{order.orderNumber}</strong></td>
                    <td>{order.supplier}</td>
                    <td>{order.date}</td>
                    <td>{order.amount.toLocaleString()}</td>
                    <td>
                      <span className={`status-badge ${
                        order.status === "Delivered"
                          ? "normal"
                          : order.status === "Approved"
                            ? "approved"
                            : "low"
                      }`}>
                        {order.status}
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
              </tr>
            </thead>
            <tbody>
              {suppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td><strong>{supplier.name}</strong></td>
                  <td>{supplier.contact}</td>
                  <td>{supplier.phone}</td>
                  <td>{supplier.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default ProcurementPage;
