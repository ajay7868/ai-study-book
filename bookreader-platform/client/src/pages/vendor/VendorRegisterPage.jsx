import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { vendorRegister } from '../../api/vendorApi';
import toast from 'react-hot-toast';

const VendorRegisterPage = () => {
  const [form, setForm] = useState({
    email: '', password: '', name: '', phone: '',
    businessName: '', businessType: 'author', description: '', website: '',
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await vendorRegister(form);
      toast.success('Registration submitted! You will be notified once approved.');
      navigate('/vendor/login');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-gray-200 p-5 sm:p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Become a Vendor</h1>
        <p className="text-sm text-gray-500 mb-6">Sell your books on StudyWithPathShala. Earn 70% on every sale.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
              <input type="text" name="name" value={form.name} onChange={handleChange} required className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number *</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-500 text-sm">+91</span>
                <input type="tel" name="phone" value={form.phone.replace('+91', '')} onChange={(e) => setForm({ ...form, phone: '+91' + e.target.value.replace(/\D/g, '').slice(0, 10) })} required maxLength={10} placeholder="9876543210" className="flex-1 px-4 py-2 border border-gray-300 rounded-r-lg" />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} required className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
            <input type="password" name="password" value={form.password} onChange={handleChange} required minLength={6} className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Business Name *</label>
              <input type="text" name="businessName" value={form.businessName} onChange={handleChange} required className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
              <select name="businessType" value={form.businessType} onChange={handleChange} className="w-full px-4 py-2 border border-gray-300 rounded-lg">
                <option value="author">Author</option>
                <option value="publisher">Publisher</option>
                <option value="institution">Institution</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea name="description" value={form.description} onChange={handleChange} rows={3} placeholder="Tell us about your books..." className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
            <input type="url" name="website" value={form.website} onChange={handleChange} placeholder="https://..." className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <button type="submit" disabled={loading} className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {loading ? 'Submitting...' : 'Submit Application'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-4">
          Already a vendor? <Link to="/vendor/login" className="text-indigo-600 font-medium">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default VendorRegisterPage;
