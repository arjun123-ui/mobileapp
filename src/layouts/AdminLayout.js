import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useLocation, useNavigate } from '../navigation/RouterContext';
import { PortalShell } from '../components/ui/NativeUI';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/principals', label: 'Principal Account' },
  { to: '/admin/semester-control', label: 'Batches & Semesters' },
];

export default function AdminLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    if (logout) logout();
    navigate('/login', { replace: true });
  };

  const activeNav = NAV_ITEMS.find((n) => location.pathname.startsWith(n.to));

  return (
    <PortalShell
      brandSubtitle="Admin Portal"
      headerTitle={activeNav?.label || 'Admin Overview'}
      roleBadge="ADMIN"
      userName={user?.full_name || user?.username || 'System Admin'}
      navItems={NAV_ITEMS}
      activePath={location.pathname}
      onNavigate={(path) => navigate(path)}
      onLogout={handleLogout}
    >
      {children}
    </PortalShell>
  );
}
