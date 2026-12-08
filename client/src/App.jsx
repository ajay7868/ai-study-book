import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Loader from './components/common/Loader';
import Navbar from './components/common/Navbar';
import MobileBottomNav from './components/common/MobileBottomNav';
import FeedbackWidget from './components/common/FeedbackWidget';

function App() {
  const location = useLocation();
  const path = location.pathname;
  const hideNavbar = path.startsWith('/read/') || path.startsWith('/vendor') || path.startsWith('/admin') || path.startsWith('/teacher');
  const hideBottomNav = path.startsWith('/read/') || path.startsWith('/vendor') || path.startsWith('/admin') || path.startsWith('/teacher') || path === '/login';

  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-indigo-700 focus:shadow-lg"
      >
        Skip to content
      </a>
      {!hideNavbar && <Navbar />}
      <main id="main-content" className={hideBottomNav ? '' : 'pb-14 md:pb-0'}>
        <Suspense fallback={<Loader className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
      </main>
      {!hideBottomNav && <MobileBottomNav />}
      {!hideNavbar && <FeedbackWidget />}
    </>
  );
}

export default App;
