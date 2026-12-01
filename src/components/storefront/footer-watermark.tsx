"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";

export function FooterWatermark() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPointer({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPointer((prev) => ({ ...prev, active: false }))}
      aria-hidden="true"
      className="relative mt-6 select-none overflow-hidden border-t border-dashed border-white/15 pt-4 pb-2"
    >
      {/* Vertical blueprint construction lines */}
      <div className="pointer-events-none relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative border-x border-b border-dashed border-white/15 px-2 py-4 sm:px-4 sm:py-6">
          {/* Base hatched blueprint SVG with continuous gentle pulse */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full"
          >
            <motion.div
              animate={{
                opacity: [0.45, 1, 0.45],
                scale: [0.995, 1.012, 0.995],
              }}
              transition={{
                duration: 3.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="w-full"
            >
              <svg
                viewBox="0 0 1200 220"
                className="h-auto w-full overflow-visible"
                role="img"
                aria-label="Savora architectural watermark"
              >
                <defs>
                  <pattern
                    id="savora-hatch-base"
                    width="8"
                    height="8"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="rgba(250, 249, 246, 0.26)"
                      strokeWidth="2.4"
                    />
                  </pattern>
                  <pattern
                    id="savora-hatch-gold"
                    width="8"
                    height="8"
                    patternTransform="rotate(45 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="rgba(217, 142, 47, 0.72)"
                      strokeWidth="2.6"
                    />
                  </pattern>
                </defs>

                {/* Dashed vertical divider between monogram & wordmark */}
                <line
                  x1="210"
                  y1="-16"
                  x2="210"
                  y2="230"
                  stroke="rgba(255,255,255,0.12)"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />

                {/* Geometric split-circle monogram on the left */}
                <motion.g
                  animate={{ rotate: [0, 6, 0, -6, 0] }}
                  transition={{
                    duration: 6,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  style={{ transformOrigin: "105px 112px" }}
                >
                  <circle
                    cx="105"
                    cy="112"
                    r="88"
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  {/* Left upper semi-circle */}
                  <path
                    d="M 105 24 A 66 66 0 0 0 105 156 Z"
                    fill="url(#savora-hatch-base)"
                  />
                  {/* Right lower semi-circle */}
                  <path
                    d="M 105 68 A 66 66 0 0 1 105 200 Z"
                    fill="url(#savora-hatch-base)"
                  />
                </motion.g>

                {/* Giant diagonal-hatched lowercase 'savora' wordmark */}
                <text
                  x="236"
                  y="186"
                  fill="url(#savora-hatch-base)"
                  fontFamily="var(--font-plus-jakarta), ui-sans-serif, system-ui, sans-serif"
                  fontWeight="800"
                  fontSize="232"
                  letterSpacing="-9"
                >
                  savora
                </text>
              </svg>
            </motion.div>

            {/* Cursor-tracked warm gold hatch spotlight overlay */}
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: pointer.active ? 1 : 0,
                WebkitMaskImage: `radial-gradient(240px circle at ${pointer.x}px ${pointer.y}px, black 0%, transparent 75%)`,
                maskImage: `radial-gradient(240px circle at ${pointer.x}px ${pointer.y}px, black 0%, transparent 75%)`,
              }}
            >
              <svg
                viewBox="0 0 1200 220"
                className="h-auto w-full overflow-visible"
              >
                <g>
                  <path
                    d="M 105 24 A 66 66 0 0 0 105 156 Z"
                    fill="url(#savora-hatch-gold)"
                  />
                  <path
                    d="M 105 68 A 66 66 0 0 1 105 200 Z"
                    fill="url(#savora-hatch-gold)"
                  />
                </g>
                <text
                  x="236"
                  y="186"
                  fill="url(#savora-hatch-gold)"
                  fontFamily="var(--font-plus-jakarta), ui-sans-serif, system-ui, sans-serif"
                  fontWeight="800"
                  fontSize="232"
                  letterSpacing="-9"
                >
                  savora
                </text>
              </svg>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
