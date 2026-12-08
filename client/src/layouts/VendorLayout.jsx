import { useState, useMemo, Suspense } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { FiGrid, FiBook, FiUser, FiBarChart2, FiTag, FiLogOut, FiMenu, FiX, FiLayers, FiUsers, FiKey, FiMessageCircle } from 'react-icons/fi';
import Logo from '../components/common/Logo';
import Loader from '../components/common/Loader';

const vendorLinks = [
  { to: '/vendor', icon: FiGrid, label: 'Dashboard', end: true },
  { to: '/vendor/books', icon: FiBook, label: 'My Books' },
  { to: '/vendor/analytics', icon: FiBarChart2, label: 'Analytics' },
  { to: '/vendor/qa', icon: FiMessageCircle, label: 'Reader Q&A' },
  { to: '/vendor/promotions', icon: FiTag, label: 'Promotions' },
  { to: '/vendor/profile', icon: FiUser, label: 'Profile' },
];

const universityLinks = [
  { to: '/vendor', icon: FiGrid, label: 'Dashboard', end: true },
  { to: '/vendor/curriculum', icon: FiLayers, label: 'Curriculum' },
  { to: '/vendor/teachers', icon: FiUsers, label: 'Teachers' },
  { to: '/vendor/books', icon: FiBook, label: 'Books' },
  { to: '/vendor/qa', icon: FiMessageCircle, label: 'Q&A Inbox' },
  { to: '/vendor/invite-codes', icon: FiKey, label: 'Student Access' },
  { to: '/vendor/analytics', icon: FiBarChart2, label: 'Analytics' },
  { to: '/vendor/promotions', icon: FiTag, label: 'Promotions' },
  { to: '/vendor/profile', icon: FiUser, label: 'Profile' },
];

const VendorLayout = () => {
  const [sideOpen, setSideOpen] = useState(false);
  const navigate = useNavigate();

  const vendor = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('vendor') || '{}'); } catch { return {}; }
  }, []);
  const isUniversity = vendor.businessType === 'institution';
  const links = isUniversity ? universityLinks : vendorLinks;

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('vendor');
    localStorage.removeItem('userType');
    navigate('/vendor/login');
  };

  const navContent = (
    <nav className="p-4 space-y-1">
      {links.map(({ to, icon: Icon, label, end }) => (
        <NavLink key={to} to={to} end={end} onClick={() => setSideOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-gray-600 hover:bg-gray-50'}`}>
          <Icon className="text-lg" /> {label}
        </NavLink>
      ))}
      <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50">
        <FiLogOut className="text-lg" /> Logout
      </button>
    </nav>
  );

  return (
    <div>
      {/* Top bar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Logo size="small" />
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline px-2 py-1 bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-full">{isUniversity ? 'University' : 'Vendor'}</span>
            <button onClick={() => setSideOpen(!sideOpen)} className="lg:hidden p-2 text-gray-600 hover:text-gray-900 rounded-lg">
              {sideOpen ? <FiX className="text-xl" /> : <FiMenu className="text-xl" />}
            </button>
          </div>
        </div>
      </header>

      <div className="lg:flex">
        {/* Mobile sidebar */}
        <div className="lg:hidden">
          {sideOpen && (
            <div className="fixed inset-0 z-40 bg-black/30" onClick={() => setSideOpen(false)}>
              <aside className="w-64 bg-white h-full shadow-xl" onClick={(e) => e.stopPropagation()}>
                {navContent}
              </aside>
            </div>
          )}
        </div>

        {/* Desktop sidebar */}
        <aside className="hidden lg:block w-64 bg-white border-r border-gray-200 min-h-[calc(100vh-64px)]">
          {navContent}
        </aside>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 bg-gray-50 min-h-[calc(100vh-64px)]">
          <Suspense fallback={<Loader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};

export default VendorLayout;
