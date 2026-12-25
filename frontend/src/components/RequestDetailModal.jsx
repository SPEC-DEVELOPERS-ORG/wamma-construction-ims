import { Calendar, CheckCircle2, Clock, FolderKanban, Lock, User, XCircle } from 'lucide-react';
import Modal from './Modal';
import {
  formatCurrency,
  formatDate,
  formatTimestamp,
  getRequestEstimatedValue,
} from '../services/requestService';

export default function RequestDetailModal({ request, onClose }) {
  if (!request) return null;

  const totalValue = getRequestEstimatedValue(request);

  return (
    <Modal
      isOpen={Boolean(request)}
      onClose={onClose}
      title={`Material Request ${request.id}`}
      subtitle={`${request.project_name} · Submitted ${formatTimestamp(request.created_at)}`}
      size="lg"
    >
      <div className="wcims-detail-grid">
        <div className="wcims-detail-meta">
          <div>
            <span>Status</span>
            <strong className={`wcims-badge wcims-badge-${request.status.toLowerCase()}`}>
              {request.status}
            </strong>
          </div>
          <div>
            <span>Priority</span>
            <strong
              className={`wcims-priority-badge wcims-priority-${(
                request.priority || 'Normal'
              ).toLowerCase()}`}
            >
              {request.priority || 'Normal'}
            </strong>
          </div>
          <div>
            <span>Requested By</span>
            <strong>
              <User size={13} /> {request.requester_name} ({request.requester_role})
            </strong>
          </div>
          <div>
            <span>Project</span>
            <strong>
              <FolderKanban size={13} /> {request.project_name}
            </strong>
          </div>
          <div>
            <span>Needed By</span>
            <strong>
              <Calendar size={13} /> {formatDate(request.needed_by)}
            </strong>
          </div>
          <div>
            <span>Estimated Total</span>
            <strong>{formatCurrency(totalValue)}</strong>
          </div>
        </div>

        <div className="wcims-detail-section">
          <h4>Purpose / Site Notes</h4>
          <p>{request.description}</p>
        </div>

        <div className="wcims-detail-section">
          <h4>Line Items ({request.items.length})</h4>
          <div className="wcims-table-scroll">
            <table className="wcims-data-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th className="wcims-col-num">Qty</th>
                  <th>Unit</th>
                  <th className="wcims-col-num">Unit Cost</th>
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
                      {item.unitCost ? formatCurrency(item.unitCost) : '—'}
                    </td>
                    <td className="wcims-col-num">
                      {item.unitCost
                        ? formatCurrency(item.quantity * item.unitCost)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="wcims-detail-section">
          <h4>Workflow Timeline</h4>
          <ul className="wcims-timeline">
            <li>
              <Clock size={16} className="wcims-icon-accent" />
              <div>
                <strong>Submitted as Pending</strong>
                <span>
                  {request.requester_name} · {formatTimestamp(request.created_at)}
                </span>
              </div>
            </li>
            {request.status === 'Pending' ? (
              <li>
                <Clock size={16} className="wcims-text-warning" />
                <div>
                  <strong>Awaiting Manager Review</strong>
                  <span>Requires an authorized approver other than the requester.</span>
                </div>
              </li>
            ) : (
              <li>
                {request.status === 'Approved' ? (
                  <CheckCircle2 size={16} className="wcims-text-success" />
                ) : (
                  <XCircle size={16} className="wcims-text-danger" />
                )}
                <div>
                  <strong>
                    {request.status} <Lock size={12} /> Locked Permanently
                  </strong>
                  <span>
                    {request.decided_by_name} · {formatTimestamp(request.decided_at)}
                  </span>
                  {request.comment && <p className="wcims-timeline-note">“{request.comment}”</p>}
                </div>
              </li>
            )}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
