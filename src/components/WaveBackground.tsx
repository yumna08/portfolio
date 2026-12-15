"use client";

import { motion } from "framer-motion";

type WaveBackgroundProps = {
  gradientId: string;
  animatePathLength?: boolean;
};

const PRIMARY_WAVES = [
  "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
  "M 0,250 Q 300,100 600,250 T 1200,250 L 1200,600 L 0,600 Z",
  "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
  "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
  "M 0,300 Q 300,150 600,300 T 1200,300 L 1200,600 L 0,600 Z",
];

const SECONDARY_WAVES = [
  "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
  "M 0,280 Q 300,130 600,280 T 1200,280 L 1200,600 L 0,600 Z",
  "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
  "M 0,420 Q 300,270 600,420 T 1200,420 L 1200,600 L 0,600 Z",
  "M 0,350 Q 300,200 600,350 T 1200,350 L 1200,600 L 0,600 Z",
];

/** Animated SVG wave background shared across classic dark-theme sections. */
export default function WaveBackground({
  gradientId,
  animatePathLength = true,
}: WaveBackgroundProps) {
  return (
    <motion.svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMidYMid slice"
      animate={animatePathLength ? { pathLength: [0, 1, 0] } : undefined}
      transition={animatePathLength ? { repeat: Infinity, duration: 8, ease: "easeInOut" } : undefined}
    >
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
        </linearGradient>
      </defs>
      <motion.path
        d={PRIMARY_WAVES[0]}
        fill={`url(#${gradientId})`}
        animate={{ d: PRIMARY_WAVES }}
        transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
      />
      <motion.path
        d={SECONDARY_WAVES[0]}
        fill="rgba(255,255,255,0.03)"
        animate={{ d: SECONDARY_WAVES }}
        transition={{ repeat: Infinity, duration: 12, ease: "easeInOut", delay: 0.5 }}
      />
    </motion.svg>
  );
}
