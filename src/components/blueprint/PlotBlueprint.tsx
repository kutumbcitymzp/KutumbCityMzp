import type { Plot } from "@/types/plot";

export function PlotBlueprint({ plot }: { plot: Plot }) {
  const w = 220;
  const h = 160;
  const pad = 36;

  return (
    <div className="overflow-hidden rounded-lg border border-blue-900 bg-[#0a1733]">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-48 w-full">
        <defs>
          <pattern id="grid" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#1d3a6b" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width={w} height={h} fill="url(#grid)" />

        {[-1, 0, 1].map((dx) =>
          [-1, 0, 1].map((dy) => {
            if (dx === 0 && dy === 0) return null;
            const nx = w / 2 + dx * (w - pad * 2.4);
            const ny = h / 2 + dy * (h - pad * 2.4);
            return (
              <rect
                key={`${dx}-${dy}`}
                x={nx - (w - pad * 2) / 2}
                y={ny - (h - pad * 2) / 2}
                width={w - pad * 2}
                height={h - pad * 2}
                fill="none"
                stroke="#27417a"
                strokeDasharray="3 3"
                opacity={0.35}
              />
            );
          }),
        )}

        <rect
          x={pad}
          y={pad}
          width={w - pad * 2}
          height={h - pad * 2}
          fill="rgba(6,182,212,0.12)"
          stroke="white"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />

        <text x={w / 2} y={pad - 10} textAnchor="middle" fill="#67e8f9" fontSize="9" fontFamily="monospace">
          {plot.dimensions.width}
        </text>
        <text
          x={pad - 8}
          y={h / 2}
          textAnchor="middle"
          fill="#67e8f9"
          fontSize="9"
          fontFamily="monospace"
          transform={`rotate(-90 ${pad - 8} ${h / 2})`}
        >
          {plot.dimensions.length}
        </text>

        <text x={w / 2} y={h / 2 + 4} textAnchor="middle" fill="white" fontSize="11" fontWeight="bold" fontFamily="monospace">
          #{plot.plotNumber}
        </text>
      </svg>
    </div>
  );
}
