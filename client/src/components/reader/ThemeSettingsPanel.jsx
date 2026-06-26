import { useReaderPreferences } from '../../context/ReaderPreferencesContext';
import { FiX, FiSun, FiMoon } from 'react-icons/fi';

const THEMES = [
  { key: 'light', label: 'Light', icon: <FiSun />, bg: 'bg-white', text: 'text-gray-900', border: 'border-gray-300' },
  { key: 'dark', label: 'Dark', icon: <FiMoon />, bg: 'bg-gray-900', text: 'text-white', border: 'border-gray-600' },
  { key: 'sepia', label: 'Sepia', icon: null, bg: 'bg-amber-100', text: 'text-amber-900', border: 'border-amber-300' },
  { key: 'cream', label: 'Cream', icon: null, bg: 'bg-orange-50', text: 'text-orange-900', border: 'border-orange-200' },
  { key: 'forest', label: 'Forest', icon: null, bg: 'bg-emerald-900', text: 'text-emerald-100', border: 'border-emerald-600' },
];

const FONT_SIZES = [
  { key: 'small', label: 'S', desc: 'Small (75%)' },
  { key: 'medium', label: 'M', desc: 'Medium (100%)' },
  { key: 'large', label: 'L', desc: 'Large (125%)' },
  { key: 'xlarge', label: 'XL', desc: 'Extra Large (150%)' },
];

const FONT_FAMILIES = [
  { key: 'default', label: 'Default' },
  { key: 'serif', label: 'Serif' },
  { key: 'dyslexic', label: 'OpenDyslexic' },
];

const ThemeSettingsPanel = ({ isOpen, onClose }) => {
  const { prefs, updatePref } = useReaderPreferences();

  if (!isOpen) return null;

  return (
    <div className="fixed top-[calc(3.5rem+env(safe-area-inset-top))] right-0 w-80 max-w-[calc(100vw-1rem)] bg-gray-800 border border-gray-700 rounded-bl-xl shadow-2xl z-30 overflow-y-auto max-h-[calc(100vh-5rem-env(safe-area-inset-top))]">
      <div className="flex items-center justify-between p-3 border-b border-gray-700">
        <h3 className="text-white font-medium text-sm">Reader Settings</h3>
        <button
          onClick={onClose}
          className="p-1.5 text-gray-400 hover:text-white min-w-[44px] min-h-[44px] flex items-center justify-center"
        >
          <FiX className="text-lg" />
        </button>
      </div>

      <div className="p-4 space-y-5">
        {/* Theme */}
        <div>
          <label className="text-gray-400 text-xs uppercase tracking-wide mb-2 block">Theme</label>
          <div className="grid grid-cols-5 gap-2">
            {THEMES.map((t) => (
              <button
                key={t.key}
                onClick={() => updatePref('readerTheme', t.key)}
                className={`flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-all ${
                  prefs.readerTheme === t.key
                    ? 'border-indigo-500 ring-1 ring-indigo-500'
                    : 'border-transparent hover:border-gray-600'
                }`}
              >
                <div className={`w-8 h-8 rounded-full ${t.bg} ${t.border} border`} />
                <span className="text-gray-300 text-[10px]">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Font Size */}
        <div>
          <label className="text-gray-400 text-xs uppercase tracking-wide mb-2 block">Zoom Level</label>
          <div className="grid grid-cols-4 gap-2">
            {FONT_SIZES.map((fs) => (
              <button
                key={fs.key}
                onClick={() => updatePref('fontSize', fs.key)}
                className={`py-2 rounded-lg text-center text-sm font-medium transition-all ${
                  prefs.fontSize === fs.key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
                title={fs.desc}
              >
                {fs.label}
              </button>
            ))}
          </div>
        </div>

        {/* Brightness */}
        <div>
          <label className="text-gray-400 text-xs uppercase tracking-wide mb-2 block">
            Brightness: {prefs.brightness}%
          </label>
          <input
            type="range"
            min={50}
            max={150}
            value={prefs.brightness}
            onChange={(e) => updatePref('brightness', Number(e.target.value))}
            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
          <div className="flex justify-between text-gray-500 text-[10px] mt-1">
            <span>50%</span>
            <span>100%</span>
            <span>150%</span>
          </div>
        </div>

        {/* Font Family */}
        <div>
          <label className="text-gray-400 text-xs uppercase tracking-wide mb-2 block">UI Font</label>
          <div className="grid grid-cols-3 gap-2">
            {FONT_FAMILIES.map((ff) => (
              <button
                key={ff.key}
                onClick={() => updatePref('fontFamily', ff.key)}
                className={`py-2 px-1 rounded-lg text-center text-xs transition-all ${
                  prefs.fontFamily === ff.key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                } ${ff.key === 'serif' ? 'font-serif' : ''}`}
              >
                {ff.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThemeSettingsPanel;
