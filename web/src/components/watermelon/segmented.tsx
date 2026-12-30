/**
 * Based on "Continuous Tabs" by Watermelon UI (MIT), https://ui.watermelon.sh
 * Changed for this site: these are choices rather than tabs, so they are radio
 * buttons underneath and the arrow keys work. Colours follow the page.
 */
import { LayoutGroup, motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string> {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  const group = useId();
  return (
    <LayoutGroup id={group}>
      <div role="radiogroup" aria-label={label} className={cn("inline-flex max-w-full rounded-full bg-panel p-1", className)}>
        {options.map((option) => {
          const active = option.id === value;
          return (
            <label
              key={option.id}
              className="relative flex cursor-pointer items-center rounded-full px-4 py-2.5 has-focus-visible:outline-3 has-focus-visible:outline-missed"
            >
              <input
                type="radio"
                name={group}
                className="sr-only"
                checked={active}
                onChange={() => onChange(option.id)}
              />
              {active && (
                <motion.span
                  layoutId="active-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.9 }}
                  className="absolute inset-0 rounded-full bg-brand"
                />
              )}
              <span
                className={cn(
                  "relative whitespace-nowrap font-medium text-[15px] transition-colors duration-150",
                  active ? "text-white" : "text-soft hover:text-ink"
                )}
              >
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
