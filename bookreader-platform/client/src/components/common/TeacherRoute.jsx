import { Navigate } from 'react-router-dom';

const TeacherRoute = ({ children }) => {
  const userType = localStorage.getItem('userType');
  const token = localStorage.getItem('token');

  if (!token || userType !== 'teacher') {
    return <Navigate to="/teacher/login" replace />;
  }

  return children;
};

export default TeacherRoute;
