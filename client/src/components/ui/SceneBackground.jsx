export default function SceneBackground({ variant = 'dark' }) {
  const isDark = variant === 'dark';

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      <div className={isDark ? 'absolute inset-0 scene-dark' : 'absolute inset-0 mesh-bg'} />

      {/* Aurora blobs */}
      <div className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] max-w-2xl max-h-2xl rounded-full bg-indigo-600/30 blur-[100px] animate-aurora" />
      <div className="absolute top-[10%] right-[-15%] w-[50vw] h-[50vw] max-w-xl max-h-xl rounded-full bg-purple-600/25 blur-[90px] animate-aurora" style={{ animationDelay: '-4s' }} />
      <div className="absolute bottom-[-10%] left-[30%] w-[40vw] h-[40vw] max-w-lg max-h-lg rounded-full bg-blue-500/20 blur-[80px] animate-aurora" style={{ animationDelay: '-8s' }} />

      {/* Grid */}
      <div className="absolute inset-0 grid-overlay opacity-60" />
    </div>
  );
}
