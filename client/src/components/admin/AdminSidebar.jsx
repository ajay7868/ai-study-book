import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { FiGrid, FiBook, FiTag, FiUsers, FiShoppingCart, FiStar, FiCreditCard, FiGift, FiMenu, FiX, FiBriefcase, FiMessageCircle } from 'react-icons/fi';

const links = [
  { to: '/admin', icon: FiGrid, label: 'Dashboard', end: true },
  { to: '/admin/books', icon: FiBook, label: 'Books' },
  { to: '/admin/categories', icon: FiTag, label: 'Categories' },
  { to: '/admin/vendors', icon: FiBriefcase, label: 'Vendors' },
  { to: '/admin/users', icon: FiUsers, label: 'Users' },
  { to: '/admin/orders', icon: FiShoppingCart, label: 'Orders' },
  { to: '/admin/qa', icon: FiMessageCircle, label: 'Q&A' },
  { to: '/admin/reviews', icon: FiStar, label: 'Reviews' },
  { to: '/admin/subscription-plans', icon: FiCreditCard, label: 'Subscriptions' },
  { to: '/admin/coupons', icon: FiGift, label: 'Coupons' },
];

const AdminSidebar = () => {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const navContent = (
    <nav className="p-4 space-y-1">
      {links.map(({ to, icon: Icon, label, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              isActive
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`
          }
        >
          <Icon className="text-lg" />
          {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile toggle bar */}
      <div className="lg:hidden bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">
          {links.find((l) => l.to === location.pathname)?.label || 'Admin'}
        </span>
        <button
          onClick={() => setOpen(!open)}
          className="p-2 text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-100"
        >
          {open ? <FiX className="text-lg" /> : <FiMenu className="text-lg" />}
        </button>
      </div>

      {/* Mobile overlay sidebar */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/30"
          onClick={() => setOpen(false)}
        >
          <aside
            className="w-64 bg-white h-full shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r border-gray-200 min-h-[calc(100vh-64px)] flex-shrink-0">
        {navContent}
      </aside>
    </>
  );
};

export default AdminSidebar;
