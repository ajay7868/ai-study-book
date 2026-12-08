import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/common/Logo';
import toast from 'react-hot-toast';
import { FiSmartphone, FiShield, FiArrowLeft, FiBookOpen, FiCpu, FiZap } from 'react-icons/fi';
import { getFirebaseAuth } from '../config/firebase';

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

  // Warm up Firebase while the user types so "Send OTP" isn't delayed by the SDK download
  useEffect(() => {
    getFirebaseAuth();
  }, []);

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
      let verifier = null;
      const firebaseAuth = await getFirebaseAuth();
      if (firebaseAuth) {
        try {
          const { RecaptchaVerifier } = await import('firebase/auth');
          if (window.recaptchaVerifier) {
            try { window.recaptchaVerifier.clear(); } catch { /* ignore */ }
          }
          window.recaptchaVerifier = new RecaptchaVerifier(firebaseAuth, 'recaptcha-container', {
            size: 'invisible',
          });
          verifier = window.recaptchaVerifier;
        } catch (recaptchaErr) {
          console.warn('reCAPTCHA init failed, falling back directly to Twilio:', recaptchaErr.message);
        }
      }

      const sendResult = await sendOtp(formattedPhone, verifier);
      setPhone(formattedPhone);
      setStep('otp');
      
      if (sendResult.method === 'firebase') {
        toast.success('SMS sent via Firebase OTP!');
      } else {
        toast.success('SMS sent via backup Twilio OTP!');
      }
    } catch (err) {
      console.error('OTP Send Error:', err);
      toast.error(err.response?.data?.message || err.message || 'Failed to send OTP');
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
    <div className="min-h-[calc(100dvh-4rem)] flex items-start sm:items-center justify-center bg-gradient-to-tr from-[#f3f4f6] via-[#eef2ff] to-[#f5f3ff] relative overflow-hidden px-4 sm:px-6 pt-6 pb-10 sm:py-10">
      {/* Dynamic Background Blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute top-[5%] left-[5%] w-[450px] h-[450px] rounded-full bg-gradient-to-tr from-purple-200/40 via-indigo-100/30 to-blue-200/0 blur-[110px]" />
        <div className="absolute bottom-[5%] right-[5%] w-[450px] h-[450px] rounded-full bg-gradient-to-tr from-rose-100/40 via-pink-100/30 to-violet-200/0 blur-[110px]" />
        {/* Subtle grid pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#e0e7ff_1px,transparent_1px),linear-gradient(to_bottom,#e0e7ff_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-35" />
      </div>

      <div className="w-full max-w-[420px] bg-white/85 backdrop-blur-lg border border-indigo-100/80 shadow-[0_20px_50px_-12px_rgba(99,102,241,0.12)] rounded-3xl p-5 sm:p-8 relative z-10 transition-all duration-300 hover:shadow-[0_25px_60px_-8px_rgba(99,102,241,0.18)]">
        {step === 'phone' ? (
          <>
            <div className="w-11 h-11 bg-indigo-600 rounded-xl flex items-center justify-center mb-4 shadow-lg shadow-indigo-600/25 text-white">
              <FiSmartphone className="text-lg" />
            </div>

            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight mb-1">Welcome Back</h1>
            <p className="text-slate-500 text-xs mb-5 leading-relaxed">
              Enter your mobile number to sign in or create an account via secure OTP verification.
            </p>

            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                  Mobile Number
                </label>
                <div className="relative flex items-center bg-slate-50/50 border border-slate-200 rounded-2xl focus-within:border-indigo-600 focus-within:ring-4 focus-within:ring-indigo-600/10 focus-within:bg-white transition-all duration-200 overflow-hidden">
                  <span className="inline-flex items-center pl-3.5 pr-2.5 text-slate-650 text-sm font-bold border-r border-slate-200 select-none">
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
                    className="w-full pl-3 pr-3.5 py-3 bg-transparent border-0 outline-none text-slate-900 placeholder-slate-400 font-semibold text-base focus:ring-0 focus:outline-none focus:border-transparent focus-visible:ring-0 focus-visible:outline-none"
                    autoComplete="tel"
                    style={{ border: 'none', outline: 'none', boxShadow: 'none' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || phone.replace('+91', '').length < 10}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-750 hover:opacity-95 text-white font-bold rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_4px_16px_rgba(79,70,229,0.2)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Sending OTP...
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
              className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 text-xs mb-4 font-bold uppercase tracking-wider transition-colors"
            >
              <FiArrowLeft className="text-xs" /> Edit Number
            </button>

            <div className="w-11 h-11 bg-emerald-600 rounded-xl flex items-center justify-center mb-4 shadow-lg shadow-emerald-600/30 text-white">
              <FiShield className="text-lg" />
            </div>

            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight mb-1">Verify Mobile</h1>
            <p className="text-slate-500 text-xs mb-5 leading-relaxed">
              We've sent a 6-digit verification code to <span className="font-bold text-slate-800">{phone}</span>
            </p>

            <form onSubmit={handleVerifySubmit}>
              {/* OTP input boxes */}
              <div className="flex gap-2 justify-between mb-6">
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
                    className="w-10 h-12 sm:w-11 sm:h-13 text-center text-lg font-extrabold border border-slate-200 rounded-2xl focus:border-indigo-650 focus:ring-4 focus:ring-indigo-600/10 transition-all duration-200 bg-slate-50 focus:bg-white text-slate-900 focus-visible:ring-0 focus-visible:outline-none focus:outline-none"
                    style={{ outline: 'none', boxShadow: 'none' }}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={loading || otpDigits.some((d) => !d)}
                className="w-full py-3 bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-750 hover:opacity-95 text-white font-bold rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_4px_16px_rgba(79,70,229,0.2)] hover:shadow-[0_6px_20px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Verifying...
                  </span>
                ) : (
                  'Verify & Log In'
                )}
              </button>

              <button
                type="button"
                onClick={handleSendOtp}
                disabled={loading}
                className="w-full mt-4 py-1 text-indigo-600 text-xs font-bold uppercase tracking-wider hover:text-indigo-800 disabled:opacity-50 transition-colors"
              >
                Resend Code
              </button>
            </form>
          </>
        )}

        {/* Divider & Teacher/Admin portal access */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-slate-200/80"></div>
          </div>
          <div className="relative flex justify-center text-[10px] uppercase">
            <span className="bg-white/95 px-2.5 text-slate-400 font-bold tracking-wider">Other Portals</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-center">
          <Link
            to="/teacher/login"
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition-colors"
          >
            Teacher Login
          </Link>
          <Link
            to="/vendor/login"
            className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition-colors"
          >
            Partner Login
          </Link>
        </div>

        {/* Hidden recaptcha container for Firebase Auth */}
        <div id="recaptcha-container" className="flex justify-center my-2 mx-auto"></div>

        <p className="text-center text-[10px] text-slate-400 mt-6 relative z-10 w-full leading-normal">
          By continuing, you agree to our <a href="/terms" className="hover:text-slate-650 underline font-medium">Terms of Service</a> & <a href="/privacy" className="hover:text-slate-650 underline font-medium">Privacy Policy</a>. This site is protected by reCAPTCHA and the Google <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-slate-650 underline font-medium">Privacy Policy</a> and <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="hover:text-slate-650 underline font-medium">Terms of Service</a> apply.
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
