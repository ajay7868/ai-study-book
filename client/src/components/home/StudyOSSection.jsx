import { Link } from 'react-router-dom';
import {
  FiArrowRight,
  FiBookOpen,
  FiCheckCircle,
  FiCpu,
  FiEdit3,
  FiFileText,
  FiSearch,
  FiTarget,
  FiTrendingUp,
  FiUnlock,
  FiX,
  FiZap,
} from 'react-icons/fi';

const STUDY_STEPS = [
  { label: 'Discover', detail: 'Books, subjects, free reads', icon: FiBookOpen },
  { label: 'Understand', detail: 'AI summary, doubts, translate', icon: FiCpu },
  { label: 'Revise', detail: 'Quiz, flashcards, progress', icon: FiTarget },
];

const TOOL_GROUPS = [
  ['Secure reader', 'Page search', 'Bookmarks'],
  ['Highlights', 'Notes', 'Dictionary'],
  ['Quiz', 'Flashcards', 'Streaks'],
  ['Reviews', 'Q&A', 'Recommendations'],
  ['Wishlist', 'Coupons', 'Subscriptions'],
  ['University books', 'Teacher support', 'Referrals'],
];

const READER_TOOLS = [
  { label: 'Ask AI', icon: FiCpu, tone: 'from-violet-500 to-purple-600' },
  { label: 'Summary', icon: FiFileText, tone: 'from-indigo-500 to-blue-600' },
  { label: 'Notes', icon: FiEdit3, tone: 'from-emerald-500 to-teal-600' },
  { label: 'Search', icon: FiSearch, tone: 'from-sky-500 to-cyan-600' },
];

export default function StudyOSSection() {
  return (
    <section className="relative py-12 sm:py-16 bg-white overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-slate-950/5 to-transparent pointer-events-none" />
      <div className="absolute -right-28 top-20 w-72 h-72 bg-indigo-200/40 rounded-full blur-3xl pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-600 text-xs font-bold rounded-full mb-3">
              COMPLETE STUDY OS
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-gray-900 leading-tight">
              Everything students need, packed into one focused workspace.
            </h2>
          </div>
          <p className="text-sm sm:text-base text-gray-600 max-w-md">
            Less scrolling, less switching apps, more studying. Read, ask, save, revise, and return to your next action.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          <div className="lg:col-span-3 grid gap-4">
            <div className="glass-panel rounded-3xl p-5">
              <p className="text-xs font-bold text-red-500 mb-3">OLD WAY</p>
              {['PDF here', 'Doubts there', 'Notes elsewhere'].map((item) => (
                <div key={item} className="flex items-center gap-2 text-sm text-gray-500 py-2 border-b border-gray-100 last:border-0">
                  <FiX className="text-red-400" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div className="bg-slate-950 text-white rounded-3xl p-5 relative overflow-hidden">
              <div className="absolute -right-8 -top-8 w-24 h-24 bg-indigo-500/30 rounded-full blur-2xl" />
              <p className="relative text-xs font-bold text-indigo-200 mb-3">PATHSHALA WAY</p>
              {STUDY_STEPS.map(({ label, detail, icon: Icon }, index) => (
                <div key={label} className="relative flex gap-3 py-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <Icon className="text-indigo-200" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">{index + 1}. {label}</p>
                    <p className="text-xs text-white/45">{detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full bg-slate-950 rounded-[2rem] p-4 sm:p-5 shadow-2xl relative overflow-hidden">
              <div className="absolute inset-0 grid-overlay opacity-30" />
              <div className="relative flex items-center justify-between mb-4">
                <div className="flex gap-2">
                  <span className="w-3 h-3 rounded-full bg-red-400" />
                  <span className="w-3 h-3 rounded-full bg-amber-400" />
                  <span className="w-3 h-3 rounded-full bg-emerald-400" />
                </div>
                <span className="text-[10px] text-white/40 font-bold tracking-widest uppercase">Smart Reader Preview</span>
              </div>

              <div className="relative grid sm:grid-cols-[1.1fr_0.9fr] gap-4">
                <div className="bg-white rounded-2xl p-5 min-h-[320px] shadow-xl">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-11 h-14 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-700 flex items-center justify-center shadow-lg">
                      <FiBookOpen className="text-white" />
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 font-bold">Chapter 04</p>
                      <h3 className="font-bold text-gray-900">Important Concepts</h3>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="h-3 bg-gray-200 rounded-full" />
                    <div className="h-3 bg-gray-200 rounded-full w-11/12" />
                    <div className="h-3 bg-indigo-200 rounded-full w-4/5" />
                    <div className="h-3 bg-gray-200 rounded-full" />
                    <div className="h-3 bg-gray-200 rounded-full w-9/12" />
                  </div>
                  <div className="mt-6 p-4 rounded-2xl bg-indigo-50 border border-indigo-100">
                    <p className="text-xs font-bold text-indigo-700 mb-1">AI Summary</p>
                    <p className="text-sm text-gray-700">Key idea, exam angle, and revision points from this page.</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-1 gap-3">
                  {READER_TOOLS.map(({ label, icon: Icon, tone }) => (
                    <div key={label} className="glass-panel-dark rounded-2xl p-3 flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tone} flex items-center justify-center`}>
                        <Icon className="text-white" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{label}</p>
                        <p className="text-[11px] text-white/40">On this page</p>
                      </div>
                    </div>
                  ))}
                  <div className="col-span-2 sm:col-span-1 glass-panel-dark rounded-2xl p-4">
                    <div className="flex items-center justify-between text-xs text-white/45 mb-2">
                      <span>Progress</span>
                      <span>68%</span>
                    </div>
                    <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full w-2/3 bg-gradient-to-r from-indigo-400 to-cyan-400 rounded-full progress-glow" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 grid gap-4">
            <div className="glass-panel rounded-3xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <FiCheckCircle className="text-emerald-500" />
                <h3 className="font-bold text-gray-900">All features, one scan</h3>
              </div>
              <div className="space-y-3">
                {TOOL_GROUPS.map((group) => (
                  <div key={group.join('-')} className="flex flex-wrap gap-1.5">
                    {group.map((item) => (
                      <span key={item} className="px-2.5 py-1 bg-white border border-gray-200 rounded-full text-[11px] font-semibold text-gray-600">
                        {item}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-3xl p-5 text-white">
              <FiTrendingUp className="text-2xl mb-3" />
              <h3 className="font-extrabold text-lg mb-2">Start small. Build momentum.</h3>
              <p className="text-sm text-white/70 mb-4">Open a free book, read one page, and let AI convert it into revision material.</p>
              <div className="grid gap-2">
                <Link to="/books?isFree=true" className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-white text-indigo-700 rounded-xl font-bold text-sm">
                  Free books <FiUnlock />
                </Link>
                <Link to="/books" className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-white/10 rounded-xl font-semibold text-sm">
                  Browse all <FiArrowRight />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
