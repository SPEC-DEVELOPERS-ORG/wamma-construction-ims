import { useMemo, useState } from 'react';
import { FileSearch, ShieldCheck } from 'lucide-react';
import { useApp } from '../hooks/useApp';
import { formatTimestamp } from '../services/requestService';

const CATEGORIES = ['All', 'Requests', 'Projects', 'Inventory', 'Procurement', 'Auth', 'Settings'];

export default function AuditLogPage() {
  const { auditLogs, activeCompany, activeCompanyId } = useApp();
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (category !== 'All' && log.category !== category) return false;
      if (!q) return true;
      return (
        String(log.action || '').toLowerCase().includes(q) ||
        String(log.actor || '').toLowerCase().includes(q) ||
        String(log.target || '').toLowerCase().includes(q) ||
        String(log.detail || '').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, category, search]);

  return (
    <div className="wcims-stack-lg">
      <div className="wcims-card wcims-page-toolbar">
        <div className="wcims-toolbar-left">
          <div className="wcims-search-box">
            <FileSearch size={15} className="wcims-search-icon" />
            <input
              type="search"
              className="wcims-input wcims-search-input"
              placeholder="Search actor, action, target..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="wcims-filter-pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`wcims-filter-tab wcims-filter-tab-sm ${
                  category === cat ? 'is-active' : ''
                }`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <span className="wcims-tenant-pill">
          <ShieldCheck size={14} /> {filtered.length} records ·{' '}
          {activeCompany?.company_code || activeCompanyId || 'Workspace'}
        </span>
      </div>

      <section className="wcims-card">
        {filtered.length === 0 ? (
          <div className="wcims-empty-state">No audit events match your filter.</div>
        ) : (
          <div className="wcims-table-scroll">
            <table className="wcims-data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Category</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Actor</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id}>
                    <td>{formatTimestamp(log.timestamp)}</td>
                    <td>
                      <span className="wcims-category-pill">{log.category}</span>
                    </td>
                    <td>
                      <strong>{log.action}</strong>
                    </td>
                    <td>
                      <code className="wcims-code-id">{log.target}</code>
                    </td>
                    <td>{log.actor}</td>
                    <td>{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
