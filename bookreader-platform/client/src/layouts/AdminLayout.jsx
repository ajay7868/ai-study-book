import { Outlet } from 'react-router-dom';
import AdminSidebar from '../components/admin/AdminSidebar';

const AdminLayout = () => {
  return (
    <div className="lg:flex">
      <AdminSidebar />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 bg-gray-50 min-h-[calc(100vh-64px)] overflow-x-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
