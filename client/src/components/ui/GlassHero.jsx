import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import BookStack3D from './BookStack3D';

export default function GlassHero({
  eyebrow,
  title,
  description,
  actionHref,
  actionLabel,
  secondary,
  showBooks = true,
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl hero-mesh text-white mb-8 shimmer-overlay neon-border">
      <div className="absolute inset-0 grid-overlay opacity-40 pointer-events-none" aria-hidden="true" />

      <div className="relative grid lg:grid-cols-2 gap-8 lg:gap-4 items-center p-6 sm:p-10 lg:p-12">
        {/* Copy */}
        <div className="text-center lg:text-left">
          <p className="inline-block px-3 py-1 rounded-full glass-panel-dark text-indigo-200 text-xs font-bold tracking-widest uppercase mb-4">
            {eyebrow}
          </p>
          <h1 className="text-4xl sm:text-5xl font-extrabold mb-4 text-gradient-hero leading-[1.1]">
            {title}
          </h1>
          <p className="text-white/75 text-sm sm:text-base mb-7 leading-relaxed max-w-lg mx-auto lg:mx-0">
            {description}
          </p>
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
            <Link
              to={actionHref}
              className="group inline-flex items-center gap-2 px-7 py-3.5 bg-white text-indigo-700 rounded-2xl font-bold hover:bg-indigo-50 transition-all shadow-2xl shadow-indigo-900/40 hover:-translate-y-1 hover:shadow-indigo-500/30"
            >
              {actionLabel}
              <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
            </Link>
            {secondary}
          </div>
        </div>

        {/* 3D scene */}
        {showBooks && (
          <div className="hidden sm:block">
            <BookStack3D />
          </div>
        )}
      </div>
    </section>
  );
}
