import { useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  FolderKanban,
  Lock,
  MessageSquare,
  Package,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';

function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_META = {
  Pending: {
    className: 'wcims-badge-pending',
    Icon: Clock,
  },
  Approved: {
    className: 'wcims-badge-approved',
    Icon: Check,
  },
  Rejected: {
    className: 'wcims-badge-rejected',
    Icon: X,
  },
};

/**
 * Displays an individual material request, its line items, and enforces:
 * - Pending-only approvals with optional decision comment
 * - Final State Immutability (locked audit trail once Approved or Rejected)
 * - Restricted Self-Approval (prevents requester from deciding their own request)
 */
export default function RequestCard({ request, currentUser, onDecideRequest }) {
  const [comment, setComment] = useState('');
  const [actionError, setActionError] = useState('');

  const isPending = request.status === 'Pending';
  const isOwnRequest = request.requester_id === currentUser.id;
  const canDecide = isPending && currentUser.canApprove && !isOwnRequest;

  const statusMeta = STATUS_META[request.status] || STATUS_META.Pending;
  const StatusIcon = statusMeta.Icon;

  const handleDecision = (decision) => {
    setActionError('');
    try {
      onDecideRequest(request.id, decision, comment);
      setComment('');
    } catch (err) {
      setActionError(err.message || 'Unable to process decision.');
    }
  };

  return (
    <article
      className={`wcims-request-card ${!isPending ? 'wcims-request-locked' : ''}`}
      aria-label={`Material request ${request.id}`}
    >
      <div className="wcims-request-top">
        <div className="wcims-request-id-group">
          <span className="wcims-request-id">{request.id}</span>
          <span className={`wcims-badge ${statusMeta.className}`}>
            <StatusIcon size={13} />
            <span>{request.status}</span>
          </span>
        </div>

        <div className="wcims-request-meta">
          <span className="wcims-meta-item" title="Project">
            <FolderKanban size={14} />
            <span>{request.project_name}</span>
          </span>
          <span className="wcims-meta-item" title="Submitted by">
            <User size={14} />
            <span>
              {request.requester_name} ({request.requester_role})
              {isOwnRequest && <em className="wcims-you-tag"> · You</em>}
            </span>
          </span>
          <span className="wcims-meta-item" title="Submitted timestamp">
            <Calendar size={14} />
            <span>{formatTimestamp(request.created_at)}</span>
          </span>
        </div>
      </div>

      <p className="wcims-request-description">{request.description}</p>

      <div className="wcims-items-table-wrap">
        <div className="wcims-items-table-title">
          <Package size={14} />
          <span>Requested Materials ({request.items.length})</span>
        </div>
        <table className="wcims-items-table">
          <thead>
            <tr>
              <th>Material</th>
              <th className="wcims-col-num">Quantity</th>
              <th>Unit</th>
            </tr>
          </thead>
          <tbody>
            {request.items.map((item) => (
              <tr key={item.id}>
                <td>{item.materialName}</td>
                <td className="wcims-col-num">{item.quantity}</td>
                <td>{item.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pending request workflow controls or notices */}
      {isPending ? (
        <div className="wcims-decision-box">
          {isOwnRequest ? (
            <div className="wcims-notice wcims-notice-warning" role="note">
              <ShieldAlert size={16} />
              <div>
                <strong>Restricted Self-Approval:</strong> You cannot approve or reject your
                own material request. Switch to another manager account to review it.
              </div>
            </div>
          ) : !currentUser.canApprove ? (
            <div className="wcims-notice wcims-notice-info" role="note">
              <Clock size={16} />
              <div>
                <strong>Pending Manager Review:</strong> Only authorized managers can approve
                or reject material requests.
              </div>
            </div>
          ) : (
            <div className="wcims-approval-controls">
              <div className="wcims-comment-wrap">
                <label className="sr-only" htmlFor={`comment-${request.id}`}>
                  Decision comment for {request.id}
                </label>
                <input
                  id={`comment-${request.id}`}
                  type="text"
                  className="wcims-input"
                  placeholder="Optional decision comment (e.g., Approved for Phase 1 pour)..."
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (actionError) setActionError('');
                  }}
                />
              </div>

              <div className="wcims-action-buttons">
                <button
                  type="button"
                  className="wcims-btn wcims-btn-approve"
                  onClick={() => handleDecision('Approved')}
                  disabled={!canDecide}
                >
                  <Check size={15} />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  className="wcims-btn wcims-btn-reject"
                  onClick={() => handleDecision('Rejected')}
                  disabled={!canDecide}
                >
                  <X size={15} />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          )}

          {actionError && (
            <div className="wcims-alert wcims-alert-error" role="alert">
              <span>{actionError}</span>
            </div>
          )}
        </div>
      ) : (
        /* Final State Immutability: permanently locked audit trail */
        <div
          className={`wcims-audit-trail ${
            request.status === 'Approved'
              ? 'wcims-audit-approved'
              : 'wcims-audit-rejected'
          }`}
          aria-label="Decision audit trail"
        >
          <div className="wcims-audit-header">
            <Lock size={14} />
            <span>
              Decision Finalized ({request.status}) — Record Permanently Locked
            </span>
          </div>
          <div className="wcims-audit-details">
            <span>
              <strong>Decided by:</strong> {request.decided_by_name || request.decided_by}
            </span>
            <span>
              <strong>Decided at:</strong> {formatTimestamp(request.decided_at)}
            </span>
          </div>
          {request.comment && (
            <div className="wcims-audit-comment">
              <MessageSquare size={14} />
              <span>{request.comment}</span>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
