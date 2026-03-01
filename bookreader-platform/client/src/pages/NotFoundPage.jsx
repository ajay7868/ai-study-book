import { Link } from 'react-router-dom';

const NotFoundPage = () => (
  <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center text-center px-4">
    <h1 className="text-6xl font-bold text-gray-300 mb-4">404</h1>
    <p className="text-xl text-gray-600 mb-6">Page not found</p>
    <Link
      to="/"
      className="px-6 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700"
    >
      Go Home
    </Link>
  </div>
);

export default NotFoundPage;
