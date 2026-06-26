import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { vendorRegister } from '../../api/vendorApi';
import SEO from '../../components/common/SEO';
import SeoFaqSection from '../../components/common/SeoFaqSection';
import { DEFAULT_SEO_KEYWORDS, SITE_URL } from '../../utils/seo';
import { getPublicSeoForPath, getFaqGraphEntityForPath } from '../../utils/seoPublicMetadata';
import toast from 'react-hot-toast';
import {
  FiUser, FiPhone, FiMail, FiLock, FiBriefcase, FiGlobe, FiEdit3,
  FiArrowRight, FiArrowLeft, FiDollarSign, FiCpu, FiCheck, FiBookOpen,
} from 'react-icons/fi';

const VendorRegisterPage = () => {
  const [form, setForm] = useState({
    email: '', password: '', name: '', phone: '',
    businessName: '', businessType: 'author', description: '', website: '',
    taxId: '', termsAccepted: false,
  });
  const [step, setStep] = useState(1);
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

  const validateStep1 = () => {
    if (!form.name.trim()) {
      toast.error('Full Name is required');
      return false;
    }
    if (form.phone.length < 13) { // +91 + 10 digits = 13
      toast.error('Enter a valid 10-digit mobile number');
      return false;
    }
    if (!form.email.trim() || !form.email.includes('@')) {
      toast.error('Enter a valid email address');
      return false;
    }
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters long');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.businessName.trim()) {
      toast.error('Business/Institution Name is required');
      return;
    }
    if (!form.termsAccepted) {
      toast.error('You must accept the Partner Terms and Conditions');
      return;
    }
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
    <div className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center scene-dark relative overflow-hidden py-12 px-4 sm:px-6 lg:px-8">
      <div className="absolute inset-0 grid-overlay opacity-30 pointer-events-none" aria-hidden="true" />
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-500/10 blur-3xl rounded-full pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-96 h-96 bg-purple-500/10 blur-3xl rounded-full pointer-events-none" />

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

      <div className="relative w-full max-w-6xl grid lg:grid-cols-12 gap-10 items-center z-10">
        {/* Left Column: Value Pitch & Stats */}
        <div className="lg:col-span-5 hidden lg:flex flex-col text-white space-y-6">
          <div>
            <span className="inline-block px-3 py-1 bg-white/10 text-indigo-300 text-xs font-bold rounded-full mb-3 uppercase tracking-wider">
              {isUniversityOnboarding ? 'Institution Onboarding' : 'Partner Portal'}
            </span>
            <h1 className="text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight">
              {isUniversityOnboarding ? 'Empower Your Students with AI Tools' : 'Publish & Monetize Your Ebooks'}
            </h1>
            <p className="text-gray-400 text-sm mt-3 leading-relaxed">
              {isUniversityOnboarding
                ? 'Onboard your institution to securely distribute course books, private study materials, and university-aligned curriculum notes.'
                : 'Bring your textbooks, catalog notes, or literature to a growing audience of active learners and students across the country.'}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center shrink-0 border border-indigo-500/30">
                <FiDollarSign className="text-indigo-400 text-lg" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">Dynamic Revenue Splits</h3>
                <p className="text-xs text-gray-400 mt-1">
                  Earn up to 70%+ of sales. Custom royalty models configured dynamically per partner.
                </p>
              </div>
            </div>

            <div className="flex gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center shrink-0 border border-purple-500/30">
                <FiCpu className="text-purple-400 text-lg" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">Instant AI Enrichment</h3>
                <p className="text-xs text-gray-400 mt-1">
                  Uploaded PDFs are auto-enriched with flashcards, quizzes, text-to-speech, and translations instantly.
                </p>
              </div>
            </div>

            <div className="flex gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0 border border-emerald-500/30">
                <FiBookOpen className="text-emerald-400 text-lg" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">Targeted Group Controls</h3>
                <p className="text-xs text-gray-400 mt-1">
                  Control content visibility. Keep books entirely private to specific university cohorts if needed.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Form Panel */}
        <div className="lg:col-span-7 w-full max-w-xl mx-auto glass-panel-dark rounded-3xl border border-white/10 p-6 sm:p-10 shadow-2xl backdrop-blur-xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
              style={{ width: `${step === 1 ? 50 : 100}%` }}
            />
          </div>

          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-white">
              {isUniversityOnboarding ? 'University Setup' : 'Vendor Registration'}
            </h2>
            <span className="text-xs text-gray-400 bg-white/5 px-2.5 py-1 rounded-full border border-white/5">
              Step {step} of 2
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {step === 1 ? (
              <div className="space-y-4 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Full Name *</label>
                    <div className="relative">
                      <FiUser className="absolute left-3.5 top-3.5 text-gray-500 text-sm" />
                      <input
                        type="text"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        required
                        placeholder="John Doe"
                        className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Mobile Number *</label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3.5 bg-white/10 border border-white/10 border-r-0 rounded-l-xl text-gray-300 text-sm font-medium">+91</span>
                      <input
                        type="tel"
                        name="phone"
                        value={form.phone.replace('+91', '')}
                        onChange={(e) => setForm({ ...form, phone: '+91' + e.target.value.replace(/\D/g, '').slice(0, 10) })}
                        required
                        maxLength={10}
                        placeholder="9876543210"
                        className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-r-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Email Address *</label>
                  <div className="relative">
                    <FiMail className="absolute left-3.5 top-3.5 text-gray-500 text-sm" />
                    <input
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      required
                      placeholder="partner@example.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Password *</label>
                  <div className="relative">
                    <FiLock className="absolute left-3.5 top-3.5 text-gray-500 text-sm" />
                    <input
                      type="password"
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      required
                      minLength={6}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="w-full py-3 mt-2 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-950/50 flex items-center justify-center gap-2 text-sm"
                >
                  Continue <FiArrowRight className="text-base" />
                </button>
              </div>
            ) : (
              <div className="space-y-4 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                      {isUniversityOnboarding ? 'Institution Name *' : 'Business Name *'}
                    </label>
                    <div className="relative">
                      <FiBriefcase className="absolute left-3.5 top-3.5 text-gray-500 text-sm" />
                      <input
                        type="text"
                        name="businessName"
                        value={form.businessName}
                        onChange={handleChange}
                        required
                        placeholder={isUniversityOnboarding ? 'Greenwood University' : 'Scholastic Press'}
                        className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Partner Type</label>
                    <select
                      name="businessType"
                      value={form.businessType}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 bg-zinc-900 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                    >
                      <option value="author">Author</option>
                      <option value="publisher">Publisher</option>
                      <option value="institution">Institution</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Website / Catalog Link</label>
                  <div className="relative">
                    <FiGlobe className="absolute left-3.5 top-3.5 text-gray-500 text-sm" />
                    <input
                      type="url"
                      name="website"
                      value={form.website}
                      onChange={handleChange}
                      placeholder="https://example.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Catalog Description</label>
                  <div className="relative">
                    <FiEdit3 className="absolute left-3.5 top-3.5 text-gray-500 text-sm" />
                    <textarea
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      rows={3}
                      placeholder="Write a brief overview of your collection, books, or notes..."
                      className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">Tax ID / Business Registration Number (PAN/GSTIN) *</label>
                  <div className="relative">
                    <FiLock className="absolute left-3.5 top-3.5 text-gray-500 text-sm" />
                    <input
                      type="text"
                      name="taxId"
                      value={form.taxId}
                      onChange={handleChange}
                      required
                      placeholder="e.g. ABCDE1234F or 27AAAAA1111A1Z1"
                      className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 transition-all text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-2.5 py-1.5">
                  <input
                    type="checkbox"
                    id="termsAccepted"
                    name="termsAccepted"
                    checked={form.termsAccepted}
                    onChange={(e) => setForm({ ...form, termsAccepted: e.target.checked })}
                    className="mt-0.5 w-4 h-4 text-indigo-600 bg-white/5 border-white/10 rounded focus:ring-indigo-500 focus:ring-offset-zinc-900 focus:ring-2"
                  />
                  <label htmlFor="termsAccepted" className="text-xs text-gray-300 leading-tight">
                    I agree to the Partner Terms & Conditions, dynamic revenue splits, and copyright compliance agreements. *
                  </label>
                </div>

                <div className="flex gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="w-2/5 py-3 border border-white/10 hover:bg-white/5 text-gray-300 font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm"
                  >
                    <FiArrowLeft className="text-base" /> Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-3 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-950/50 flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                  >
                    {loading ? 'Submitting...' : 'Register Partner'} <FiCheck className="text-base" />
                  </button>
                </div>
              </div>
            )}
          </form>

          <p className="text-center text-sm text-gray-400 mt-6">
            Already a partner?{' '}
            <Link to="/vendor/login" className="text-indigo-400 hover:underline font-semibold">
              Login here
            </Link>
          </p>
        </div>
      </div>

      <div className="mt-12 w-full max-w-3xl z-10">
        <SeoFaqSection faq={getPublicSeoForPath(seoUrl, SITE_URL)?.faq} />
      </div>
    </div>
  );
};

export default VendorRegisterPage;
