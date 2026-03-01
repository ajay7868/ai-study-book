import { useState, useEffect } from 'react';
import { getReferralCode, getReferralStats } from '../api/referralApi';
import { formatDate } from '../utils/formatters';
import Loader from '../components/common/Loader';
import toast from 'react-hot-toast';
import { FiCopy, FiShare2, FiUsers } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';

const ReferralPage = () => {
  const [code, setCode] = useState('');
  const [link, setLink] = useState('');
  const [stats, setStats] = useState(null);
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const [codeRes, statsRes] = await Promise.all([
          getReferralCode(),
          getReferralStats(),
        ]);
        setCode(codeRes.data.data.referralCode);
        setLink(codeRes.data.data.referralLink);
        setStats({ totalReferrals: statsRes.data.data.totalReferrals });
        setReferrals(statsRes.data.data.referrals);
      } catch { /* silent */ }
      finally { setLoading(false); }
    };
    fetch();
  }, []);

  const copyCode = () => {
    navigator.clipboard.writeText(link);
    toast.success('Referral link copied!');
  };

  if (loading) return <Loader />;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`Join StudyWithPathShala and start reading! Use my referral link: ${link}`)}`;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Refer & Earn</h1>

      <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl p-6 text-white mb-6">
        <FiShare2 className="text-3xl mb-3 opacity-80" />
        <h2 className="text-xl font-bold mb-2">Share with friends</h2>
        <p className="text-white/80 text-sm mb-4">Invite your friends to StudyWithPathShala and both of you get rewarded!</p>

        <div className="bg-white/20 backdrop-blur rounded-lg p-3 flex items-center justify-between mb-3">
          <code className="text-sm font-mono">{code}</code>
          <button onClick={copyCode} className="p-2 hover:bg-white/20 rounded-lg">
            <FiCopy />
          </button>
        </div>

        <div className="flex gap-2">
          <button onClick={copyCode} className="flex-1 py-2 bg-white text-indigo-600 font-semibold rounded-lg text-sm hover:bg-indigo-50">
            Copy Link
          </button>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 flex-1 py-2 bg-green-500 text-white font-semibold rounded-lg text-sm hover:bg-green-600">
            <FaWhatsapp /> WhatsApp
          </a>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 bg-indigo-100 rounded-lg">
            <FiUsers className="text-xl text-indigo-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{stats?.totalReferrals || 0}</p>
            <p className="text-sm text-gray-500">Friends referred</p>
          </div>
        </div>

        {referrals.length > 0 && (
          <div className="border-t border-gray-100 pt-4 space-y-2">
            {referrals.map((r) => (
              <div key={r._id} className="flex items-center justify-between text-sm">
                <span className="text-gray-700">{r.referee?.name || r.referee?.phone || 'User'}</span>
                <span className="text-gray-400">{formatDate(r.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReferralPage;
