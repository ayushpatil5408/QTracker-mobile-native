import React, { useState } from 'react';
import type { TrendPoint } from '@/types';
import { cn } from '@/lib/utils';
import { Info } from 'lucide-react';

export interface AccuracyVolumeRelationshipChartProps {
  points: TrendPoint[];
  height?: number;
  className?: string;
}

export const AccuracyVolumeRelationshipChart: React.FC<AccuracyVolumeRelationshipChartProps> = ({
  points,
  height = 220,
  className,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Filter to points that have either questions or study time
  const activePoints = points.filter((p) => p.attempted > 0 || p.studyMinutes > 0);

  if (activePoints.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-text-muted">
        No question volume or accuracy records available for comparison.
      </div>
    );
  }

  const paddingLeft = 46;
  const paddingRight = 46;
  const paddingTop = 20;
  const paddingBottom = 32;

  const viewBoxWidth = 600;
  const viewBoxHeight = height;

  const chartWidth = viewBoxWidth - paddingLeft - paddingRight;
  const chartHeight = viewBoxHeight - paddingTop - paddingBottom;

  // Max attempted questions scale (Left axis)
  const maxAttempted = Math.max(20, ...activePoints.map((p) => p.attempted));
  const yVolumeMax = Math.ceil(maxAttempted / 20) * 20;

  const getBarX = (index: number): number => {
    const slotWidth = chartWidth / activePoints.length;
    return paddingLeft + index * slotWidth + slotWidth * 0.2;
  };

  const barWidth = Math.max(4, Math.min(24, (chartWidth / activePoints.length) * 0.6));

  const getVolumeY = (attempts: number): number => {
    return paddingTop + chartHeight - (attempts / yVolumeMax) * chartHeight;
  };

  const getAccuracyY = (accuracy: number): number => {
    const clamped = Math.max(0, Math.min(100, accuracy));
    return paddingTop + chartHeight - (clamped / 100) * chartHeight;
  };

  const hoveredPoint = hoveredIndex !== null ? activePoints[hoveredIndex] : null;

  return (
    <div className={cn('space-y-3 select-none chart-reveal', className)}>
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
          className="w-full h-auto overflow-visible font-mono"
          role="img"
          aria-label="Accuracy versus Question Volume dual correlation chart"
        >
          {/* Grid lines */}
          {[0, 0.5, 1].map((pct) => {
            const y = paddingTop + chartHeight * (1 - pct);
            const volumeVal = Math.round(pct * yVolumeMax);
            const accuracyVal = Math.round(pct * 100);
            return (
              <g key={pct} className="text-[10px] text-ink-muted-aa">
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={viewBoxWidth - paddingRight}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  className="opacity-25"
                />
                {/* Left Y: Volume */}
                <text
                  x={paddingLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-ink-muted-aa text-[10px]"
                >
                  {volumeVal}
                </text>
                {/* Right Y: Accuracy */}
                <text
                  x={viewBoxWidth - paddingRight + 8}
                  y={y + 3}
                  textAnchor="start"
                  className="fill-primary text-[10px]"
                >
                  {accuracyVal}%
                </text>
              </g>
            );
          })}

          {/* Volume Bars (Background) */}
          {activePoints.map((pt, idx) => {
            const slotWidth = chartWidth / activePoints.length;
            const xCenter = paddingLeft + idx * slotWidth + slotWidth / 2;
            const xBar = xCenter - barWidth / 2;
            const yBar = getVolumeY(pt.attempted);
            const barH = Math.max(0, paddingTop + chartHeight - yBar);
            const isHovered = hoveredIndex === idx;

            return (
              <g key={`bar-${pt.date}`}>
                {pt.attempted > 0 && (
                  <rect
                    x={xBar}
                    y={yBar}
                    width={barWidth}
                    height={barH}
                    rx={2}
                    className={cn(
                      'transition-opacity duration-fast',
                      isHovered ? 'fill-slate-600' : 'fill-slate-700/80'
                    )}
                  />
                )}
              </g>
            );
          })}

          {/* Accuracy Dots & Lines (Foreground) */}
          {activePoints.map((pt, idx) => {
            if (pt.accuracy === null) return null;
            const slotWidth = chartWidth / activePoints.length;
            const xCenter = paddingLeft + idx * slotWidth + slotWidth / 2;
            const yDot = getAccuracyY(pt.accuracy);
            const isHovered = hoveredIndex === idx;

            return (
              <g key={`dot-${pt.date}`}>
                <circle
                  cx={xCenter}
                  cy={yDot}
                  r={isHovered ? 5 : 3.5}
                  fill="#8AB2C2"
                  stroke="#011425"
                  strokeWidth="2"
                  className="transition-opacity duration-fast"
                />
              </g>
            );
          })}

          {/* Hit zones & X labels */}
          {activePoints.map((pt, idx) => {
            const slotWidth = chartWidth / activePoints.length;
            const xCenter = paddingLeft + idx * slotWidth + slotWidth / 2;

            const shouldShowLabel =
              activePoints.length <= 10 ||
              idx === 0 ||
              idx === activePoints.length - 1 ||
              idx % Math.ceil(activePoints.length / 6) === 0;

            return (
              <g key={`hit-${pt.date}`}>
                <rect
                  x={paddingLeft + idx * slotWidth}
                  y={paddingTop}
                  width={slotWidth}
                  height={chartHeight}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
                {shouldShowLabel && (
                  <text
                    x={xCenter}
                    y={viewBoxHeight - 8}
                    textAnchor="middle"
                    className="fill-text-muted text-[10px]"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {hoveredPoint && hoveredIndex !== null && (
          <div
            className="absolute top-2 z-20 pointer-events-none transform -translate-x-1/2 p-2.5 rounded-md bg-surface-elevated/95 border border-border shadow-lg backdrop-blur-md text-xs text-text-primary"
            style={{
              left: `${((getBarX(hoveredIndex) / viewBoxWidth) * 100).toFixed(1)}%`,
            }}
          >
            <div className="font-semibold text-text-primary pb-1 border-b border-border/60 flex items-center justify-between gap-3">
              <span>{hoveredPoint.label}</span>
              <span className="font-mono text-[10px] text-text-muted">
                {hoveredPoint.date}
              </span>
            </div>
            <div className="pt-1.5 space-y-1 font-mono text-[11px]">
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Attempted:</span>
                <span className="font-bold text-text-primary">
                  {hoveredPoint.attempted}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-text-muted">Accuracy:</span>
                <span className="font-bold text-primary">
                  {hoveredPoint.accuracy !== null ? `${hoveredPoint.accuracy}%` : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between gap-4 text-[10px] text-text-muted">
                <span>Study Time:</span>
                <span>{hoveredPoint.studyMinutes}m</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Legend & Observational Disclaimer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-border/60 text-[11px] text-text-muted">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" />
            <span>Volume (Attempted Qs)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary inline-block" />
            <span>Accuracy (%)</span>
          </div>
        </div>

        <div className="flex items-center gap-1 text-text-muted/80 text-[10px]">
          <Info className="w-3 h-3 text-text-muted" />
          <span>Observational correlation only. Does not imply causation.</span>
        </div>
      </div>
    </div>
  );
};
