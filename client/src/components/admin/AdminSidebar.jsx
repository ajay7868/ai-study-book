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
    <nav className="p-5 space-y-1.5">
      <div className="px-4 py-2 mb-4">
        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Admin Control Deck</p>
      </div>
      {links.map(({ to, icon: Icon, label, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3.5 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
              isActive
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30 scale-[1.02] border-l-4 border-yellow-300'
                : 'text-gray-500 hover:bg-indigo-50/50 hover:text-indigo-600 hover:translate-x-1'
            }`
          }
        >
          <Icon className="text-base" />
          {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobile toggle bar */}
      <div className="lg:hidden bg-white border-b border-gray-100 px-5 py-3.5 flex items-center justify-between shadow-sm">
        <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">
          {links.find((l) => l.to === location.pathname)?.label || 'Admin Portal'}
        </span>
        <button
          onClick={() => setOpen(!open)}
          className="p-2 text-gray-500 hover:text-gray-900 rounded-xl hover:bg-gray-50 transition-colors"
        >
          {open ? <FiX className="text-lg" /> : <FiMenu className="text-lg" />}
        </button>
      </div>

      {/* Mobile overlay sidebar */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-gray-900/40 backdrop-blur-sm transition-all"
          onClick={() => setOpen(false)}
        >
          <aside
            className="w-64 bg-white h-full shadow-2xl border-r border-gray-100 animate-slide-in-left"
            onClick={(e) => e.stopPropagation()}
          >
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r border-gray-100 min-h-[calc(100vh-64px)] flex-shrink-0 shadow-sm">
        {navContent}
      </aside>
    </>
  );
};

export default AdminSidebar;
