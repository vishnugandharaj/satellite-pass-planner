/**
 * Based on RollingNumber from "Range Selection Slider" by Watermelon UI (MIT),
 * https://ui.watermelon.sh
 * Changed for this site: takes ready-made text such as "02:41:09", sizes itself
 * from the font, and hides the rolling digits from screen readers.
 */
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

function DigitColumn({ digit }: { digit: number }) {
  return (
    <span className="relative inline-block h-[1.15em] w-[0.64em] overflow-hidden">
      <motion.span
        initial={false}
        animate={{ y: `${-digit * 10}%` }}
        transition={{ type: "spring", stiffness: 260, damping: 30, mass: 0.6 }}
        className="absolute top-0 left-0 flex w-full flex-col items-center"
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="flex h-[1.15em] items-center justify-center">
            {i}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

export function RollingNumber({ text, className }: { text: string; className?: string }) {
  return (
    <span aria-hidden="true" style={{ lineHeight: 1.15 }} className={cn("inline-flex tabular-nums", className)}>
      {[...text].map((char, i) =>
        /\d/.test(char) ? <DigitColumn key={i} digit={Number(char)} /> : <span key={i} className="h-[1.15em]">{char}</span>
      )}
    </span>
  );
}
