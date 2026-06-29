'use client';

import React, { useState, useRef } from 'react';

interface ChartDataPoint {
  date: string;
  tokens: number;
}

interface Props {
  data: ChartDataPoint[];
}

export default function UsageChart({ data }: Props) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // SVG parameters
  const svgWidth = 800;
  const svgHeight = 260;
  const paddingLeft = 65;
  const paddingRight = 20;
  const paddingTop = 25;
  const paddingBottom = 40;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  // Compute scale boundaries
  const maxTokens = Math.max(...data.map(d => d.tokens), 100);
  const maxVal = Math.ceil(maxTokens * 1.15); // Add 15% breathing room at the top

  // Helper to map index & tokens to (x, y) coordinates
  const getCoordinates = (index: number, tokens: number) => {
    const x = paddingLeft + (index / (data.length - 1)) * chartWidth;
    const y = paddingTop + chartHeight - (tokens / maxVal) * chartHeight;
    return { x, y };
  };

  // Generate SVG path strings
  const points = data.map((d, i) => getCoordinates(i, d.tokens));
  
  let linePath = '';
  let areaPath = '';

  if (points.length > 0) {
    linePath = `M ${points[0].x} ${points[0].y} ` + points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ');
    areaPath = `${linePath} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`;
  }

  // Handle cursor mouse-over
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    if (!containerRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    
    // Calculate position relative to chart body
    const relativeX = clientX - paddingLeft;
    const percent = relativeX / chartWidth;
    const index = Math.max(0, Math.min(data.length - 1, Math.round(percent * (data.length - 1))));
    
    setHoveredIndex(index);
  };

  const handleMouseLeave = () => {
    setHoveredIndex(null);
  };

  // Date formatter
  const formatDateLabel = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const [_, month, day] = parts;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const idx = parseInt(month, 10) - 1;
    return `${months[idx] || ''} ${day}`;
  };

  // Horizontal gridlines values
  const yTicks = [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];

  // X-axis ticks (label every 5 days to prevent cluttering)
  const xTicksIndices = [0, 7, 14, 21, data.length - 1];

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : null;
  const activeData = hoveredIndex !== null ? data[hoveredIndex] : null;

  return (
    <div 
      ref={containerRef}
      className="relative p-lg bg-canvas border border-hairline rounded-md shadow-[0_1px_1px_#00000005,0_2px_2px_#0000000a] flex flex-col gap-md select-none w-full"
    >
      <div className="flex items-center justify-between">
        <div className="flex flex-col">
          <h3 className="font-display-sm text-ink">Daily Embedding & API Activity</h3>
          <p className="font-caption text-mute text-xs">Token consumption trends recorded over the last 30 days.</p>
        </div>
        
        {/* Key legend */}
        <div className="flex items-center gap-sm">
          <div className="flex items-center gap-xs text-[11px] font-caption text-body">
            <span className="w-2.5 h-2.5 rounded-full bg-link" />
            <span>Tokens Consumed</span>
          </div>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg 
          viewBox={`0 0 ${svgWidth} ${svgHeight}`} 
          className="w-full h-auto overflow-visible cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          <defs>
            {/* Area gradient */}
            <linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--colors-link)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--colors-link)" stopOpacity="0.00" />
            </linearGradient>
            
            {/* Stroke gradient */}
            <linearGradient id="line-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--colors-link)" />
              <stop offset="100%" stopColor="var(--colors-cyan-deep)" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines */}
          {yTicks.map((val, idx) => {
            const y = paddingTop + chartHeight - (val / maxVal) * chartHeight;
            return (
              <g key={idx} className="opacity-40">
                <line 
                  x1={paddingLeft} 
                  y1={y} 
                  x2={svgWidth - paddingRight} 
                  y2={y} 
                  stroke="var(--colors-hairline)" 
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? '0' : '4 4'}
                />
                <text 
                  x={paddingLeft - 10} 
                  y={y + 4} 
                  textAnchor="end" 
                  className="fill-mute font-caption-mono text-[10px]"
                >
                  {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                </text>
              </g>
            );
          })}

          {/* X Axis Labels */}
          {xTicksIndices.map((idx) => {
            const item = data[idx];
            if (!item) return null;
            const x = paddingLeft + (idx / (data.length - 1)) * chartWidth;
            return (
              <text 
                key={idx} 
                x={x} 
                y={svgHeight - paddingBottom + 20} 
                textAnchor="middle" 
                className="fill-mute font-caption text-[11px]"
              >
                {formatDateLabel(item.date)}
              </text>
            );
          })}

          {/* Render Area Path */}
          {areaPath && (
            <path 
              d={areaPath} 
              fill="url(#area-grad)" 
            />
          )}

          {/* Render Line Path */}
          {linePath && (
            <path 
              d={linePath} 
              fill="none" 
              stroke="url(#line-grad)" 
              strokeWidth="2" 
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-all duration-300"
            />
          )}

          {/* Guidelines on Hover */}
          {activePoint && activeData && (
            <g>
              {/* Vertical line */}
              <line 
                x1={activePoint.x} 
                y1={paddingTop} 
                x2={activePoint.x} 
                y2={paddingTop + chartHeight} 
                stroke="var(--colors-hairline-strong)" 
                strokeWidth="1.5" 
                strokeDasharray="2 2"
              />
              
              {/* Pulse Outer Circle */}
              <circle 
                cx={activePoint.x} 
                cy={activePoint.y} 
                r="7" 
                fill="var(--colors-link)" 
                className="opacity-20 animate-ping"
              />
              
              {/* Main Dot */}
              <circle 
                cx={activePoint.x} 
                cy={activePoint.y} 
                r="4.5" 
                fill="var(--colors-link)" 
                stroke="var(--colors-canvas)" 
                strokeWidth="2.5"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Absolute Tooltip Overlay */}
      {activePoint && activeData && (
        <div 
          className="absolute z-10 p-sm bg-canvas border border-hairline-strong rounded-md shadow-large font-caption text-left text-xs pointer-events-none flex flex-col gap-xxs"
          style={{
            left: `${Math.min(
              containerRef.current ? containerRef.current.clientWidth - 160 : 640,
              Math.max(10, (activePoint.x / svgWidth) * (containerRef.current ? containerRef.current.clientWidth : svgWidth) - 70)
            )}px`,
            top: `${(activePoint.y / svgHeight) * 260 + 5}px`,
            backdropFilter: 'blur(4px)',
            background: 'rgba(var(--colors-canvas), 0.85)',
          }}
        >
          <span className="font-caption-mono text-mute text-[10px] uppercase">{activeData.date}</span>
          <span className="font-body-sm-strong text-ink">
            {activeData.tokens.toLocaleString()} <span className="font-caption text-body">tokens</span>
          </span>
        </div>
      )}
    </div>
  );
}
