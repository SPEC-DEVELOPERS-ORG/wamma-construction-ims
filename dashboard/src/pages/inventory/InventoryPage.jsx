import { Link } from 'react-router-dom';
import { Layers, Package, TriangleAlert, ClipboardList, ArrowRight } from 'lucide-react';
import { useAdmin } from '../../hooks/useAdmin';

function InventoryPage() {
  const { materials, movements, purchaseOrders, metrics } = useAdmin();
  const lowStock = materials.filter((m) => m.quantity <= m.reorderLevel);
  const pendingOrders = purchaseOrders.filter((po) => po.rawStatus === 'created').length;

  return (
    <div className="adm-page">
      <section className="adm-kpi-grid">
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon blue"><Package size={20} /></div>
          <div>
            <span>Total Materials</span>
            <strong>{materials.length}</strong>
            <small>Tracked SKUs</small>
          </div>
        </article>
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon green"><Layers size={20} /></div>
          <div>
            <span>Total Stock Value</span>
            <strong className="adm-kpi-sm">ETB {metrics.inventoryValue.toLocaleString()}</strong>
            <small>Live valuation</small>
          </div>
        </article>
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon amber"><TriangleAlert size={20} /></div>
          <div>
            <span>Low / Out of Stock</span>
            <strong>{lowStock.length}</strong>
            <small>Require restocking</small>
          </div>
        </article>
        <article className="adm-kpi-card">
          <div className="adm-kpi-icon teal"><ClipboardList size={20} /></div>
          <div>
            <span>New Orders</span>
            <strong>{pendingOrders}</strong>
            <small>Status: created</small>
          </div>
        </article>
      </section>

      <section className="adm-card">
        <div className="adm-panel-head">
          <div>
            <h3>Low Stock Materials</h3>
            <p>Materials at or below minimum reorder threshold</p>
          </div>
          <Link to="/inventory/stock" className="adm-btn adm-btn-primary adm-btn-sm">
            Manage Stock <ArrowRight size={14} />
          </Link>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Material</th>
                <th>Category</th>
                <th>Supplier</th>
                <th>Available</th>
                <th>Minimum</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {lowStock.length === 0 ? (
                <tr><td colSpan="7">All stock levels are healthy.</td></tr>
              ) : (
                lowStock.map((m) => (
                  <tr key={m.id}>
                    <td><code>{m.sku}</code></td>
                    <td><strong>{m.name}</strong></td>
                    <td>{m.category}</td>
                    <td>{m.supplier}</td>
                    <td>{m.quantity} {m.unit}</td>
                    <td>{m.reorderLevel} {m.unit}</td>
                    <td>
                      <span className={`adm-badge ${m.quantity <= 0 ? 'adm-badge-red' : 'adm-badge-amber'}`}>
                        {m.quantity <= 0 ? 'Out of Stock' : 'Low Stock'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-card">
        <div className="adm-panel-head">
          <div>
            <h3>Recent Stock Movements</h3>
            <p>Latest Stock In, Stock Out, and Transfer records</p>
          </div>
        </div>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Material</th>
                <th>Quantity</th>
                <th>Warehouse</th>
                <th>Reference</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {movements.length === 0 ? (
                <tr><td colSpan="6">No stock movements recorded yet.</td></tr>
              ) : (
                movements.map((mv) => (
                <tr key={mv.id}>
                  <td>
                    <span className={`adm-badge ${mv.rawType === 'in' ? 'adm-badge-green' : mv.rawType === 'out' ? 'adm-badge-amber' : 'adm-badge-blue'}`}>
                      {mv.type}
                    </span>
                  </td>
                  <td><strong>{mv.materialName}</strong></td>
                  <td>{mv.quantity}</td>
                  <td>{mv.warehouse}</td>
                  <td><code>{mv.reference}</code></td>
                  <td>{mv.performedBy}</td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default InventoryPage;
