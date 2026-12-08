import { useState, useEffect } from 'react';
import { getOrders } from '../api/orderApi';
import { formatPrice, formatDate } from '../utils/formatters';
import Loader from '../components/common/Loader';
import { Link } from 'react-router-dom';

const PurchaseHistoryPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await getOrders({ limit: 50 });
        setOrders(res.data.data.orders);
      } catch {
        setOrders([]);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  if (loading) return <Loader />;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Purchase History</h1>

      {orders.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg mb-4">No purchases yet</p>
          <Link to="/books" className="text-blue-600 hover:text-blue-700 font-medium">
            Browse books
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order._id}
              className="bg-white border border-gray-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-16 bg-gray-100 rounded overflow-hidden flex-shrink-0">
                  {order.book?.coverImage ? (
                    <img
                      src={`${import.meta.env.VITE_API_URL?.replace('/api', '')}/uploads/${order.book.coverImage}`}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs">
                      {order.book?.title?.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-medium text-gray-900 truncate">{order.book?.title}</h3>
                  <p className="text-sm text-gray-500 truncate">{order.book?.author}</p>
                  <p className="text-xs text-gray-400">{formatDate(order.paidAt)}</p>
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-4">
                <span className="text-sm font-semibold capitalize text-gray-700">
                  {order.paymentState || order.status}
                </span>
                <span className="font-semibold text-gray-900">{formatPrice(order.amount)}</span>
                <Link
                  to={`/purchases/${order._id}`}
                  className="px-4 py-2 border border-gray-300 text-gray-800 text-sm font-medium rounded-lg hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Order status
                </Link>
                {order.paymentState === 'paid' || order.status === 'paid' ? (
                  <Link
                    to={`/read/${order.book?.slug || order.book?._id}`}
                    className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    Read
                  </Link>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PurchaseHistoryPage;
