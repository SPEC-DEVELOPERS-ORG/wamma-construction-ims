import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminProvider } from './context/AdminContext';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AdminProvider>
      <App />
    </AdminProvider>
  </StrictMode>
);
