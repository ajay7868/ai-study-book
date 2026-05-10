import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { vendorLogin, vendorSendOtp, vendorVerifyOtp } from '../../api/vendorApi';
import SEO from '../../components/common/SEO';
import toast from 'react-hot-toast';
import { FiMail, FiPhone } from 'react-icons/fi';

const VendorLoginPage = () => {
  const [loginMethod, setLoginMethod] = useState('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLoginSuccess = (data) => {
    const { token, vendor } = data;
    localStorage.setItem('token', token);
    localStorage.setItem('userType', 'vendor');
    localStorage.setItem('vendor', JSON.stringify(vendor));
    toast.success('Welcome back!');
    navigate('/vendor');
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await vendorLogin({ email, password });
      handleLoginSuccess(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const formatted = phone.startsWith('+') ? phone : `+91${phone}`;
    setLoading(true);
    try {
      await vendorSendOtp(formatted);
      setPhone(formatted);
      setOtpSent(true);
      toast.success('OTP sent to your mobile');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await vendorVerifyOtp(phone, otp);
      handleLoginSuccess(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-gray-50 px-4">
      <SEO
        title="Vendor Login"
        description="Login to the StudyWithPathShala vendor portal to manage ebooks, textbooks, university books, sales, and earnings."
        url="/vendor/login"
        robots="noindex, follow"
      />
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Vendor Login</h1>
        <p className="text-sm text-gray-500 mb-6">Manage your books and earnings</p>

        <div className="flex bg-gray-100 rounded-lg p-1 mb-6">
          <button type="button" onClick={() => { setLoginMethod('email'); setOtpSent(false); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-colors ${loginMethod === 'email' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
            <FiMail /> Email
          </button>
          <button type="button" onClick={() => { setLoginMethod('phone'); setOtpSent(false); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium rounded-md transition-colors ${loginMethod === 'phone' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
            <FiPhone /> Mobile OTP
          </button>
        </div>

        {loginMethod === 'email' && (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
            </div>
            <button type="submit" disabled={loading} className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50">
              {loading ? 'Logging in...' : 'Login with Email'}
            </button>
          </form>
        )}

        {loginMethod === 'phone' && !otpSent && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-500 text-sm">+91</span>
                <input type="tel" value={phone.replace('+91', '')} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  required maxLength={10} placeholder="9876543210"
                  className="flex-1 px-4 py-2.5 border border-gray-300 rounded-r-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent" />
              </div>
            </div>
            <button type="submit" disabled={loading || phone.replace('+91', '').length < 10}
              className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50">
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        )}

        {loginMethod === 'phone' && otpSent && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-sm text-gray-500">OTP sent to <span className="font-medium text-gray-700">{phone}</span></p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Enter OTP</label>
              <input type="text" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required maxLength={6} placeholder="123456"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-center text-2xl tracking-widest" />
            </div>
            <button type="submit" disabled={loading || otp.length < 6}
              className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50">
              {loading ? 'Verifying...' : 'Verify & Login'}
            </button>
            <button type="button" onClick={() => { setOtpSent(false); setOtp(''); }}
              className="w-full py-2 text-gray-500 text-sm hover:text-gray-700">
              Change mobile number
            </button>
          </form>
        )}

        <p className="text-center text-sm text-gray-500 mt-4">
          Want to sell books? <Link to="/sell-books" className="text-indigo-600 font-medium hover:text-indigo-700">Register as vendor</Link>
        </p>
      </div>
    </div>
  );
};

export default VendorLoginPage;
