import { Navigate } from 'react-router-dom';

const VendorRoute = ({ children }) => {
  const userType = localStorage.getItem('userType');
  const token = localStorage.getItem('token');

  if (!token || userType !== 'vendor') {
    return <Navigate to="/vendor/login" replace />;
  }

  return children;
};

export default VendorRoute;
