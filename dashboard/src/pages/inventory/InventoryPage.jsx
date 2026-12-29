import { useEffect, useMemo, useState } from "react";
import { Package, Layers, TriangleAlert, ClipboardList, RefreshCw } from "lucide-react";
import api, { getApiErrorMessage } from "../../services/api";
import {
  fetchAllPages,
  formatTimestamp,
  getStockBadgeClass,
  getStockStatus,
  toNumber,
} from "../../services/inventoryApi";

function InventoryPage() {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    loadedVersion: -1,
    materials: [],
    purchaseOrders: [],
    operations: null,
    error: "",
    warning: "",
  });

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      fetchAllPages("/materials"),
      fetchAllPages("/purchase-orders"),
      api.get("/dashboard/operations"),
    ]).then(([materialsRes, ordersRes, operationsRes]) => {
      if (!active) return;

      const failed = [materialsRes, ordersRes, operationsRes].filter(
        (res) => res.status === "rejected"
      );
      const allFailed = failed.length === 3;

      if (allFailed) {
        setState({
          loadedVersion: version,
          materials: [],
          purchaseOrders: [],
          operations: null,
          error: getApiErrorMessage(materialsRes.reason, "Failed to load inventory data."),
          warning: "",
        });
        return;
      }

      const warningParts = [];
      if (materialsRes.status === "rejected") {
        warningParts.push(`materials (${getApiErrorMessage(materialsRes.reason)})`);
      }
      if (ordersRes.status === "rejected") {
        warningParts.push(`purchase orders (${getApiErrorMessage(ordersRes.reason)})`);
      }
      if (operationsRes.status === "rejected") {
        warningParts.push(`operations feed (${getApiErrorMessage(operationsRes.reason)})`);
      }

      setState({
        loadedVersion: version,
        materials: materialsRes.status === "fulfilled" ? materialsRes.value : [],
        purchaseOrders: ordersRes.status === "fulfilled" ? ordersRes.value : [],
        operations:
          operationsRes.status === "fulfilled"
            ? operationsRes.value?.data?.data || null
            : null,
        error: "",
        warning: warningParts.length ? `Could not load ${warningParts.join(", ")}.` : "",
      });
    });

    return () => {
      active = false;
    };
  }, [version]);

  const loading = state.loadedVersion !== version;
  const { materials, purchaseOrders, operations, error, warning } = state;

  const lowStockMaterials = useMemo(
    () =>
      materials.filter(
        (material) => toNumber(material.quantity_in_stock) <= toNumber(material.reorder_level)
      ),
    [materials]
  );

  const totalStock = useMemo(
    () => materials.reduce((sum, material) => sum + toNumber(material.quantity_in_stock), 0),
    [materials]
  );

  const pendingOrders = useMemo(
    () =>
      purchaseOrders.filter((order) =>
        ["created", "confirmed"].includes(String(order.status || "").toLowerCase())
      ).length,
    [purchaseOrders]
  );

  const recentActivities = useMemo(() => {
    const movements = Array.isArray(operations?.recent_stock_movements)
      ? operations.recent_stock_movements.map((mov) => {
          const movementType = String(mov.movement_type || "").toLowerCase();
          const label =
            movementType === "in"
              ? "stock received"
              : movementType === "out"
                ? "stock issued"
                : movementType === "transfer"
                  ? "stock transferred"
                  : "stock adjusted";
          const unit = mov.unit ? ` ${mov.unit}` : "";
          const routeDetail =
            mov.from_project_name && mov.to_project_name
              ? ` (${mov.from_project_name} → ${mov.to_project_name})`
              : mov.to_project_name
                ? ` (${mov.to_project_name})`
                : mov.from_project_name
                  ? ` (${mov.from_project_name})`
                  : "";
          return {
            id: `mov-${mov.id}`,
            title: `${mov.material_name || `Material #${mov.material_id}`} ${label}`,
            detail: `${toNumber(mov.quantity).toLocaleString()}${unit}${routeDetail}${mov.reference ? ` · ${mov.reference}` : ""}`,
            timestamp: mov.occurred_at,
            type: movementType === "in" ? "in" : movementType === "out" ? "out" : "order",
          };
        })
      : [];

    const pendingRequests = Array.isArray(operations?.pending_material_requests)
      ? operations.pending_material_requests.map((req) => ({
          id: `mr-${req.id}`,
          title: `Material request MR-${req.id} pending`,
          detail: `${req.project_name || `Project #${req.project_id}`}${req.requester_name ? ` · requested by ${req.requester_name}` : ""}`,
          timestamp: req.created_at,
          type: "order",
        }))
      : [];

    return [...movements, ...pendingRequests]
      .sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")))
      .slice(0, 10);
  }, [operations]);

  const inventoryStats = [
    {
      title: "Total Materials",
      value: loading ? "—" : materials.length.toLocaleString(),
      note: "Registered catalog materials",
      icon: Package,
      color: "blue",
    },
    {
      title: "Available Stock",
      value: loading ? "—" : totalStock.toLocaleString(),
      note: "Combined units across materials",
      icon: Layers,
      color: "green",
    },
    {
      title: "Low Stock Items",
      value: loading ? "—" : lowStockMaterials.length.toLocaleString(),
      note: "At or below reorder level",
      icon: TriangleAlert,
      color: "orange",
    },
    {
      title: "Open Purchase Orders",
      value: loading ? "—" : pendingOrders.toLocaleString(),
      note: "Created or confirmed orders",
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
        {inventoryStats.map((stat) => (
          <div className="stat-card" key={stat.title}>
            <div className={`stat-icon ${stat.color}`}>
              <stat.icon size={24} />
            </div>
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
              {loading ? (
                <tr>
                  <td colSpan="5">Loading inventory...</td>
                </tr>
              ) : lowStockMaterials.length > 0 ? (
                lowStockMaterials.map((material) => {
                  const status = getStockStatus(material);
                  return (
                    <tr key={material.id}>
                      <td><strong>{material.name}</strong></td>
                      <td>{material.category}</td>
                      <td>{toNumber(material.quantity_in_stock).toLocaleString()} {material.unit}</td>
                      <td>{toNumber(material.reorder_level).toLocaleString()} {material.unit}</td>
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
            <p>Latest inventory movements and pending material requests</p>
          </div>
        </div>

        <div className="activity-list">
          {loading ? (
            <p className="inventory-empty">Loading recent activity...</p>
          ) : recentActivities.length > 0 ? (
            recentActivities.map((activity) => (
              <div className="activity-item" key={activity.id}>
                <div className={`activity-icon ${activity.type}`}>
                  {activity.type === "in" ? "↓" : activity.type === "out" ? "↑" : "▧"}
                </div>
                <div className="activity-details">
                  <strong>{activity.title}</strong>
                  <p>{activity.detail}</p>
                </div>
                <span className="activity-time">{formatTimestamp(activity.timestamp)}</span>
              </div>
            ))
          ) : (
            <p className="inventory-empty">No recent inventory activity recorded yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}

export default InventoryPage;
