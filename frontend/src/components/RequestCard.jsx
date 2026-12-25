import { useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Check,
  Clock,
  Eye,
  FolderKanban,
  Lock,
  MessageSquare,
  Package,
  ShieldAlert,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  formatDate,
  formatTimestamp,
  getRequestEstimatedValue,
} from '../services/requestService';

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

export default function RequestCard({
  request,
  currentUser,
  onDecideRequest,
  onDeleteRequest,
  onViewDetail,
}) {
  const [comment, setComment] = useState('');
  const [actionError, setActionError] = useState('');

  const isPending = request.status === 'Pending';
  const isOwnRequest = request.requester_id === currentUser.id;
  const canDecide = isPending && currentUser.canApprove && !isOwnRequest;
  const canWithdraw = isPending && (isOwnRequest || currentUser.canApprove);
  const estimatedValue = getRequestEstimatedValue(request);
  const priority = request.priority || 'Normal';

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
          <div className="wcims-request-id-left">
            <span className="wcims-request-id">{request.id}</span>
            <span className={`wcims-priority-badge wcims-priority-${priority.toLowerCase()}`}>
              {priority}
            </span>
          </div>
          <div className="wcims-request-id-right">
            <span className={`wcims-badge ${statusMeta.className}`}>
              <StatusIcon size={13} />
              <span>{request.status}</span>
            </span>
            {onViewDetail && (
              <button
                type="button"
                className="wcims-btn-icon-subtle"
                onClick={() => onViewDetail(request)}
                title="View full details"
                aria-label={`View details for ${request.id}`}
              >
                <Eye size={15} />
              </button>
            )}
            {canWithdraw && onDeleteRequest && (
              <button
                type="button"
                className="wcims-btn-icon-subtle wcims-btn-icon-danger-subtle"
                onClick={() => onDeleteRequest(request.id)}
                title="Withdraw pending request"
                aria-label={`Withdraw ${request.id}`}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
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
          {request.needed_by && (
            <span className="wcims-meta-item" title="Needed by date">
              <CalendarClock size={14} />
              <span>Needed {formatDate(request.needed_by)}</span>
            </span>
          )}
        </div>
      </div>

      <p className="wcims-request-description">{request.description}</p>

      <div className="wcims-items-table-wrap">
        <div className="wcims-items-table-title">
          <span className="wcims-items-table-title-left">
            <Package size={14} />
            <span>Requested Materials ({request.items.length})</span>
          </span>
          {estimatedValue > 0 && (
            <strong className="wcims-items-est-total">
              Est. {formatCurrency(estimatedValue)}
            </strong>
          )}
        </div>
        <table className="wcims-items-table">
          <thead>
            <tr>
              <th>Material</th>
              <th className="wcims-col-num">Quantity</th>
              <th>Unit</th>
              <th className="wcims-col-num">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {request.items.map((item) => (
              <tr key={item.id}>
                <td>{item.materialName}</td>
                <td className="wcims-col-num">{item.quantity}</td>
                <td>{item.unit}</td>
                <td className="wcims-col-num">
                  {item.unitCost > 0
                    ? formatCurrency(item.quantity * item.unitCost)
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isPending ? (
        <div className="wcims-decision-box">
          {isOwnRequest ? (
            <div className="wcims-notice wcims-notice-warning" role="note">
              <ShieldAlert size={16} />
              <div>
                <strong>Restricted Self-Approval:</strong> You cannot approve or reject your
                own material request. Switch to another manager account in the top bar to
                review it.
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
