import { Calendar, CheckCircle2, Clock, FolderKanban, Lock, User, XCircle } from 'lucide-react';
import { roleLabel, titleCase } from '../data/constants';
import Modal from './Modal';
import {
  formatCurrency,
  formatDate,
  formatTimestamp,
  getRequestEstimatedValue,
} from '../services/requestService';

export default function RequestDetailModal({ request, materials = [], onClose }) {
  if (!request) return null;

  const totalValue = getRequestEstimatedValue(request);
  const materialsById = new Map(materials.map((m) => [String(m.id), m]));

  return (
    <Modal
      isOpen={Boolean(request)}
      onClose={onClose}
      title={`Material Request ${request.id}`}
      subtitle={`${request.project} · Submitted ${formatTimestamp(request.createdAt)}`}
      size="lg"
    >
      <div className="wcims-detail-grid">
        <div className="wcims-detail-meta">
          <div>
            <span>Status</span>
            <strong className={`wcims-badge wcims-badge-${request.rawStatus}`}>
              {request.status}
            </strong>
          </div>
          <div>
            <span>Priority</span>
            <strong className="wcims-priority-badge">{request.priority || 'Standard'}</strong>
          </div>
          <div>
            <span>Requested By</span>
            <strong>
              <User size={13} /> {request.requester} ({roleLabel(request.role)})
            </strong>
          </div>
          <div>
            <span>Project</span>
            <strong>
              <FolderKanban size={13} /> {request.project}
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
          <h4>Line Items ({(request.items || []).length})</h4>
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
                {(request.items || []).map((item, idx) => {
                  const material = materialsById.get(String(item.material_id));
                  const unit = item.unit || material?.unit || '';
                  const unitCost = Number(
                    item.unit_cost ?? item.unitCost ?? material?.unitCost ?? 0
                  );
                  const qty = Number(item.quantity_requested) || 0;
                  return (
                    <tr key={item.id || item.material_id || idx}>
                      <td>
                        {item.material_name ||
                          item.sku ||
                          material?.name ||
                          `Material #${item.material_id}`}
                      </td>
                      <td className="wcims-col-num">{qty}</td>
                      <td>{unit}</td>
                      <td className="wcims-col-num">
                        {unitCost > 0 ? formatCurrency(unitCost) : '—'}
                      </td>
                      <td className="wcims-col-num">
                        {unitCost > 0 ? formatCurrency(qty * unitCost) : '—'}
                      </td>
                    </tr>
                  );
                })}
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
                  {request.requester} · {formatTimestamp(request.createdAt)}
                </span>
              </div>
            </li>
            {request.rawStatus === 'pending' ? (
              <li>
                <Clock size={16} className="wcims-text-warning" />
                <div>
                  <strong>Awaiting Manager Review</strong>
                  <span>Requires an authorized approver other than the requester.</span>
                </div>
              </li>
            ) : (
              <li>
                {request.rawStatus === 'approved' ? (
                  <CheckCircle2 size={16} className="wcims-text-success" />
                ) : (
                  <XCircle size={16} className="wcims-text-danger" />
                )}
                <div>
                  <strong>
                    {titleCase(request.rawStatus)} <Lock size={12} /> Locked Permanently
                  </strong>
                  <span>
                    {request.decidedBy || '—'} · {formatTimestamp(request.decidedAt)}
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
