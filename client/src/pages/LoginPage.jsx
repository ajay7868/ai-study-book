import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/common/Logo';
import toast from 'react-hot-toast';
import { FiSmartphone, FiShield, FiArrowLeft, FiBookOpen, FiCpu, FiZap } from 'react-icons/fi';

const LoginPage = () => {
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const { sendOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnUrl = searchParams.get('returnUrl') || '/';
  const otpRefs = useRef([]);
  const phoneRef = useRef();

  // Auto-focus phone input
  useEffect(() => {
    if (step === 'phone') phoneRef.current?.focus();
  }, [step]);

  // Auto-focus first OTP input
  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus();
  }, [step]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
    setLoading(true);
    try {
      await sendOtp(formattedPhone);
      setPhone(formattedPhone);
      setStep('otp');
      toast.success('OTP sent!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newDigits = [...otpDigits];
    newDigits[index] = value.slice(-1);
    setOtpDigits(newDigits);

    // Auto-advance to next input
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all 6 digits entered
    if (newDigits.every((d) => d) && newDigits.join('').length === 6) {
      submitOtp(newDigits.join(''));
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      const digits = pasted.split('');
      setOtpDigits(digits);
      otpRefs.current[5]?.focus();
      submitOtp(pasted);
      e.preventDefault();
    }
  };

  const submitOtp = async (otp) => {
    setLoading(true);
    try {
      await verifyOtp(phone, otp);
      toast.success('Welcome!');
      navigate(returnUrl, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid OTP');
      setOtpDigits(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySubmit = (e) => {
    e.preventDefault();
    const otp = otpDigits.join('');
    if (otp.length === 6) submitOtp(otp);
  };

  return (
    <div className="min-h-screen flex">
      {/* Left side - gradient with features */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-indigo-600 via-blue-600 to-purple-700 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute -top-20 -left-20 w-80 h-80 bg-white/5 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-64 h-64 bg-purple-400/10 rounded-full blur-3xl" />
        </div>
        <div className="relative flex flex-col justify-center px-12 xl:px-16">
          <Logo size="large" dark />
          <h2 className="text-3xl font-extrabold text-white mt-8 mb-3">
            Padho. Samjho. <span className="text-yellow-300">Score Karo.</span>
          </h2>
          <p className="text-white/70 mb-10 max-w-md">
            Join thousands of students reading smarter with AI-powered study tools.
          </p>

          <div className="space-y-5">
            {[
              { icon: FiBookOpen, text: 'Read books directly in your browser' },
              { icon: FiCpu, text: 'AI generates summaries, quizzes & flashcards' },
              { icon: FiZap, text: 'Track streaks, earn badges, stay motivated' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center shrink-0">
                  <Icon className="text-white" />
                </div>
                <p className="text-white/80 text-sm">{text}</p>
              </div>
            ))}
          </div>

          <p className="mt-12 text-white/40 text-xs">
            Trusted by 10,000+ college students across India
          </p>
        </div>
      </div>

      {/* Right side - login form */}
      <div className="flex-1 flex items-center justify-center px-4 sm:px-8 bg-gray-50">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden flex justify-center mb-8">
            <Logo size="default" />
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-8">
            {step === 'phone' ? (
              <>
                <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center mb-5">
                  <FiSmartphone className="text-indigo-600 text-xl" />
                </div>
                <h1 className="text-xl font-bold text-gray-900 mb-1">Welcome</h1>
                <p className="text-gray-500 text-sm mb-6">
                  Enter your phone number to get started
                </p>

                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                      Phone Number
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3.5 bg-gray-50 border border-r-0 border-gray-300 rounded-l-xl text-gray-500 text-sm font-medium">
                        +91
                      </span>
                      <input
                        ref={phoneRef}
                        type="tel"
                        value={phone.replace('+91', '')}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        required
                        maxLength={10}
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-r-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-base"
                        autoComplete="tel"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading || phone.replace('+91', '').length < 10}
                    className="w-full py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
                  >
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Sending...
                      </span>
                    ) : (
                      'Send OTP'
                    )}
                  </button>
                </form>
              </>
            ) : (
              <>
                <button
                  onClick={() => { setStep('phone'); setOtpDigits(['', '', '', '', '', '']); }}
                  className="flex items-center gap-1 text-gray-500 hover:text-gray-700 text-sm mb-5"
                >
                  <FiArrowLeft className="text-xs" /> Change number
                </button>

                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-5">
                  <FiShield className="text-green-600 text-xl" />
                </div>
                <h1 className="text-xl font-bold text-gray-900 mb-1">Verify OTP</h1>
                <p className="text-gray-500 text-sm mb-6">
                  Enter the 6-digit code sent to <span className="font-semibold text-gray-700">{phone}</span>
                </p>

                <form onSubmit={handleVerifySubmit}>
                  {/* OTP input boxes */}
                  <div className="flex gap-2 sm:gap-3 justify-center mb-6">
                    {otpDigits.map((digit, i) => (
                      <input
                        key={i}
                        ref={(node) => {
                          otpRefs.current[i] = node;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(i, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(i, e)}
                        onPaste={i === 0 ? handleOtpPaste : undefined}
                        className="w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-bold border-2 border-gray-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-colors bg-gray-50 focus:bg-white"
                      />
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || otpDigits.some((d) => !d)}
                    className="w-full py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
                  >
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Verifying...
                      </span>
                    ) : (
                      'Verify & Login'
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="w-full mt-3 py-2 text-indigo-600 text-sm font-medium hover:text-indigo-700 disabled:opacity-50"
                  >
                    Resend OTP
                  </button>
                </form>
              </>
            )}
          </div>

          <p className="text-center text-xs text-gray-400 mt-6">
            By continuing, you agree to our Terms of Service & Privacy Policy
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
