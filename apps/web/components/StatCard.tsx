"use client";

// One big number + label. Fades/slides in with Framer Motion when it
// scrolls into view (whileInView), once only.
import { motion } from "framer-motion";

export default function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
      className="rounded-2xl border border-white/10 bg-surface p-6 text-center"
    >
      <p className="text-3xl font-black text-accent sm:text-4xl">{value}</p>
      <p className="mt-1 text-sm font-semibold uppercase tracking-wider text-white/60">{label}</p>
    </motion.div>
  );
}
