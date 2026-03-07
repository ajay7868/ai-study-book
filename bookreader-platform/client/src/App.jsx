import { Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/common/Navbar';
import MobileBottomNav from './components/common/MobileBottomNav';

function App() {
  const location = useLocation();
  const path = location.pathname;
  const hideNavbar = path.startsWith('/read/') || path.startsWith('/vendor') || path.startsWith('/admin');
  const hideBottomNav = path.startsWith('/read/') || path.startsWith('/vendor') || path.startsWith('/admin') || path === '/login';

  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      {!hideNavbar && <Navbar />}
      <div className={hideBottomNav ? '' : 'pb-14 md:pb-0'}>
        <Outlet />
      </div>
      {!hideBottomNav && <MobileBottomNav />}
    </>
  );
}

export default App;
