"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";

const EASE_ENTER: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface MotionRevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

export function MotionReveal({
  children,
  delay = 0,
  y = 18,
  className,
}: MotionRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.52, delay, ease: EASE_ENTER }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
