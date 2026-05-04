import api from './axiosInstance';

export const createOrder = (bookId, couponCode) =>
  api.post('/orders/create', {
    bookId,
    ...(couponCode ? { couponCode } : {}),
  });

export const verifyPayment = (data) => api.post('/orders/verify', data);

export const getOrders = (params) => api.get('/orders', { params });

export const getOrderById = (id) => api.get(`/orders/${id}`);
