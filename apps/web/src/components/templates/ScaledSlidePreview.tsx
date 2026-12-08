'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { extractSlideDimensions } from '@/lib/carouselTemplates';

interface ScaledSlidePreviewProps {
  html: string;
  maxHeight?: number;
  className?: string;
  showDimensionBadge?: boolean;
  compileKey?: number;
}

/**
 * Renders any custom or built-in HTML+CSS slide inside an isolated iframe
 * scaled proportionally to fit cleanly inside its pane with 1:1 raster parity.
 */
export const ScaledSlidePreview: React.FC<ScaledSlidePreviewProps> = ({
  html,
  maxHeight = 480,
  className = '',
  showDimensionBadge = false,
  compileKey = 0,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: 420,
    height: maxHeight,
  });

  const dims = extractSlideDimensions(html);

  const srcDoc = useMemo(() => {
    const trimmed = (html || '').trim();
    const isFullDoc = /<!DOCTYPE|<html[\s>]/i.test(trimmed);
    if (isFullDoc) {
      return trimmed;
    }
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: ${dims.width}px;
    height: ${dims.height}px;
    overflow: hidden;
    background: transparent;
  }
</style>
</head>
<body>${trimmed}</body>
</html>`;
  }, [html, dims.width, dims.height]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setBoxSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pad = 28;
  const availW = Math.max(120, boxSize.width - pad);
  const availH = Math.max(120, boxSize.height - pad);
  const scale = Math.min(1, availW / dims.width, availH / dims.height);

  const scaledW = Math.round(dims.width * scale);
  const scaledH = Math.round(dims.height * scale);

  return (
    <div
      ref={containerRef}
      style={{ height: `${maxHeight}px` }}
      className={`w-full flex items-center justify-center bg-slate-950/5 rounded-2xl border border-slate-200/80 relative overflow-hidden p-3 ${className}`}
    >
      <div
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
          position: 'relative',
          flexShrink: 0,
        }}
        className="rounded-2xl shadow-2xl overflow-hidden"
      >
        <iframe
          key={compileKey}
          title="Slide Live Preview"
          srcDoc={srcDoc}
          scrolling="no"
          sandbox="allow-same-origin"
          style={{
            width: `${dims.width}px`,
            height: `${dims.height}px`,
            border: 'none',
            display: 'block',
            background: 'transparent',
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: 'none',
          }}
        />
      </div>

      {showDimensionBadge && (
        <div className="absolute bottom-2.5 right-2.5 bg-neutral-900/75 backdrop-blur-sm text-white/90 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-full border border-white/10 pointer-events-none">
          {dims.width}×{dims.height}px ({Math.round(scale * 100)}%)
        </div>
      )}
    </div>
  );
};

interface ScaledImagePreviewProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  maxHeight?: number;
}

export const ScaledImagePreview: React.FC<ScaledImagePreviewProps> = ({
  src,
  alt,
  width,
  height,
  maxHeight = 460,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: 420,
    height: maxHeight,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setBoxSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pad = 28;
  const availW = Math.max(120, boxSize.width - pad);
  const availH = Math.max(120, boxSize.height - pad);
  const scale = Math.min(1, availW / width, availH / height);
  const scaledW = Math.round(width * scale);
  const scaledH = Math.round(height * scale);

  return (
    <div
      ref={containerRef}
      style={{ height: `${maxHeight}px` }}
      className="w-full flex items-center justify-center bg-slate-950/5 rounded-2xl border border-slate-200/80 relative overflow-hidden p-3"
    >
      <div
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
        }}
        className="rounded-2xl shadow-2xl overflow-hidden relative border border-slate-200 bg-white shrink-0"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-contain block"
        />
        <div className="absolute top-3 right-3 bg-neutral-900/80 backdrop-blur-md text-emerald-400 font-mono text-[10px] font-bold px-2 py-0.5 rounded-full border border-neutral-700">
          2x Retina PNG
        </div>
      </div>
    </div>
  );
};
