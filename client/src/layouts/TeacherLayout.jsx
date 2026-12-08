import { useState, Suspense } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { FiGrid, FiBook, FiBarChart2, FiUser, FiLogOut, FiMenu, FiX, FiMessageCircle } from 'react-icons/fi';
import Logo from '../components/common/Logo';
import Loader from '../components/common/Loader';

const links = [
  { to: '/teacher', icon: FiGrid, label: 'Dashboard', end: true },
  { to: '/teacher/books', icon: FiBook, label: 'My Books' },
  { to: '/teacher/analytics', icon: FiBarChart2, label: 'Analytics' },
  { to: '/teacher/qa', icon: FiMessageCircle, label: 'Student Q&A' },
  { to: '/teacher/profile', icon: FiUser, label: 'Profile' },
];

const TeacherLayout = () => {
  const [sideOpen, setSideOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('teacher');
    localStorage.removeItem('userType');
    navigate('/teacher/login');
  };

  const navContent = (
    <nav className="p-4 space-y-1">
      {links.map(({ to, icon: Icon, label, end }) => (
        <NavLink key={to} to={to} end={end} onClick={() => setSideOpen(false)}
          className={({ isActive }) => `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-emerald-50 text-emerald-700' : 'text-gray-600 hover:bg-gray-50'}`}>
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
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Logo size="small" />
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-full">Teacher</span>
            <button onClick={() => setSideOpen(!sideOpen)} className="lg:hidden p-2 text-gray-600 hover:text-gray-900 rounded-lg">
              {sideOpen ? <FiX className="text-xl" /> : <FiMenu className="text-xl" />}
            </button>
          </div>
        </div>
      </header>

      <div className="lg:flex">
        <div className="lg:hidden">
          {sideOpen && (
            <div className="fixed inset-0 z-40 bg-black/30" onClick={() => setSideOpen(false)}>
              <aside className="w-64 bg-white h-full shadow-xl" onClick={(e) => e.stopPropagation()}>
                {navContent}
              </aside>
            </div>
          )}
        </div>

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

export default TeacherLayout;
