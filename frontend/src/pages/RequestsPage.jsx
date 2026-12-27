import { useMemo, useState } from 'react';
import { APPROVER_ROLES } from '../data/constants';
import { filterRequests, getRequestCounts } from '../services/requestService';
import RequestForm from '../components/RequestForm';
import RequestList from '../components/RequestList';
import RequestDetailModal from '../components/RequestDetailModal';
import { useApp } from '../hooks/useApp';

export default function RequestsPage() {
  const {
    currentUser,
    role,
    projects,
    requests,
    materials,
    submitRequest,
    decideRequest,
    hasPermission,
  } = useApp();
  const canSubmitRequests = hasPermission('requests:submit') || hasPermission('inventory:submit');

  const [statusFilter, setStatusFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);

  const visibleRequests = useMemo(() => {
    const filtered = filterRequests(requests, { status: statusFilter, search: searchQuery })
      .filter((r) => projectFilter === 'all' || String(r.project_id) === projectFilter);
    return sortBy === 'oldest' ? [...filtered].reverse() : filtered;
  }, [requests, statusFilter, searchQuery, projectFilter, sortBy]);

  const requestCounts = useMemo(() => getRequestCounts(requests), [requests]);
  const canApprove = APPROVER_ROLES.includes(String(role || '').toLowerCase());

  return (
    <>
      <div className="wcims-workspace-grid">
        <RequestForm
          projects={projects}
          materials={materials}
          currentUser={currentUser}
          role={role}
          onSubmitRequest={submitRequest}
          canSubmit={canSubmitRequests}
        />

        <RequestList
          requests={visibleRequests}
          counts={requestCounts}
          projects={projects}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          projectFilter={projectFilter}
          onProjectFilterChange={setProjectFilter}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          currentUser={currentUser}
          role={role}
          canApprove={canApprove}
          onDecideRequest={decideRequest}
          onViewDetail={setSelectedRequest}
        />
      </div>

      <RequestDetailModal
        request={selectedRequest}
        materials={materials}
        onClose={() => setSelectedRequest(null)}
      />
    </>
  );
}
