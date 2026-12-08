import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';

const MIN_SCALE = 1;
const MAX_SCALE = 6;

export default function ImageLightbox({ images, initialIndex = 0, onClose }) {
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const current = images[index];

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const zoomBy = useCallback((delta) => {
    setScale((prev) => {
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number((prev + delta).toFixed(2))));
      if (next <= 1) {
        setOffset({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  const goPrev = useCallback(() => {
    if (images.length <= 1) return;
    setIndex((i) => (i - 1 + images.length) % images.length);
    resetView();
  }, [images.length, resetView]);

  const goNext = useCallback(() => {
    if (images.length <= 1) return;
    setIndex((i) => (i + 1) % images.length);
    resetView();
  }, [images.length, resetView]);

  // Lock body scroll and handle keyboard shortcuts
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomBy(0.5);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomBy(-0.5);
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onClose, zoomBy, resetView, goPrev, goNext]);

  function handleWheel(e) {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.35 : -0.35;
    zoomBy(step);
  }

  function handlePointerDown(e) {
    if (scale <= 1) return;
    e.preventDefault();
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!dragging || scale <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: dragStartRef.current.origX + dx,
      y: dragStartRef.current.origY + dy,
    });
  }

  function handlePointerUp(e) {
    if (!dragging) return;
    setDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  }

  function handleDoubleClick(e) {
    e.stopPropagation();
    if (scale > 1.2) {
      resetView();
    } else {
      setScale(2.5);
    }
  }

  if (!current) return null;

  return (
    <div
      className="lightbox-backdrop"
      onClick={onClose}
      onWheel={handleWheel}
      role="dialog"
      aria-modal="true"
      aria-label="Zoomable photo viewer"
    >
      {/* Top Toolbar */}
      <div className="lightbox-topbar" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-counter">
          {images.length > 1 ? `${index + 1} / ${images.length}` : 'Photo View'}
          <span className="lightbox-zoom-badge">{Math.round(scale * 100)}%</span>
        </div>

        <div className="lightbox-actions">
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={() => zoomBy(-0.5)}
            disabled={scale <= MIN_SCALE}
            title="Zoom out (-)"
          >
            <ZoomOut size={18} />
          </button>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={() => zoomBy(0.5)}
            disabled={scale >= MAX_SCALE}
            title="Zoom in (+)"
          >
            <ZoomIn size={18} />
          </button>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={resetView}
            disabled={scale === 1 && offset.x === 0 && offset.y === 0}
            title="Reset zoom (0)"
          >
            <RotateCcw size={17} />
          </button>
          <a
            href={current.rawSrc || current.src}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost icon-btn"
            title="Open original image"
          >
            <ExternalLink size={17} />
          </a>
          <button
            type="button"
            className="btn btn-ghost icon-btn"
            onClick={onClose}
            title="Close (Esc)"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Prev / Next arrows for multi-image articles */}
      {images.length > 1 && (
        <>
          <button
            type="button"
            className="lightbox-nav lightbox-prev"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            title="Previous image (←)"
          >
            <ChevronLeft size={24} />
          </button>
          <button
            type="button"
            className="lightbox-nav lightbox-next"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            title="Next image (→)"
          >
            <ChevronRight size={24} />
          </button>
        </>
      )}

      {/* Zoomable Image Canvas */}
      <div
        className={`lightbox-canvas ${scale > 1 ? (dragging ? 'is-grabbing' : 'is-grabbable') : ''}`}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
      >
        <img
          src={current.src}
          alt={current.caption || 'Zoomed article visual'}
          className="lightbox-img"
          draggable={false}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transition: dragging ? 'none' : 'transform 0.16s ease-out',
          }}
        />
      </div>

      {/* Bottom Caption & Hint */}
      <div className="lightbox-footer" onClick={(e) => e.stopPropagation()}>
        {current.caption && <div className="lightbox-caption">{current.caption}</div>}
        <div className="lightbox-hint">
          Scroll to zoom up to 600% · Double-click to toggle zoom · Drag to pan
        </div>
      </div>
    </div>
  );
}
