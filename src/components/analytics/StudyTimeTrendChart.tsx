import React, { useState } from 'react';
import type { TrendPoint } from '@/types';
import { formatDuration } from '@/lib/formatters';
import { cn } from '@/lib/utils';

export interface StudyTimeTrendChartProps {
  points: TrendPoint[];
  height?: number;
  className?: string;
}

export const StudyTimeTrendChart: React.FC<StudyTimeTrendChartProps> = ({
  points,
  height = 200,
  className,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-text-muted">
        No study activity recorded for the selected period.
      </div>
    );
  }

  const paddingLeft = 46;
  const paddingRight = 16;
  const paddingTop = 16;
  const paddingBottom = 30;

  const viewBoxWidth = 600;
  const viewBoxHeight = height;

  const chartWidth = viewBoxWidth - paddingLeft - paddingRight;
  const chartHeight = viewBoxHeight - paddingTop - paddingBottom;

  // Max minutes scale
  const maxMinutes = Math.max(60, ...points.map((p) => p.studyMinutes));
  // Round up to nice threshold
  const yMax = Math.ceil(maxMinutes / 60) * 60;
  const yTicks = [0, yMax / 2, yMax];

  const getBarX = (index: number): number => {
    const slotWidth = chartWidth / points.length;
    return paddingLeft + index * slotWidth + slotWidth * 0.15;
  };

  const barWidth = Math.max(4, Math.min(28, (chartWidth / points.length) * 0.7));

  const getY = (minutes: number): number => {
    return paddingTop + chartHeight - (minutes / yMax) * chartHeight;
  };

  const hoveredPoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className={cn('relative w-full select-none chart-reveal', className)}>
      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        className="w-full h-auto overflow-visible font-mono"
        role="img"
        aria-label="Daily study time bar chart"
      >
        {/* Y Axis Grid lines */}
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick} className="text-[10px] text-ink-muted-aa">
              <line
                x1={paddingLeft}
                y1={y}
                x2={viewBoxWidth - paddingRight}
                y2={y}
                stroke="currentColor"
                strokeDasharray="3 3"
                className="opacity-30"
              />
              <text
                x={paddingLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-ink-muted-aa text-[10px]"
              >
                {tick === 0 ? '0m' : formatDuration(tick)}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {points.map((pt, idx) => {
          const slotWidth = chartWidth / points.length;
          const xCenter = paddingLeft + idx * slotWidth + slotWidth / 2;
          const xBar = xCenter - barWidth / 2;
          const yBar = getY(pt.studyMinutes);
          const barHeight = Math.max(0, paddingTop + chartHeight - yBar);
          const isHovered = hoveredIndex === idx;

          const shouldShowLabel =
            points.length <= 10 ||
            idx === 0 ||
            idx === points.length - 1 ||
            (points.length <= 31 && idx % 5 === 0) ||
            idx % Math.ceil(points.length / 7) === 0;

          return (
            <g key={pt.date}>
              {/* Bar */}
              {pt.studyMinutes > 0 ? (
                <rect
                  x={xBar}
                  y={yBar}
                  width={barWidth}
                  height={barHeight}
                  rx={3}
                  className={cn(
                    'transition-colors duration-fast cursor-pointer',
                    isHovered ? 'fill-signal opacity-100' : 'fill-ink opacity-85'
                  )}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              ) : (
                /* Inactive day zero baseline dot */
                <circle
                  cx={xCenter}
                  cy={paddingTop + chartHeight}
                  r={2}
                  className="fill-ink-muted-aa/40 cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              )}

              {/* Hit zone */}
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

              {/* X Axis Label */}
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

      {/* Floating Hover Tooltip */}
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
              <span className="text-text-muted">Study Time:</span>
              <span className="font-bold text-emerald-400">
                {formatDuration(hoveredPoint.studyMinutes)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-text-muted">Sessions:</span>
              <span>{hoveredPoint.sessionCount}</span>
            </div>
            {hoveredPoint.attempted > 0 && (
              <div className="flex justify-between gap-4 text-[10px] text-text-muted">
                <span>Questions:</span>
                <span>{hoveredPoint.attempted} attempted</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Screen-reader accessible data table */}
      <table className="sr-only">
        <caption>Study Time Trend Data Table</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Study Duration</th>
            <th>Sessions</th>
          </tr>
        </thead>
        <tbody>
          {points.map((pt) => (
            <tr key={pt.date}>
              <td>{pt.date}</td>
              <td>{formatDuration(pt.studyMinutes)}</td>
              <td>{pt.sessionCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
