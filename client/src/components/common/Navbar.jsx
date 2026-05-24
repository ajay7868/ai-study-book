import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  FiHeart, FiUser, FiLogOut, FiShoppingBag, FiMenu, FiX,
  FiBook, FiDollarSign, FiGift, FiList, FiGrid, FiTarget,
} from 'react-icons/fi';
import Logo from './Logo';
import NotificationBell from './NotificationBell';

const MobileLink = ({ to, icon: Icon, isActive, onNavigate, children }) => (
  <Link
    to={to}
    onClick={onNavigate}
    className={`flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-gray-700 hover:bg-gray-50'
    }`}
  >
    {Icon && <Icon className="text-lg" aria-hidden="true" />}
    {children}
  </Link>
);

const Navbar = () => {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const closeMobile = () => setMobileOpen(false);

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" onClick={closeMobile} aria-label="Go to homepage">
            <Logo size="small" />
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-2">
            <Link
              to="/books"
              className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              Browse
            </Link>
            <Link
              to="/pricing"
              className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-indigo-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              Pricing
            </Link>

            {isAuthenticated && (
              <>
                <NotificationBell />
                <Link
                  to="/dashboard"
                  className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-indigo-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  Dashboard
                </Link>
                <Link to="/favorites" className="p-2 text-gray-600 hover:text-red-500 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2" aria-label="Favorites" title="Favorites">
                  <FiHeart className="text-lg" aria-hidden="true" />
                </Link>
                <Link to="/purchases" className="p-2 text-gray-600 hover:text-blue-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2" aria-label="Purchases" title="Purchases">
                  <FiShoppingBag className="text-lg" aria-hidden="true" />
                </Link>
                <Link to="/profile" className="p-2 text-gray-600 hover:text-blue-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2" aria-label={user?.name ? `${user.name} profile` : 'Profile'} title="Profile">
                  <FiUser className="text-lg" aria-hidden="true" />
                </Link>
                <button onClick={handleLogout} className="p-2 text-gray-600 hover:text-red-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2" aria-label="Logout" title="Logout">
                  <FiLogOut className="text-lg" aria-hidden="true" />
                </button>
              </>
            )}

            {!isAuthenticated && !isAdmin && (
              <Link to="/login" className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                Login
              </Link>
            )}

            {isAdmin && (
              <>
                <NotificationBell />
                <Link to="/admin" className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
                  Dashboard
                </Link>
                <button onClick={handleLogout} className="p-2 text-gray-600 hover:text-red-600 rounded-md hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2" aria-label="Logout" title="Logout">
                  <FiLogOut className="text-lg" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            className="md:hidden p-2 text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            {mobileOpen ? <FiX className="text-xl" aria-hidden="true" /> : <FiMenu className="text-xl" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div id="mobile-nav" className="md:hidden border-t border-gray-200 bg-white shadow-lg">
          <div className="px-4 py-3 space-y-1">
            <MobileLink to="/books" icon={FiBook} isActive={location.pathname === '/books'} onNavigate={closeMobile}>Browse Books</MobileLink>
            <MobileLink to="/pricing" icon={FiDollarSign} isActive={location.pathname === '/pricing'} onNavigate={closeMobile}>Pricing</MobileLink>

            {isAuthenticated && (
              <>
                <div className="border-t border-gray-100 my-2" />
                <div className="flex items-center justify-between px-4 py-2">
                  <span className="text-sm font-medium text-gray-700">Notifications</span>
                  <NotificationBell />
                </div>
                <MobileLink to="/dashboard" icon={FiTarget} isActive={location.pathname === '/dashboard'} onNavigate={closeMobile}>Dashboard</MobileLink>
                <MobileLink to="/favorites" icon={FiHeart} isActive={location.pathname === '/favorites'} onNavigate={closeMobile}>Favorites</MobileLink>
                <MobileLink to="/wishlist" icon={FiList} isActive={location.pathname === '/wishlist'} onNavigate={closeMobile}>Wishlist</MobileLink>
                <MobileLink to="/purchases" icon={FiShoppingBag} isActive={location.pathname === '/purchases'} onNavigate={closeMobile}>Purchases</MobileLink>
                <MobileLink to="/referrals" icon={FiGift} isActive={location.pathname === '/referrals'} onNavigate={closeMobile}>Refer & Earn</MobileLink>
                <MobileLink to="/subscription" icon={FiDollarSign} isActive={location.pathname === '/subscription'} onNavigate={closeMobile}>My Subscription</MobileLink>
                <div className="border-t border-gray-100 my-2" />
                <MobileLink to="/profile" icon={FiUser} isActive={location.pathname === '/profile'} onNavigate={closeMobile}>Profile</MobileLink>
                <button
                  onClick={handleLogout}
                  type="button"
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 rounded-lg"
                >
                  <FiLogOut className="text-lg" aria-hidden="true" /> Logout
                </button>
              </>
            )}

            {!isAuthenticated && !isAdmin && (
              <>
                <div className="border-t border-gray-100 my-2" />
                <Link
                  to="/login"
                  onClick={closeMobile}
                  className="block w-full text-center px-4 py-3 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  Login / Sign Up
                </Link>
              </>
            )}

            {isAdmin && (
              <>
                <div className="border-t border-gray-100 my-2" />
                <div className="flex items-center justify-between px-4 py-2">
                  <span className="text-sm font-medium text-gray-700">Notifications</span>
                  <NotificationBell />
                </div>
                <MobileLink to="/admin" icon={FiGrid} isActive={location.pathname === '/admin'} onNavigate={closeMobile}>Admin Dashboard</MobileLink>
                <button
                  onClick={handleLogout}
                  type="button"
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 rounded-lg"
                >
                  <FiLogOut className="text-lg" aria-hidden="true" /> Logout
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
