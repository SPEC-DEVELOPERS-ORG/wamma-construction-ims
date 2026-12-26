import { useMemo, useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { ROLE_LABELS, titleCase } from '../../data/constants';
import { getApiErrorMessage } from '../../services/api';
import { useAdmin } from '../../hooks/useAdmin';

const TABS = ['all', 'pending', 'approved', 'rejected'];

function MaterialRequestsPage() {
  const { requests, decideRequest, role, addToast } = useAdmin();
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [comments, setComments] = useState({});
  const [busyId, setBusyId] = useState(null);

  const canApprove = ['administrator', 'project_manager', 'department_manager'].includes(role);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.rawStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        String(r.id).toLowerCase().includes(q) ||
        (r.project || '').toLowerCase().includes(q) ||
        (r.requester || '').toLowerCase().includes(q) ||
        (r.itemsSummary || '').toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, search]);

  const handleDecision = async (req, decision) => {
    setBusyId(req.id);
    try {
      await decideRequest(req.id, decision, comments[req.id] || '');
    } catch (err) {
      addToast(getApiErrorMessage(err, 'Unable to update request.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-toolbar">
        <div className="adm-toolbar-left">
          <input
            type="search"
            className="adm-input"
            placeholder="Search request ID, project, requester..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="adm-tabs">
            {TABS.map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-tab ${statusFilter === st ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {titleCase(st)} ({st === 'all' ? requests.length : requests.filter((r) => r.rawStatus === st).length})
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="adm-stack">
        {filtered.length === 0 ? (
          <div className="adm-card" style={{ padding: 24, color: '#64748b' }}>
            No material requests match this filter.
          </div>
        ) : (
          filtered.map((req) => {
            const isPending = req.rawStatus === 'pending';
            const roleLabel = ROLE_LABELS[req.role] || titleCase(req.role);
            return (
              <article className="adm-card" key={req.id}>
                <div className="adm-req-top">
                  <div>
                    <div className="adm-req-id-row">
                      <code>{req.id}</code>
                      <span className="adm-badge adm-badge-blue">{req.priority}</span>
                      <span
                        className={`adm-badge ${
                          req.rawStatus === 'approved'
                            ? 'adm-badge-green'
                            : req.rawStatus === 'rejected'
                              ? 'adm-badge-red'
                              : 'adm-badge-amber'
                        }`}
                      >
                        {titleCase(req.rawStatus)}
                      </span>
                    </div>
                    <h3>{req.project}</h3>
                    <p className="adm-muted">
                      Requested by <strong>{req.requester}</strong> ({roleLabel}) · Est.{' '}
                      <strong>ETB {Number(req.estimatedCost).toLocaleString()}</strong>
                    </p>
                  </div>
                </div>

                <p className="adm-req-desc">{req.description}</p>
                <div className="adm-req-items">
                  <strong>Items:</strong> {req.itemsSummary}
                </div>

                {isPending ? (
                  canApprove ? (
                    <div className="adm-decision-bar">
                      <input
                        className="adm-input"
                        placeholder="Optional review comment..."
                        value={comments[req.id] || ''}
                        onChange={(e) => setComments({ ...comments, [req.id]: e.target.value })}
                      />
                      <div className="adm-row-btns">
                        <button
                          type="button"
                          className="adm-btn adm-btn-success"
                          disabled={busyId === req.id}
                          onClick={() => handleDecision(req, 'approved')}
                        >
                          <Check size={15} /> Approve
                        </button>
                        <button
                          type="button"
                          className="adm-btn adm-btn-danger"
                          disabled={busyId === req.id}
                          onClick={() => handleDecision(req, 'rejected')}
                        >
                          <X size={15} /> Reject
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="adm-lock-banner">
                      <Lock size={14} />
                      <div>
                        <strong>Awaiting Approval</strong>
                        <span>Only administrators, project managers, and department managers can decide.</span>
                      </div>
                    </div>
                  )
                ) : (
                  <div className={`adm-lock-banner ${req.rawStatus === 'approved' ? 'is-ok' : 'is-no'}`}>
                    <Lock size={14} />
                    <div>
                      <strong>{titleCase(req.rawStatus)} — Permanently Locked (BR-08)</strong>
                      <span>
                        By {req.decidedBy} {req.comment ? `· “${req.comment}”` : ''}
                      </span>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

export default MaterialRequestsPage;
