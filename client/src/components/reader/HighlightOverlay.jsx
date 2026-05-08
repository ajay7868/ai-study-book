import { useState, useRef, useEffect, useCallback } from 'react';
import { createHighlight, getHighlights, deleteHighlight } from '../../api/highlightApi';
import toast from 'react-hot-toast';

const COLORS = {
  yellow: 'rgba(250, 204, 21, 0.3)',
  green: 'rgba(74, 222, 128, 0.3)',
  blue: 'rgba(96, 165, 250, 0.3)',
  pink: 'rgba(244, 114, 182, 0.3)',
  orange: 'rgba(251, 146, 60, 0.3)',
};

const COLOR_BORDERS = {
  yellow: 'rgba(250, 204, 21, 0.7)',
  green: 'rgba(74, 222, 128, 0.7)',
  blue: 'rgba(96, 165, 250, 0.7)',
  pink: 'rgba(244, 114, 182, 0.7)',
  orange: 'rgba(251, 146, 60, 0.7)',
};

/** `pageSurfaceRef` — `<img>` or `<canvas>` showing the page (used for overlay size / hit testing). */
const HighlightOverlay = ({ bookId, currentPage, pageSurfaceRef, isActive, selectedColor = 'yellow', onHighlightsChange }) => {
  const overlayRef = useRef(null);
  const [highlights, setHighlights] = useState([]);
  const [drawing, setDrawing] = useState(false);
  const [startPos, setStartPos] = useState(null);
  const [currentRect, setCurrentRect] = useState(null);

  // Fetch highlights for current page
  const fetchHighlights = useCallback(async () => {
    try {
      const res = await getHighlights(bookId, currentPage);
      setHighlights(res.data.data.highlights);
      onHighlightsChange?.();
    } catch {
      // silent
    }
  }, [bookId, currentPage, onHighlightsChange]);

  useEffect(() => {
    fetchHighlights();
  }, [fetchHighlights]);

  // Get normalized coordinates (0-1) relative to canvas
  const getNormalizedPos = (e) => {
    const overlay = overlayRef.current;
    if (!overlay) return null;
    const rect = overlay.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  };

  const handleMouseDown = (e) => {
    if (!isActive) return;
    e.preventDefault();
    const pos = getNormalizedPos(e);
    if (!pos) return;
    setDrawing(true);
    setStartPos(pos);
    setCurrentRect(null);
  };

  const handleMouseMove = (e) => {
    if (!drawing || !startPos) return;
    const pos = getNormalizedPos(e);
    if (!pos) return;

    setCurrentRect({
      x: Math.min(startPos.x, pos.x),
      y: Math.min(startPos.y, pos.y),
      width: Math.abs(pos.x - startPos.x),
      height: Math.abs(pos.y - startPos.y),
    });
  };

  const handleMouseUp = async () => {
    if (!drawing || !currentRect) {
      setDrawing(false);
      setStartPos(null);
      setCurrentRect(null);
      return;
    }

    // Minimum size check (at least 1% of canvas in both dimensions)
    if (currentRect.width < 0.01 || currentRect.height < 0.01) {
      setDrawing(false);
      setStartPos(null);
      setCurrentRect(null);
      return;
    }

    try {
      await createHighlight(bookId, {
        pageNumber: currentPage,
        region: currentRect,
        color: selectedColor,
      });
      toast.success('Highlight added');
      fetchHighlights();
    } catch {
      toast.error('Failed to add highlight');
    }

    setDrawing(false);
    setStartPos(null);
    setCurrentRect(null);
  };

  // Touch handlers
  const handleTouchStart = (e) => {
    if (!isActive || e.touches.length !== 1) return;
    const touch = e.touches[0];
    handleMouseDown({ clientX: touch.clientX, clientY: touch.clientY, preventDefault: () => e.preventDefault() });
  };

  const handleTouchMove = (e) => {
    if (!drawing || e.touches.length !== 1) return;
    e.preventDefault();
    const touch = e.touches[0];
    handleMouseMove({ clientX: touch.clientX, clientY: touch.clientY });
  };

  const handleTouchEnd = () => {
    handleMouseUp();
  };

  const handleDeleteHighlight = async (id, e) => {
    e.stopPropagation();
    try {
      await deleteHighlight(id);
      fetchHighlights();
      onHighlightsChange?.();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const getOverlayStyle = () => {
    const el = pageSurfaceRef?.current;
    if (!el) return {};
    return {
      width: el.offsetWidth,
      height: el.offsetHeight,
    };
  };

  return (
    <div
      ref={overlayRef}
      className="absolute top-0 left-0"
      style={{
        ...getOverlayStyle(),
        cursor: isActive ? 'crosshair' : 'default',
        pointerEvents: isActive ? 'auto' : 'none',
        zIndex: isActive ? 5 : 2,
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => { if (drawing) handleMouseUp(); }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Existing highlights */}
      {highlights.map((hl) => (
        <div
          key={hl._id}
          className="absolute group"
          style={{
            left: `${hl.region.x * 100}%`,
            top: `${hl.region.y * 100}%`,
            width: `${hl.region.width * 100}%`,
            height: `${hl.region.height * 100}%`,
            backgroundColor: COLORS[hl.color] || COLORS.yellow,
            border: `1px solid ${COLOR_BORDERS[hl.color] || COLOR_BORDERS.yellow}`,
            borderRadius: '2px',
            pointerEvents: 'auto',
          }}
        >
          <button
            onClick={(e) => handleDeleteHighlight(hl._id, e)}
            className="absolute -top-3 -right-3 w-5 h-5 bg-red-500 text-white rounded-full text-xs hidden group-hover:flex items-center justify-center leading-none"
            title="Delete highlight"
          >
            x
          </button>
        </div>
      ))}

      {/* Current drawing rectangle */}
      {currentRect && (
        <div
          className="absolute"
          style={{
            left: `${currentRect.x * 100}%`,
            top: `${currentRect.y * 100}%`,
            width: `${currentRect.width * 100}%`,
            height: `${currentRect.height * 100}%`,
            backgroundColor: COLORS[selectedColor] || COLORS.yellow,
            border: `2px dashed ${COLOR_BORDERS[selectedColor] || COLOR_BORDERS.yellow}`,
            borderRadius: '2px',
          }}
        />
      )}
    </div>
  );
};

export default HighlightOverlay;
