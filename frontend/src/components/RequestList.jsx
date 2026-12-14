import { FileSearch, ListFilter } from 'lucide-react';
import { REQUEST_STATUSES } from '../services/requestService';
import RequestCard from './RequestCard';

/**
 * Displays filtered material requests for the active company along with status tabs and counts.
 */
export default function RequestList({
  requests,
  counts,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  currentUser,
  onDecideRequest,
}) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRequests = normalizedQuery
    ? requests.filter(
        (req) =>
          req.id.toLowerCase().includes(normalizedQuery) ||
          req.project_name.toLowerCase().includes(normalizedQuery) ||
          req.requester_name.toLowerCase().includes(normalizedQuery) ||
          req.description.toLowerCase().includes(normalizedQuery) ||
          req.items.some((item) =>
            item.materialName.toLowerCase().includes(normalizedQuery)
          )
      )
    : requests;

  return (
    <section className="wcims-list-section" aria-labelledby="requests-queue-heading">
      <div className="wcims-summary-grid">
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Total Requests</span>
          <strong className="wcims-stat-value">{counts.All}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-pending">
          <span className="wcims-stat-label">Pending Review</span>
          <strong className="wcims-stat-value">{counts.Pending}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-approved">
          <span className="wcims-stat-label">Approved</span>
          <strong className="wcims-stat-value">{counts.Approved}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-rejected">
          <span className="wcims-stat-label">Rejected</span>
          <strong className="wcims-stat-value">{counts.Rejected}</strong>
        </div>
      </div>

      <div className="wcims-card wcims-queue-card">
        <div className="wcims-queue-toolbar">
          <div className="wcims-card-title-row">
            <ListFilter size={20} className="wcims-icon-accent" />
            <h2 id="requests-queue-heading">Material Request Queue</h2>
          </div>

          <div className="wcims-search-box">
            <FileSearch size={15} className="wcims-search-icon" />
            <input
              type="search"
              className="wcims-input wcims-search-input"
              placeholder="Search ID, project, material, requester..."
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              aria-label="Search material requests"
            />
          </div>
        </div>

        <div className="wcims-filter-tabs" role="tablist" aria-label="Filter by request status">
          {REQUEST_STATUSES.map((status) => {
            const isActive = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`wcims-filter-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => onStatusFilterChange(status)}
              >
                <span>{status}</span>
                <span className="wcims-tab-count">{counts[status]}</span>
              </button>
            );
          })}
        </div>

        {visibleRequests.length === 0 ? (
          <div className="wcims-empty-state">
            <p>
              No <strong>{statusFilter !== 'All' ? statusFilter.toLowerCase() : ''}</strong>{' '}
              material requests match your current view for{' '}
              <strong>{currentUser.company_name}</strong>.
            </p>
          </div>
        ) : (
          <div className="wcims-request-stack">
            {visibleRequests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                currentUser={currentUser}
                onDecideRequest={onDecideRequest}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
