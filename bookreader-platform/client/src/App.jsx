import { Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/common/Navbar';

function App() {
  const location = useLocation();
  const isReaderPage = location.pathname.startsWith('/read/');

  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
      {!isReaderPage && <Navbar />}
      <Outlet />
    </>
  );
}

export default App;
