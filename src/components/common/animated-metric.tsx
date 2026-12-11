"use client";

import { useEffect } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";

export function AnimatedMetric({ value }: { value: string }) {
  const target = /^-?\d+$/.test(value) ? Number(value) : null;
  const count = useMotionValue(0);
  const display = useTransform(count, (current) => Math.round(current).toLocaleString("fr-FR"));
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (target === null || reduceMotion) return;
    const controls = animate(count, target, { duration: 0.8, ease: "easeOut" });
    return () => controls.stop();
  }, [count, reduceMotion, target]);

  if (target === null || reduceMotion) return <>{value}</>;
  return <motion.span>{display}</motion.span>;
}
