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
  FiX,
  FiZap,
} from 'react-icons/fi';

const OLD_FLOW = [
  'PDF reader for textbook',
  'YouTube or Google for doubts',
  'Separate notebook app',
  'Another quiz or flashcard tool',
  'No single progress history',
];

const SMART_FLOW = [
  'Read textbook pages',
  'Ask AI on the same page',
  'Save highlights and notes',
  'Generate quiz and flashcards',
  'Return to your next study action',
];

const READER_TOOLS = [
  { label: 'Ask AI', icon: FiCpu, tone: 'from-violet-500 to-purple-600' },
  { label: 'Summary', icon: FiFileText, tone: 'from-indigo-500 to-blue-600' },
  { label: 'Quiz', icon: FiTarget, tone: 'from-rose-500 to-pink-600' },
  { label: 'Flashcards', icon: FiZap, tone: 'from-amber-400 to-orange-500' },
  { label: 'Notes', icon: FiEdit3, tone: 'from-emerald-500 to-teal-600' },
  { label: 'Search', icon: FiSearch, tone: 'from-sky-500 to-cyan-600' },
];

export default function WhyStudentsChooseSection() {
  return (
    <section className="relative py-16 sm:py-24 bg-slate-950 overflow-hidden">
      <div className="absolute inset-0 grid-overlay opacity-40 pointer-events-none" aria-hidden="true" />
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[640px] h-[640px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4">
        <div className="grid lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-14 items-center">
          <div>
            <span className="inline-block px-3 py-1 glass-panel-dark text-indigo-200 text-xs font-bold tracking-widest uppercase rounded-full mb-4">
              Why students choose us
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight mb-4">
              Stop switching apps. Study inside one smart reader.
            </h2>
            <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-7 max-w-xl">
              Most students read in one place, search doubts somewhere else, and revise from scattered notes.
              StudyWithPathShala keeps the textbook, AI help, notes, quizzes, and progress connected.
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mb-7">
              <div className="glass-panel-dark rounded-3xl p-5 border border-red-400/10">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-xl bg-red-500/15 text-red-300 flex items-center justify-center">
                    <FiX />
                  </div>
                  <h3 className="font-bold text-white">Old study flow</h3>
                </div>
                <div className="space-y-3">
                  {OLD_FLOW.map((item) => (
                    <div key={item} className="flex items-start gap-2 text-sm text-white/50">
                      <FiX className="text-red-300 mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-panel-dark neon-border rounded-3xl p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
                    <FiCheckCircle />
                  </div>
                  <h3 className="font-bold text-white">PathShala flow</h3>
                </div>
                <div className="space-y-3">
                  {SMART_FLOW.map((item) => (
                    <div key={item} className="flex items-start gap-2 text-sm text-white/75">
                      <FiCheckCircle className="text-emerald-300 mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                to="/books?isFree=true"
                className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white text-indigo-700 rounded-2xl font-bold hover:bg-indigo-50 transition-all shadow-xl shadow-indigo-900/30"
              >
                Try with a free book
                <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/books"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 glass-panel-dark text-white rounded-2xl font-semibold hover:bg-white/15 transition-all"
              >
                Browse library
              </Link>
            </div>
          </div>

          <div className="relative perspective-scene">
            <div className="absolute -inset-8 bg-indigo-500/20 rounded-full blur-3xl animate-pulse-glow" aria-hidden="true" />
            <div className="relative preserve-3d rotate-0 lg:rotate-[-2deg]">
              <div className="glass-panel-dark neon-border rounded-[2rem] p-4 sm:p-5 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-400" />
                    <div className="w-3 h-3 rounded-full bg-amber-400" />
                    <div className="w-3 h-3 rounded-full bg-emerald-400" />
                  </div>
                  <span className="text-[10px] text-white/40 font-semibold uppercase tracking-widest">
                    Smart Reader Preview
                  </span>
                </div>

                <div className="grid md:grid-cols-[1.1fr_0.9fr] gap-4">
                  <div className="bg-white rounded-2xl p-5 min-h-[360px] shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400" />
                    <div className="flex items-center gap-3 mb-5">
                      <div className="w-11 h-14 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-700 shadow-lg flex items-center justify-center">
                        <FiBookOpen className="text-white" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-400 font-semibold">Chapter 04</p>
                        <h3 className="font-bold text-gray-900">Important Concepts</h3>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="h-3 bg-gray-200 rounded-full w-full" />
                      <div className="h-3 bg-gray-200 rounded-full w-11/12" />
                      <div className="h-3 bg-indigo-200 rounded-full w-4/5" />
                      <div className="h-3 bg-gray-200 rounded-full w-full" />
                      <div className="h-3 bg-gray-200 rounded-full w-9/12" />
                    </div>

                    <div className="mt-7 p-4 rounded-2xl bg-indigo-50 border border-indigo-100">
                      <p className="text-xs font-bold text-indigo-700 mb-2">AI Summary</p>
                      <p className="text-sm text-gray-700 leading-relaxed">
                        This page explains the key formula, why it matters, and how it can appear in exams.
                      </p>
                    </div>

                    <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between text-xs text-gray-400">
                      <span>Page 42 of 210</span>
                      <span>68% understood</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {READER_TOOLS.map(({ label, icon: Icon, tone }) => (
                      <div key={label} className="group glass-panel-dark rounded-2xl p-3 flex items-center gap-3 hover:bg-white/12 transition-colors">
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tone} flex items-center justify-center shadow-lg`}>
                          <Icon className="text-white" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">{label}</p>
                          <p className="text-[11px] text-white/40">Works on current page</p>
                        </div>
                      </div>
                    ))}

                    <div className="glass-panel-dark rounded-2xl p-4 mt-4">
                      <p className="text-xs text-white/40 mb-2">Today&apos;s next action</p>
                      <p className="text-sm font-bold text-white">Revise saved notes from Chapter 04</p>
                      <div className="mt-3 h-2 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full w-2/3 bg-gradient-to-r from-indigo-400 to-cyan-400 rounded-full progress-glow" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
