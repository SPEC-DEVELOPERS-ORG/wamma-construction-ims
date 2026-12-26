import { useContext } from 'react';
import { AdminContext } from '../context/adminContextObject';

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used inside <AdminProvider>');
  return ctx;
}
