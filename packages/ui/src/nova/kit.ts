/**
 * The libraries Nova's screens are drawn with, passed through the design system so apps never import them
 * directly (ADR-0019): motion, icons, the class joiner and the chart parts.
 */
export { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
export { default as clsx } from 'clsx';
export * from 'lucide-react';
export {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
