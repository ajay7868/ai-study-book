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

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// Normalize potentially out-of-bounds stored highlight regions (legacy data),
// producing a rectangle fully contained within [0..1] x [0..1].
const clampRegionToUnit = (region) => {
  const x = Number(region?.x ?? 0);
  const y = Number(region?.y ?? 0);
  const w = Number(region?.width ?? 0);
  const h = Number(region?.height ?? 0);

  const left = clamp01(x);
  const top = clamp01(y);
  const right = clamp01(x + w);
  const bottom = clamp01(y + h);

  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
};

/** `pageSurfaceRef` — `<img>` or `<canvas>` showing the page (used for overlay size / hit testing). */
const HighlightOverlay = ({ bookId, currentPage, pageSurfaceRef, isActive, selectedColor = 'yellow', onHighlightsChange }) => {
  const overlayRef = useRef(null);
  const [highlights, setHighlights] = useState([]);
  const [drawing, setDrawing] = useState(false);
  const [currentRect, setCurrentRect] = useState(null);

  // Refs to avoid stale closures during fast drag events.
  const drawingRef = useRef(false);
  const startPosRef = useRef(null);
  const currentRectRef = useRef(null);
  const rafRef = useRef(null);
  const pendingEndPosRef = useRef(null);
  const finalizingRef = useRef(false);

  const resetDrawingState = useCallback(() => {
    drawingRef.current = false;
    setDrawing(false);
    startPosRef.current = null;
    setCurrentRect(null);
    currentRectRef.current = null;
    pendingEndPosRef.current = null;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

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
    if (!rect.width || !rect.height) return null;
    const xRaw = (e.clientX - rect.left) / rect.width;
    const yRaw = (e.clientY - rect.top) / rect.height;
    return {
      x: clamp01(xRaw),
      y: clamp01(yRaw),
    };
  };

  const beginDrawing = useCallback((e) => {
    if (!isActive) return;
    e.preventDefault();
    const pos = getNormalizedPos(e);
    if (!pos) return;
    drawingRef.current = true;
    setDrawing(true);
    startPosRef.current = pos;
    setCurrentRect(null);
    currentRectRef.current = null;
  }, [isActive]);

  const handleMouseMove = (e) => {
    if (!drawingRef.current || !startPosRef.current) return;
    const pos = getNormalizedPos(e);
    if (!pos) return;

    pendingEndPosRef.current = pos;
    if (rafRef.current) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const start = startPosRef.current;
      const end = pendingEndPosRef.current;
      if (!start || !end) return;

      const rect = {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(end.x - start.x),
        height: Math.abs(end.y - start.y),
      };

      currentRectRef.current = rect;
      setCurrentRect(rect);
    });
  };

  const finalizeHighlight = useCallback(async () => {
    if (!drawingRef.current) return;
    if (finalizingRef.current) return;
    finalizingRef.current = true;

    const rect = currentRectRef.current;
    drawingRef.current = false;
    setDrawing(false);

    if (!rect) {
      resetDrawingState();
      finalizingRef.current = false;
      return;
    }

    // Minimum size check (area-based) so thin highlights still work.
    const MIN_AREA = 0.00002; // normalized area
    const area = rect.width * rect.height;
    if (area < MIN_AREA) {
      resetDrawingState();
      finalizingRef.current = false;
      return;
    }

    try {
      const prevCount = highlights.length;
      await createHighlight(bookId, {
        pageNumber: currentPage,
        region: rect,
        color: selectedColor,
      });
      if (prevCount === 0) toast.success('Highlight added');
      fetchHighlights();
    } catch {
      toast.error('Failed to add highlight');
    } finally {
      resetDrawingState();
      finalizingRef.current = false;
    }
  }, [bookId, currentPage, selectedColor, highlights.length, fetchHighlights, resetDrawingState]);

  // Touch handlers
  const handleTouchStart = (e) => {
    if (!isActive || e.touches.length !== 1) return;
    const touch = e.touches[0];
    beginDrawing({ clientX: touch.clientX, clientY: touch.clientY, preventDefault: () => e.preventDefault() });
  };

  const handleTouchMove = (e) => {
    if (!drawingRef.current || e.touches.length !== 1) return;
    e.preventDefault();
    const touch = e.touches[0];
    handleMouseMove({ clientX: touch.clientX, clientY: touch.clientY });
  };

  const handleTouchEnd = () => {
    finalizeHighlight();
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
      width: el.clientWidth || el.offsetWidth,
      height: el.clientHeight || el.offsetHeight,
    };
  };

  // Finalize even if pointer releases outside the overlay.
  useEffect(() => {
    if (!drawing) return undefined;
    const onUp = () => {
      finalizeHighlight();
    };
    window.addEventListener('mouseup', onUp);
    return () => window.removeEventListener('mouseup', onUp);
  }, [drawing, finalizeHighlight]);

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
      onMouseDown={(e) => beginDrawing(e)}
      onMouseMove={handleMouseMove}
      onMouseUp={() => finalizeHighlight()}
      onMouseLeave={() => {}}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Existing highlights */}
      {highlights.map((hl) => (
        // Clamp/sanitize on render to prevent legacy/bad regions
        // from covering the entire page and making content unreadable.
        (() => {
          const rawX = Number(hl.region?.x ?? 0);
          const rawY = Number(hl.region?.y ?? 0);
          const rawW = Number(hl.region?.width ?? 0);
          const rawH = Number(hl.region?.height ?? 0);

          const region = clampRegionToUnit(hl.region);
          if (region.width <= 0 || region.height <= 0) return null;

          const area = region.width * region.height;

          // If legacy data is wildly out of range and the result would
          // cover most of the page, skip it.
          const outOfRange =
            rawX < -0.25 || rawX > 1.25 || rawY < -0.25 || rawY > 1.25
            || rawW < -0.25 || rawW > 1.5 || rawH < -0.25 || rawH > 1.5;
          if (outOfRange && area > 0.6) return null;

          const dimOpacity = isActive ? 1 : 0.45;

          return (
            <div
              key={hl._id}
              className="absolute group"
              style={{
                left: `${region.x * 100}%`,
                top: `${region.y * 100}%`,
                width: `${region.width * 100}%`,
                height: `${region.height * 100}%`,
                backgroundColor: COLORS[hl.color] || COLORS.yellow,
                border: `1px solid ${COLOR_BORDERS[hl.color] || COLOR_BORDERS.yellow}`,
                borderRadius: '2px',
                pointerEvents: 'auto',
                opacity: dimOpacity,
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
          );
        })()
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
