import { useState, useRef, useEffect } from 'react';
import { FiPlay, FiPause, FiVolume2, FiX } from 'react-icons/fi';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const AudioPlayer = ({ bookId, isOpen, onClose }) => {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);

  const token = localStorage.getItem('token');
  const audioUrl = `${API_URL.replace('/api', '')}/api/audio/${bookId}/stream`;

  useEffect(() => {
    if (!isOpen && audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
    }
  }, [isOpen]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(() => {});
    }
    setPlaying(!playing);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleSeek = (e) => {
    if (audioRef.current) {
      audioRef.current.currentTime = parseFloat(e.target.value);
    }
  };

  const handleSpeedChange = () => {
    const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
    const idx = speeds.indexOf(speed);
    const next = speeds[(idx + 1) % speeds.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-purple-900/95 backdrop-blur-sm border border-purple-700 rounded-2xl shadow-2xl z-20 p-3 w-[90vw] max-w-md">
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setPlaying(false)}
        preload="metadata"
      >
        {/* Append token via fetch if needed - basic approach uses cookie/header */}
      </audio>

      <div className="flex items-center gap-3">
        <button
          onClick={togglePlay}
          className="p-2.5 bg-purple-600 text-white rounded-full hover:bg-purple-700 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? <FiPause className="text-lg" /> : <FiPlay className="text-lg ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0">
          <input
            type="range"
            min={0}
            max={duration || 0}
            value={currentTime}
            onChange={handleSeek}
            className="w-full h-1.5 bg-purple-700 rounded-lg appearance-none cursor-pointer accent-purple-400"
          />
          <div className="flex justify-between text-[10px] text-purple-300 mt-0.5">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <button
          onClick={handleSpeedChange}
          className="px-2 py-1 text-purple-300 text-xs bg-purple-800 rounded-lg hover:bg-purple-700 shrink-0"
        >
          {speed}x
        </button>

        <button
          onClick={onClose}
          className="p-1 text-purple-400 hover:text-white shrink-0"
          aria-label="Close audio player"
        >
          <FiX />
        </button>
      </div>

      <div className="flex items-center gap-1 mt-1.5">
        <FiVolume2 className="text-purple-400 text-xs" />
        <span className="text-purple-300 text-[10px]">Audiobook Player</span>
      </div>
    </div>
  );
};

export default AudioPlayer;
