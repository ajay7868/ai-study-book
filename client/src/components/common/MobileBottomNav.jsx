import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FiHome, FiUser, FiRss, FiSearch, FiTarget } from 'react-icons/fi';

const MobileBottomNav = () => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const path = location.pathname;

  // Hide on reader and role-specific workspaces that have their own navigation.
  if (
    path.startsWith('/read/') ||
    path.startsWith('/admin') ||
    path.startsWith('/vendor') ||
    path.startsWith('/teacher') ||
    path === '/login'
  ) {
    return null;
  }

  const tabs = [
    { to: '/', icon: FiHome, label: 'Home', end: true },
    { to: '/books', icon: FiSearch, label: 'Browse' },
    ...(isAuthenticated
      ? [
          { to: '/dashboard', icon: FiTarget, label: 'Dashboard' },
          { to: '/feed', icon: FiRss, label: 'Feed' },
          { to: '/profile', icon: FiUser, label: 'Profile' },
        ]
      : [
          { to: '/login', icon: FiUser, label: 'Login' },
        ]),
  ];

  return (
    <nav aria-label="Primary mobile navigation" className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-40 md:hidden safe-area-bottom pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around h-14">
        {tabs.map(({ to, icon, label, end }) => {
          const IconComponent = icon;

          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset ${
                  isActive
                    ? 'text-indigo-600'
                    : 'text-gray-400 active:text-gray-600'
                }`
              }
            >
              <IconComponent className="text-lg" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
