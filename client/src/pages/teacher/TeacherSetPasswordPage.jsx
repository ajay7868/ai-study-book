import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { teacherSetPassword } from '../../api/teacherApi';
import toast from 'react-hot-toast';

const TeacherSetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') || '';
  const emailFromUrl = searchParams.get('email') || '';

  const [email, setEmail] = useState(emailFromUrl);
  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const isInviteSetup = !!tokenFromUrl;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await teacherSetPassword({ email, token, newPassword });
      toast.success('Account set up! Please login with your new password.');
      navigate('/teacher/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to set password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {isInviteSetup ? 'Set Up Your Account' : 'Change Password'}
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          {isInviteSetup
            ? 'Create your password to complete your teacher account setup'
            : 'Enter your invite token and create a new password'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
              placeholder="you@example.com" readOnly={!!emailFromUrl}
              className={`w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent ${emailFromUrl ? 'bg-gray-50' : ''}`} />
          </div>

          {!isInviteSetup && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Invite Token</label>
              <input type="text" value={token} onChange={(e) => setToken(e.target.value)} required
                placeholder="From your invitation email"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent" />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required
              minLength={8} placeholder="Min 8 characters"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password</label>
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required
              minLength={8} placeholder="Re-enter password"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent" />
          </div>

          <button type="submit" disabled={loading}
            className="w-full py-2.5 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-50">
            {loading ? 'Setting up...' : 'Set Password & Continue'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-4">
          Already set up? <Link to="/teacher/login" className="text-emerald-600 font-medium hover:text-emerald-700">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default TeacherSetPasswordPage;
