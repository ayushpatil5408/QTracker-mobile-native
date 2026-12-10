import React, { useState } from 'react';
import type { TrendPoint } from '@/types';
import { cn } from '@/lib/utils';

export interface AccuracyTrendChartProps {
  points: TrendPoint[];
  height?: number;
  className?: string;
}

export const AccuracyTrendChart: React.FC<AccuracyTrendChartProps> = ({
  points,
  height = 240,
  className,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs text-text-muted">
        No accuracy records available for the selected period.
      </div>
    );
  }

  const paddingLeft = 42;
  const paddingRight = 16;
  const paddingTop = 20;
  const paddingBottom = 32;

  const viewBoxWidth = 600;
  const viewBoxHeight = height;

  const chartWidth = viewBoxWidth - paddingLeft - paddingRight;
  const chartHeight = viewBoxHeight - paddingTop - paddingBottom;

  // X coordinate calculation
  const getX = (index: number): number => {
    if (points.length <= 1) return paddingLeft + chartWidth / 2;
    return paddingLeft + (index / (points.length - 1)) * chartWidth;
  };

  // Y coordinate calculation (0% at bottom, 100% at top)
  const getY = (accuracy: number): number => {
    const clamped = Math.max(0, Math.min(100, accuracy));
    return paddingTop + chartHeight - (clamped / 100) * chartHeight;
  };

  // Build SVG path segments for continuous accuracy points
  const pathSegments: string[] = [];
  let currentSegment: string[] = [];

  points.forEach((pt, idx) => {
    if (pt.accuracy !== null) {
      const x = getX(idx);
      const y = getY(pt.accuracy);
      if (currentSegment.length === 0) {
        currentSegment.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
      } else {
        currentSegment.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
    } else {
      if (currentSegment.length > 0) {
        pathSegments.push(currentSegment.join(' '));
        currentSegment = [];
      }
    }
  });

  if (currentSegment.length > 0) {
    pathSegments.push(currentSegment.join(' '));
  }

  // Grid line thresholds
  const yTicks = [0, 25, 50, 75, 100];

  const hoveredPoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className={cn('relative w-full select-none chart-reveal', className)}>
      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        className="w-full h-auto overflow-visible font-mono"
        role="img"
        aria-label="Accuracy trend line chart across selected period"
      >
        <defs>
          <linearGradient id="accuracyAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D71921" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#D71921" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Y Axis Grid lines & labels */}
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
                {tick}%
              </text>
            </g>
          );
        })}

        {/* Accuracy Path Lines */}
        {pathSegments.map((d, sIdx) => (
          <path
            key={sIdx}
            d={d}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="transition-opacity duration-fast"
          />
        ))}

        {/* Data points & X-axis tick markers */}
        {points.map((pt, idx) => {
          const x = getX(idx);
          const hasAccuracy = pt.accuracy !== null;
          const y = hasAccuracy ? getY(pt.accuracy!) : getY(0);
          const isHovered = hoveredIndex === idx;

          // Display labels adaptively to avoid crowding
          const shouldShowLabel =
            points.length <= 10 ||
            idx === 0 ||
            idx === points.length - 1 ||
            (points.length <= 31 && idx % 5 === 0) ||
            idx % Math.ceil(points.length / 7) === 0;

          return (
            <g key={pt.date}>
              {/* Vertical Guide when hovered */}
              {isHovered && (
                <line
                  x1={x}
                  y1={paddingTop}
                  x2={x}
                  y2={paddingTop + chartHeight}
                  stroke="#5C7C89"
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                  className="opacity-60"
                />
              )}

              {/* Data Point Dot */}
              {hasAccuracy ? (
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 6 : 3.5}
                  fill={isHovered ? '#8AB2C2' : '#5C7C89'}
                  stroke="#011425"
                  strokeWidth="2"
                  className="cursor-pointer transition-opacity duration-fast"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />
              ) : (
                /* Time-only or zero-attempt session marker */
                pt.studyMinutes > 0 && (
                  <circle
                    cx={x}
                    cy={paddingTop + chartHeight}
                    r={2.5}
                    fill="#64748b"
                    className="cursor-pointer opacity-50"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                )
              )}

              {/* Invisible touch/hover hit zone */}
              <rect
                x={x - (chartWidth / points.length / 2 || 10)}
                y={paddingTop}
                width={Math.max(20, chartWidth / points.length)}
                height={chartHeight}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              />

              {/* X Axis Label */}
              {shouldShowLabel && (
                <text
                  x={x}
                  y={viewBoxHeight - 10}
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
            left: `${((getX(hoveredIndex) / viewBoxWidth) * 100).toFixed(1)}%`,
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
              <span className="text-text-muted">Weighted Accuracy:</span>
              <span
                className={cn(
                  'font-bold',
                  hoveredPoint.accuracy !== null
                    ? hoveredPoint.accuracy >= 75
                      ? 'text-emerald-400'
                      : hoveredPoint.accuracy >= 50
                      ? 'text-primary'
                      : 'text-amber-400'
                    : 'text-text-muted'
                )}
              >
                {hoveredPoint.accuracy !== null ? `${hoveredPoint.accuracy}%` : 'N/A (Time Only)'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-text-muted">Questions Attempted:</span>
              <span>{hoveredPoint.attempted}</span>
            </div>
            {hoveredPoint.attempted > 0 && (
              <div className="flex justify-between gap-4 text-[10px] text-text-muted">
                <span>Correct / Wrong:</span>
                <span className="text-text-secondary">
                  {hoveredPoint.correct} / {hoveredPoint.wrong}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4 text-[10px] text-text-muted">
              <span>Study Time:</span>
              <span>{hoveredPoint.studyMinutes}m</span>
            </div>
          </div>
        </div>
      )}

      {/* Screen-reader Accessible Data Table */}
      <table className="sr-only">
        <caption>Accuracy Trend Data Table</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Accuracy</th>
            <th>Attempted</th>
            <th>Correct</th>
            <th>Study Time</th>
          </tr>
        </thead>
        <tbody>
          {points.map((pt) => (
            <tr key={pt.date}>
              <td>{pt.date}</td>
              <td>{pt.accuracy !== null ? `${pt.accuracy}%` : 'N/A'}</td>
              <td>{pt.attempted}</td>
              <td>{pt.correct}</td>
              <td>{pt.studyMinutes}m</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
