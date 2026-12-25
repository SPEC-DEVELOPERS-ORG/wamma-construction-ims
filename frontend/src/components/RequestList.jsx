import { Download, FileSearch, ListFilter } from 'lucide-react';
import { REQUEST_PRIORITIES } from '../data/mockRequests';
import { exportRequestsToCSV, REQUEST_STATUSES } from '../services/requestService';
import RequestCard from './RequestCard';

export default function RequestList({
  requests,
  counts,
  projects,
  statusFilter,
  onStatusFilterChange,
  priorityFilter,
  onPriorityFilterChange,
  projectFilter,
  onProjectFilterChange,
  sortBy,
  onSortByChange,
  searchQuery,
  onSearchQueryChange,
  currentUser,
  onDecideRequest,
  onDeleteRequest,
  onViewDetail,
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
              onClick={() => exportRequestsToCSV(visibleRequests)}
              disabled={visibleRequests.length === 0}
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
                  <span>{status}</span>
                  <span className="wcims-tab-count">{counts[status]}</span>
                </button>
              );
            })}
          </div>

          <div className="wcims-extra-filters">
            <select
              className="wcims-select"
              value={priorityFilter}
              onChange={(e) => onPriorityFilterChange(e.target.value)}
              aria-label="Filter by priority"
            >
              <option value="All">All Priorities</option>
              {REQUEST_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              className="wcims-select"
              value={projectFilter}
              onChange={(e) => onProjectFilterChange(e.target.value)}
              aria-label="Filter by project"
            >
              <option value="All">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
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
              <option value="priority">Sort: Priority</option>
            </select>
          </div>
        </div>

        {visibleRequests.length === 0 ? (
          <div className="wcims-empty-state">
            <p>
              No <strong>{statusFilter !== 'All' ? statusFilter.toLowerCase() : ''}</strong>{' '}
              material requests match your current filters for{' '}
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
                onDeleteRequest={onDeleteRequest}
                onViewDetail={onViewDetail}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
