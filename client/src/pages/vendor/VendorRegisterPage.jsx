import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { vendorRegister } from '../../api/vendorApi';
import SEO from '../../components/common/SEO';
import SeoFaqSection from '../../components/common/SeoFaqSection';
import { DEFAULT_SEO_KEYWORDS, SITE_URL } from '../../utils/seo';
import { getPublicSeoForPath, getFaqGraphEntityForPath } from '../../utils/seoPublicMetadata';
import toast from 'react-hot-toast';

const VendorRegisterPage = () => {
  const [form, setForm] = useState({
    email: '', password: '', name: '', phone: '',
    businessName: '', businessType: 'author', description: '', website: '',
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isUniversityOnboarding = location.pathname.includes('university-onboarding');
  const seoTitle = isUniversityOnboarding
    ? 'University Ebook Platform Onboarding'
    : 'Sell Books Online - Vendor Onboarding';
  const seoDescription = isUniversityOnboarding
    ? 'Onboard your university or institution on StudyWithPathShala to share private ebooks, textbooks, course books, notes, and AI-powered study materials with students.'
    : 'Sell ebooks, textbooks, notes, and study materials online with StudyWithPathShala. Authors, publishers, vendors, and institutions can onboard and reach students through an AI-powered book platform.';
  const seoUrl = isUniversityOnboarding ? '/university-onboarding' : '/sell-books';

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
    <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center bg-gray-50 px-4 py-8">
      <SEO
        title={seoTitle}
        description={seoDescription}
        keywords={`sell books online, vendor onboarding, university onboarding, institution ebook platform, publisher platform, author platform, upload ebooks, sell textbooks online, ${DEFAULT_SEO_KEYWORDS}`}
        url={seoUrl}
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              name: seoTitle,
              description: seoDescription,
            },
            getFaqGraphEntityForPath(seoUrl, SITE_URL),
          ].filter(Boolean),
        }}
      />
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-gray-200 p-5 sm:p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          {isUniversityOnboarding ? 'Onboard Your University' : 'Become a Vendor'}
        </h1>
        <p className="text-sm text-gray-500 mb-3">
          {isUniversityOnboarding
            ? 'Bring your institution to StudyWithPathShala and share ebooks, course books, notes, and private study material with students.'
            : 'Sell your ebooks, textbooks, notes, and study material on StudyWithPathShala. Earn 70% on every sale.'}
        </p>
        <div className="mb-6 rounded-xl bg-indigo-50 px-4 py-3 text-xs text-indigo-700">
          Public onboarding URL:{' '}
          <span className="font-semibold">
            {isUniversityOnboarding ? 'studypathshala.com/university-onboarding' : 'studypathshala.com/sell-books'}
          </span>
        </div>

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

      <div className="mt-8 w-full max-w-3xl">
        <SeoFaqSection faq={getPublicSeoForPath(seoUrl, SITE_URL)?.faq} />
      </div>
    </div>
  );
};

export default VendorRegisterPage;
