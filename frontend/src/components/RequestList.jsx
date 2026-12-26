import { Download, FileSearch, ListFilter } from 'lucide-react';
import { titleCase } from '../data/constants';
import { exportRequestsToCSV, REQUEST_STATUSES } from '../services/requestService';
import RequestCard from './RequestCard';

export default function RequestList({
  requests,
  counts,
  projects,
  statusFilter,
  onStatusFilterChange,
  projectFilter,
  onProjectFilterChange,
  sortBy,
  onSortByChange,
  searchQuery,
  onSearchQueryChange,
  currentUser,
  canApprove = false,
  onDecideRequest,
  onViewDetail,
}) {
  return (
    <section className="wcims-list-section" aria-labelledby="requests-queue-heading">
      <div className="wcims-summary-grid">
        <div className="wcims-stat-card">
          <span className="wcims-stat-label">Total Requests</span>
          <strong className="wcims-stat-value">{counts.all}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-pending">
          <span className="wcims-stat-label">Pending Review</span>
          <strong className="wcims-stat-value">{counts.pending}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-approved">
          <span className="wcims-stat-label">Approved</span>
          <strong className="wcims-stat-value">{counts.approved}</strong>
        </div>
        <div className="wcims-stat-card wcims-stat-rejected">
          <span className="wcims-stat-label">Rejected</span>
          <strong className="wcims-stat-value">{counts.rejected}</strong>
        </div>
      </div>

      <div className="wcims-card wcims-queue-card">
        <div className="wcims-queue-toolbar">
          <div className="wcims-card-title-row">
            <ListFilter size={20} className="wcims-icon-accent" />
            <h2 id="requests-queue-heading">Material Request Queue</h2>
          </div>

          <div className="wcims-toolbar-actions">
            <div className="wcims-search-box">
              <FileSearch size={15} className="wcims-search-icon" />
              <input
                type="search"
                className="wcims-input wcims-search-input"
                placeholder="Search ID, project, material..."
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                aria-label="Search material requests"
              />
            </div>

            <button
              type="button"
              className="wcims-btn wcims-btn-outline wcims-btn-sm"
              onClick={() => exportRequestsToCSV(requests)}
              disabled={requests.length === 0}
              title="Export visible requests to CSV"
            >
              <Download size={15} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="wcims-filter-row">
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
                  <span>{titleCase(status)}</span>
                  <span className="wcims-tab-count">{counts[status]}</span>
                </button>
              );
            })}
          </div>

          <div className="wcims-extra-filters">
            <select
              className="wcims-select"
              value={projectFilter}
              onChange={(e) => onProjectFilterChange(e.target.value)}
              aria-label="Filter by project"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              className="wcims-select"
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value)}
              aria-label="Sort requests"
            >
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
            </select>
          </div>
        </div>

        {requests.length === 0 ? (
          <div className="wcims-empty-state">
            <p>No material requests match your current filters.</p>
          </div>
        ) : (
          <div className="wcims-request-stack">
            {requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                currentUser={currentUser}
                canApprove={canApprove}
                onDecideRequest={onDecideRequest}
                onViewDetail={onViewDetail}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
