import { useMemo, useState } from 'react';
import Header from './components/Header';
import RequestForm from './components/RequestForm';
import RequestList from './components/RequestList';
import { ACTIVE_COMPANY, MOCK_USERS } from './data/mockRequests';
import {
  createMaterialRequest,
  decideMaterialRequest,
  filterRequestsByCompany,
  getInitialRequests,
  getProjectsByCompany,
  getRequestCountsByCompany,
} from './services/requestService';
import './styles/requests.css';

function App() {
  const [currentUserId, setCurrentUserId] = useState(MOCK_USERS[0].id);
  const [requests, setRequests] = useState(() => getInitialRequests());
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const currentUser = useMemo(
    () => MOCK_USERS.find((user) => user.id === currentUserId) || MOCK_USERS[0],
    [currentUserId]
  );

  // Strict multi-tenant isolation: only projects & requests for active user's company_id
  const companyProjects = useMemo(
    () => getProjectsByCompany(currentUser.company_id),
    [currentUser.company_id]
  );

  const visibleRequests = useMemo(
    () => filterRequestsByCompany(requests, currentUser.company_id, statusFilter),
    [requests, currentUser.company_id, statusFilter]
  );

  const requestCounts = useMemo(
    () => getRequestCountsByCompany(requests, currentUser.company_id),
    [requests, currentUser.company_id]
  );

  const handleSubmitRequest = ({ projectId, description, items }) => {
    const newRequest = createMaterialRequest({
      existingRequests: requests,
      currentUser,
      projectId,
      description,
      items,
    });
    setRequests((prev) => [newRequest, ...prev]);
    return newRequest;
  };

  const handleDecideRequest = (requestId, decision, comment) => {
    setRequests((prev) =>
      decideMaterialRequest({
        requests: prev,
        requestId,
        decision,
        comment,
        currentUser,
      })
    );
  };

  return (
    <div className="wcims-app">
      <Header
        company={ACTIVE_COMPANY}
        users={MOCK_USERS}
        currentUser={currentUser}
        onSwitchUser={setCurrentUserId}
      />

      <main className="wcims-main">
        <div className="wcims-workspace-grid">
          <RequestForm
            projects={companyProjects}
            currentUser={currentUser}
            onSubmitRequest={handleSubmitRequest}
          />

          <RequestList
            requests={visibleRequests}
            counts={requestCounts}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            currentUser={currentUser}
            onDecideRequest={handleDecideRequest}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
