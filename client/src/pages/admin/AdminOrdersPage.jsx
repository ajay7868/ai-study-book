import { useState, useEffect } from 'react';
import { getAdminOrders, revokeOrderAccess, unlockOrder } from '../../api/adminApi';
import toast from 'react-hot-toast';
import { formatPrice, formatDate } from '../../utils/formatters';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';

const AdminOrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState('');

  const runAction = async (orderId, action) => {
    setBusyId(orderId);
    try {
      if (action === 'revoke') await revokeOrderAccess(orderId);
      else await unlockOrder(orderId);
      toast.success(action === 'revoke' ? 'Access revoked' : 'Order marked paid');
      const params = { page };
      if (statusFilter) params.status = statusFilter;
      const res = await getAdminOrders(params);
      setOrders(res.data.data.orders);
      setPagination(res.data.data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setBusyId('');
    }
  };

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true);
      try {
        const params = { page };
        if (statusFilter) params.status = statusFilter;
        const res = await getAdminOrders(params);
        setOrders(res.data.data.orders);
        setPagination(res.data.data.pagination);
      } catch {
        setOrders([]);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [page, statusFilter]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Orders</h1>

      <div className="flex gap-2 mb-4">
        {['', 'paid', 'created', 'failed'].map((s) => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 text-xs font-medium rounded-full ${
              statusFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            {s || 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader />
      ) : (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-gray-50">
              <tr className="text-left text-gray-500">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Book</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((order) => (
                <tr key={order._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-900">{order.user?.phone || 'N/A'}</td>
                  <td className="px-4 py-3 text-gray-600">{order.book?.title || 'N/A'}</td>
                  <td className="px-4 py-3 font-medium">{formatPrice(order.amount)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 text-xs rounded-full ${
                        order.status === 'paid'
                          ? 'bg-green-100 text-green-700'
                          : order.status === 'failed'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{formatDate(order.createdAt)}</td>
                  <td className="px-4 py-3">
                    {order.status === 'paid' ? (
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => runAction(order._id, 'revoke')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60"
                      >
                        Revoke access
                      </button>
                    ) : order.status !== 'refunded' ? (
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => runAction(order._id, 'unlock')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 disabled:opacity-60"
                      >
                        Mark paid
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={pagination.page} pages={pagination.pages} onPageChange={setPage} />
    </div>
  );
};

export default AdminOrdersPage;
