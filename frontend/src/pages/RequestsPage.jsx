import { useMemo, useState } from 'react';
import RequestForm from '../components/RequestForm';
import RequestList from '../components/RequestList';
import RequestDetailModal from '../components/RequestDetailModal';
import { useApp } from '../hooks/useApp';
import {
  filterRequestsByCompany,
  getRequestCountsByCompany,
} from '../services/requestService';

export default function RequestsPage() {
  const {
    currentUser,
    projects,
    requests,
    materials,
    submitRequest,
    decideRequest,
    deletePendingRequest,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);

  const visibleRequests = useMemo(
    () =>
      filterRequestsByCompany(requests, currentUser.company_id, statusFilter, {
        priorityFilter,
        projectFilter,
        sortBy,
      }),
    [requests, currentUser.company_id, statusFilter, priorityFilter, projectFilter, sortBy]
  );

  const requestCounts = useMemo(
    () => getRequestCountsByCompany(requests, currentUser.company_id),
    [requests, currentUser.company_id]
  );

  return (
    <>
      <div className="wcims-workspace-grid">
        <RequestForm
          projects={projects}
          materials={materials}
          currentUser={currentUser}
          onSubmitRequest={submitRequest}
        />

        <RequestList
          requests={visibleRequests}
          counts={requestCounts}
          projects={projects}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          priorityFilter={priorityFilter}
          onPriorityFilterChange={setPriorityFilter}
          projectFilter={projectFilter}
          onProjectFilterChange={setProjectFilter}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          currentUser={currentUser}
          onDecideRequest={decideRequest}
          onDeleteRequest={deletePendingRequest}
          onViewDetail={setSelectedRequest}
        />
      </div>

      <RequestDetailModal
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
      />
    </>
  );
}
