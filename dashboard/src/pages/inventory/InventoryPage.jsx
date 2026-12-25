import { Package, Layers, TriangleAlert, ClipboardList } from "lucide-react";
const materials = [
  { id: 1, name: "Cement", category: "Building Materials", quantity: 45, minimum: 100, unit: "Bags" },
  { id: 2, name: "Steel Rods", category: "Structural Materials", quantity: 25, minimum: 80, unit: "Pieces" },
  { id: 3, name: "Paint", category: "Finishing Materials", quantity: 18, minimum: 50, unit: "Liters" },
  { id: 4, name: "Ceramic Tiles", category: "Finishing Materials", quantity: 30, minimum: 40, unit: "Boxes" },
];

const recentActivities = [
  { title: "Cement stock received", detail: "100 bags added to inventory", time: "Today, 09:30 AM", type: "in" },
  { title: "Steel rods issued", detail: "20 pieces issued to Project A", time: "Today, 10:15 AM", type: "out" },
  { title: "Purchase order submitted", detail: "PO-2026-008 awaiting approval", time: "Yesterday", type: "order" },
];

const pendingOrders = 8;

function InventoryPage() {
  const lowStockMaterials = materials.filter(
    (material) => material.quantity <= material.minimum
  );

  const totalStock = materials.reduce(
    (sum, material) => sum + material.quantity,
    0
  );

  const inventoryStats = [
    {
      title: "Total Materials",
      value: materials.length,
      note: "Registered sample materials",
      icon:Package,
      color: "blue",
    },
    {
      title: "Available Stock",
      value: totalStock.toLocaleString(),
      note: "Combined units (different measures)",
      icon: Layers,
      color: "green",
    },
    {
      title: "Low Stock Items",
      value: lowStockMaterials.length,
      note: "Require attention",
      icon: TriangleAlert,
      color: "orange",
    },
    {
      title: "Pending Orders",
      value: pendingOrders,
      note: "Sample orders awaiting delivery",
      icon: ClipboardList,
      color: "purple",
    },
  ];

  return (
    <div className="inventory-page">
      <section className="page-intro">
        <div>
          <h2>Inventory Overview</h2>
          <p>Monitor your construction materials and stock activities.</p>
        </div>
        <span className="demo-label">DEMO DATA</span>
      </section>

      <section className="stats-grid">
        {inventoryStats.map((stat) => (
          <div className="stat-card" key={stat.title}>
            <div className={`stat-icon ${stat.color}`}><stat.icon size={24} /></div>
            <div>
              <p className="stat-title">{stat.title}</p>
              <h3>{stat.value}</h3>
              <span className="stat-note">{stat.note}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <h3>Low Stock Materials</h3>
            <p>Materials that need restocking</p>
          </div>
          <span className="alert-count">
            {lowStockMaterials.length} items
          </span>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>Material</th>
                <th>Category</th>
                <th>Available</th>
                <th>Minimum Level</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {lowStockMaterials.length > 0 ? (
                lowStockMaterials.map((material) => (
                  <tr key={material.id}>
                    <td><strong>{material.name}</strong></td>
                    <td>{material.category}</td>
                    <td>{material.quantity} {material.unit}</td>
                    <td>{material.minimum} {material.unit}</td>
                    <td>
                      <span className="status-badge low">Low Stock</span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5">No low-stock materials found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dashboard-panel activity-panel">
        <div className="panel-heading">
          <div>
            <h3>Recent Activities</h3>
            <p>Latest inventory and procurement updates</p>
          </div>
        </div>

        <div className="activity-list">
          {recentActivities.map((activity, index) => (
            <div className="activity-item" key={index}>
              <div className={`activity-icon ${activity.type}`}>
                {activity.type === "in"
                  ? "↓"
                  : activity.type === "out"
                    ? "↑"
                    : "▧"}
              </div>
              <div className="activity-details">
                <strong>{activity.title}</strong>
                <p>{activity.detail}</p>
              </div>
              <span className="activity-time">{activity.time}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default InventoryPage;
