
import { useState } from "react";

const sampleMaterials = [
  { id: 1, sku: "MAT-001", name: "Cement", category: "Building Materials", quantity: 45, unit: "Bags", reorderLevel: 100, unitCost: 850 },
  { id: 2, sku: "MAT-002", name: "Steel Rods", category: "Structural Materials", quantity: 250, unit: "Pieces", reorderLevel: 80, unitCost: 1200 },
  { id: 3, sku: "MAT-003", name: "Paint", category: "Finishing Materials", quantity: 18, unit: "Liters", reorderLevel: 50, unitCost: 650 },
  { id: 4, sku: "MAT-004", name: "Ceramic Tiles", category: "Finishing Materials", quantity: 120, unit: "Boxes", reorderLevel: 40, unitCost: 950 },
  { id: 5, sku: "MAT-005", name: "Sand", category: "Building Materials", quantity: 300, unit: "Cubic meters", reorderLevel: 100, unitCost: 700 },
];

function StockPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [stockFilter, setStockFilter] = useState("All");

  const categories = [
    "All",
    ...new Set(sampleMaterials.map((material) => material.category)),
  ];

  const lowStockCount = sampleMaterials.filter(
    (material) => material.quantity <= material.reorderLevel
  ).length;

  const totalQuantity = sampleMaterials.reduce(
    (sum, material) => sum + material.quantity,
    0
  );

  const totalValue = sampleMaterials.reduce(
    (sum, material) => sum + material.quantity * material.unitCost,
    0
  );

  const filteredMaterials = sampleMaterials.filter((material) => {
    const matchesSearch =
      material.name.toLowerCase().includes(search.toLowerCase()) ||
      material.sku.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      category === "All" || material.category === category;

    const isLow = material.quantity <= material.reorderLevel;
    const matchesStock =
      stockFilter === "All" ||
      (stockFilter === "Low Stock" && isLow) ||
      (stockFilter === "In Stock" && !isLow);

    return matchesSearch && matchesCategory && matchesStock;
  });

  return (
    <div className="inventory-page">
      <section className="page-intro">
        <div>
          <h2>Stock Management</h2>
          <p>View and monitor your construction material inventory.</p>
        </div>
        <span className="demo-label">DEMO DATA</span>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <p>Total Materials</p>
          <h3>{sampleMaterials.length}</h3>
        </div>
        <div className="stat-card">
          <p>Total Stock Units</p>
          <h3>{totalQuantity.toLocaleString()}</h3>
        </div>
        <div className="stat-card">
          <p>Low Stock Items</p>
          <h3>{lowStockCount}</h3>
        </div>
        <div className="stat-card">
          <p>Estimated Stock Value</p>
          <h3>ETB {totalValue.toLocaleString()}</h3>
        </div>
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <h3>Material Inventory</h3>
            <p>Search, filter and monitor available materials.</p>
          </div>
          <span className="alert-count">
            {filteredMaterials.length} materials
          </span>
        </div>

        <div className="stock-filters">
          <input
            type="text"
            placeholder="Search by material name or SKU..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item === "All" ? "All Categories" : item}
              </option>
            ))}
          </select>

          <select value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}>
            <option value="All">All Stock Status</option>
            <option value="Low Stock">Low Stock</option>
            <option value="In Stock">In Stock</option>
          </select>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Material</th>
                <th>Category</th>
                <th>Available Stock</th>
                <th>Reorder Level</th>
                <th>Unit Cost (ETB)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredMaterials.length > 0 ? (
                filteredMaterials.map((material) => {
                  const isLow = material.quantity <= material.reorderLevel;

                  return (
                    <tr key={material.id}>
                      <td>{material.sku}</td>
                      <td><strong>{material.name}</strong></td>
                      <td>{material.category}</td>
                      <td>{material.quantity} {material.unit}</td>
                      <td>{material.reorderLevel}</td>
                      <td>{material.unitCost.toLocaleString()}</td>
                      <td>
                        <span className={`status-badge ${isLow ? "low" : "normal"}`}>
                          {isLow ? "Low Stock" : "In Stock"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7">No matching materials found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default StockPage;
