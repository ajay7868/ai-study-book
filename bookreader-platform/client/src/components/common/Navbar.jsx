import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  FiHeart, FiUser, FiLogOut, FiShoppingBag, FiMenu, FiX,
  FiBook, FiDollarSign, FiGift, FiList, FiGrid,
} from 'react-icons/fi';
import Logo from './Logo';
import NotificationBell from './NotificationBell';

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

  const MobileLink = ({ to, icon: Icon, children }) => (
    <Link
      to={to}
      onClick={closeMobile}
      className={`flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg ${
        location.pathname === to
          ? 'bg-indigo-50 text-indigo-700'
          : 'text-gray-700 hover:bg-gray-50'
      }`}
    >
      {Icon && <Icon className="text-lg" />}
      {children}
    </Link>
  );

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" onClick={closeMobile}>
            <Logo size="small" />
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-2">
            <Link
              to="/books"
              className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 rounded-md hover:bg-gray-50"
            >
              Browse
            </Link>
            <Link
              to="/pricing"
              className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-indigo-600 rounded-md hover:bg-gray-50"
            >
              Pricing
            </Link>

            {isAuthenticated && (
              <>
                <NotificationBell />
                <Link to="/favorites" className="p-2 text-gray-600 hover:text-red-500 rounded-md hover:bg-gray-50" title="Favorites">
                  <FiHeart className="text-lg" />
                </Link>
                <Link to="/purchases" className="p-2 text-gray-600 hover:text-blue-600 rounded-md hover:bg-gray-50" title="Purchases">
                  <FiShoppingBag className="text-lg" />
                </Link>
                <Link to="/profile" className="p-2 text-gray-600 hover:text-blue-600 rounded-md hover:bg-gray-50" title="Profile">
                  <FiUser className="text-lg" />
                </Link>
                <button onClick={handleLogout} className="p-2 text-gray-600 hover:text-red-600 rounded-md hover:bg-gray-50" title="Logout">
                  <FiLogOut className="text-lg" />
                </button>
              </>
            )}

            {!isAuthenticated && !isAdmin && (
              <Link to="/login" className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">
                Login
              </Link>
            )}

            {isAdmin && (
              <>
                <NotificationBell />
                <Link to="/admin" className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 rounded-md hover:bg-gray-50">
                  Dashboard
                </Link>
                <button onClick={handleLogout} className="p-2 text-gray-600 hover:text-red-600 rounded-md hover:bg-gray-50" title="Logout">
                  <FiLogOut className="text-lg" />
                </button>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-100 min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            {mobileOpen ? <FiX className="text-xl" /> : <FiMenu className="text-xl" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white shadow-lg">
          <div className="px-4 py-3 space-y-1">
            <MobileLink to="/books" icon={FiBook}>Browse Books</MobileLink>
            <MobileLink to="/pricing" icon={FiDollarSign}>Pricing</MobileLink>

            {isAuthenticated && (
              <>
                <div className="border-t border-gray-100 my-2" />
                <MobileLink to="/favorites" icon={FiHeart}>Favorites</MobileLink>
                <MobileLink to="/wishlist" icon={FiList}>Wishlist</MobileLink>
                <MobileLink to="/purchases" icon={FiShoppingBag}>Purchases</MobileLink>
                <MobileLink to="/referrals" icon={FiGift}>Refer & Earn</MobileLink>
                <MobileLink to="/subscription" icon={FiDollarSign}>My Subscription</MobileLink>
                <div className="border-t border-gray-100 my-2" />
                <MobileLink to="/profile" icon={FiUser}>Profile</MobileLink>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <FiLogOut className="text-lg" /> Logout
                </button>
              </>
            )}

            {!isAuthenticated && !isAdmin && (
              <>
                <div className="border-t border-gray-100 my-2" />
                <Link
                  to="/login"
                  onClick={closeMobile}
                  className="block w-full text-center px-4 py-3 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700"
                >
                  Login / Sign Up
                </Link>
              </>
            )}

            {isAdmin && (
              <>
                <div className="border-t border-gray-100 my-2" />
                <MobileLink to="/admin" icon={FiGrid}>Admin Dashboard</MobileLink>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <FiLogOut className="text-lg" /> Logout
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
