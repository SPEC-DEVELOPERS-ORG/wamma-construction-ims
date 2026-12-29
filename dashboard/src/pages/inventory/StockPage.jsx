import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { getApiErrorMessage } from "../../services/api";
import {
  fetchAllPages,
  formatCurrency,
  getStockBadgeClass,
  getStockStatus,
  toNumber,
} from "../../services/inventoryApi";

function StockPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [stockFilter, setStockFilter] = useState("All");
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    loadedVersion: -1,
    materials: [],
    error: "",
  });

  useEffect(() => {
    let active = true;

    fetchAllPages("/materials")
      .then((materials) => {
        if (active) {
          setState({ loadedVersion: version, materials, error: "" });
        }
      })
      .catch((err) => {
        if (active) {
          setState({
            loadedVersion: version,
            materials: [],
            error: getApiErrorMessage(err, "Failed to load materials."),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [version]);

  const loading = state.loadedVersion !== version;
  const { materials, error } = state;

  const categories = useMemo(
    () => [
      "All",
      ...new Set(materials.map((material) => material.category).filter(Boolean)),
    ],
    [materials]
  );

  const lowStockCount = useMemo(
    () =>
      materials.filter(
        (material) => toNumber(material.quantity_in_stock) <= toNumber(material.reorder_level)
      ).length,
    [materials]
  );

  const totalQuantity = useMemo(
    () => materials.reduce((sum, material) => sum + toNumber(material.quantity_in_stock), 0),
    [materials]
  );

  const totalValue = useMemo(
    () =>
      materials.reduce(
        (sum, material) =>
          sum + toNumber(material.quantity_in_stock) * toNumber(material.unit_cost),
        0
      ),
    [materials]
  );

  const filteredMaterials = useMemo(() => {
    const query = search.trim().toLowerCase();
    return materials.filter((material) => {
      const matchesSearch =
        !query ||
        String(material.name || "").toLowerCase().includes(query) ||
        String(material.sku || "").toLowerCase().includes(query) ||
        String(material.supplier_name || "").toLowerCase().includes(query);

      const matchesCategory = category === "All" || material.category === category;
      const status = getStockStatus(material);
      const matchesStock = stockFilter === "All" || status === stockFilter;

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [materials, search, category, stockFilter]);

  return (
    <div className="inventory-page">
      <section className="page-intro">
        <div>
          <h2>Stock Management</h2>
          <p>View and monitor your construction material inventory.</p>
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

      <section className="stats-grid">
        <div className="stat-card">
          <p>Total Materials</p>
          <h3>{loading ? "—" : materials.length.toLocaleString()}</h3>
        </div>
        <div className="stat-card">
          <p>Total Stock Units</p>
          <h3>{loading ? "—" : totalQuantity.toLocaleString()}</h3>
        </div>
        <div className="stat-card">
          <p>Low Stock Items</p>
          <h3>{loading ? "—" : lowStockCount.toLocaleString()}</h3>
        </div>
        <div className="stat-card">
          <p>Estimated Stock Value</p>
          <h3>{loading ? "—" : formatCurrency(totalValue)}</h3>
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
            placeholder="Search by material name, SKU, or supplier..."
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
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Material</th>
                <th>Category</th>
                <th>Supplier</th>
                <th>Available Stock</th>
                <th>Reorder Level</th>
                <th>Unit Cost (ETB)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8">Loading materials...</td>
                </tr>
              ) : filteredMaterials.length > 0 ? (
                filteredMaterials.map((material) => {
                  const status = getStockStatus(material);

                  return (
                    <tr key={material.id}>
                      <td>{material.sku}</td>
                      <td><strong>{material.name}</strong></td>
                      <td>{material.category}</td>
                      <td>{material.supplier_name || "—"}</td>
                      <td>{toNumber(material.quantity_in_stock).toLocaleString()} {material.unit}</td>
                      <td>{toNumber(material.reorder_level).toLocaleString()}</td>
                      <td>{toNumber(material.unit_cost).toLocaleString()}</td>
                      <td>
                        <span className={`status-badge ${getStockBadgeClass(status)}`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8">No matching materials found.</td>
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
