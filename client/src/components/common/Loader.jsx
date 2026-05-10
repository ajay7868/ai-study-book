const Loader = ({ className = '' }) => (
  <div
    className={`flex items-center justify-center min-h-[200px] ${className}`.trim()}
    role="status"
    aria-label="Loading"
  >
    <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent" />
    <span className="sr-only">Loading...</span>
  </div>
);

export default Loader;
