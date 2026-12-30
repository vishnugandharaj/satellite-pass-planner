import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import DotField from "@/components/reactbits/DotField";
import { type Forecast, REPO, clock, day } from "@/lib/data";
import { DishHead } from "@/story/art";

const GITHUB = "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";
const LINKEDIN = "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452z";

const LINKS = [
  { id: "github", href: REPO, title: "Read the code", text: "satellite-pass-planner on GitHub", mark: GITHUB, tile: "bg-white text-[#12292d]" },
  { id: "linkedin", href: "https://www.linkedin.com/in/vishnugandharaj", title: "Meet the maker", text: "Vishnu Kanth Gandharaj on LinkedIn", mark: LINKEDIN, tile: "bg-sky text-[#0b2745]" },
] as const;

/** Night again. The antenna from the opening turns to whichever link is chosen. */
export function Contact({ forecast }: { forecast: Forecast }) {
  const [aim, setAim] = useState<"github" | "linkedin">("github");
  const oldest = [...forecast.satellites].sort((a, b) => a.orbit_epoch.localeCompare(b.orbit_epoch))[0].orbit_epoch;
  const side = aim === "github" ? -1 : 1;
  return (
    <footer className="relative isolate overflow-clip bg-deep text-white">
      <div className="absolute inset-0 -z-20 opacity-70" aria-hidden="true">
        <DotField pattern="scatter" dotRadius={1} dotSpacing={34} gradientFrom="#cfe2e4" gradientTo="#7db8f5" bulgeStrength={0.25}
          cursorRadius={220} waveAmplitude={0} sparkle glowIntensity={0} baseOpacity={0.5} holdToZoom={false} />
      </div>
      <div className="shell pt-24 lg:pt-32">
        <h2 className="text-center text-[clamp(48px,8vw,112px)] leading-none tracking-[-0.04em]">Make contact</h2>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:mt-16">
          {LINKS.map((link) => (
            <a key={link.id} href={link.href} onPointerEnter={() => setAim(link.id)} onFocus={() => setAim(link.id)}
              className={`press group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-[28px] p-7 lg:min-h-[340px] lg:p-9 ${link.tile}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute -top-8 -right-8 size-56 fill-current opacity-[0.13] transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:scale-105 lg:size-80"><path d={link.mark} /></svg>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute top-7 left-7 size-14 fill-current lg:top-9 lg:left-9 lg:size-16"><path d={link.mark} /></svg>
              <span className="flex items-end justify-between gap-4">
                <span>
                  <span className="block font-semibold text-[clamp(32px,3.8vw,54px)] leading-none tracking-[-0.03em]">{link.title}</span>
                  <span className="mt-3 block text-[17px] opacity-80">{link.text}</span>
                </span>
                <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[#0b2745] text-white transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:-translate-y-1">
                  <ArrowUpRight className="size-7" aria-hidden="true" />
                </span>
              </span>
            </a>
          ))}
        </div>
      </div>
      <div className="relative h-[230px] lg:h-[260px]" aria-hidden="true">
        <svg viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 -z-10 size-full overflow-visible">
          <g className="transition-transform duration-500 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none" style={{ transformOrigin: "600px 156px", transform: `rotate(${side * 52}deg)` }}>
            <path d="M600 118L548 -240H652Z" fill="var(--color-sky)" opacity="0.4" />
          </g>
          <rect x="-1200" y="200" width="3600" height="400" fill="var(--color-deeper)" />
          <g transform="translate(600 156)">
            <path d="M-15 46L-3 4H3L15 46Z" fill="#fff" />
            <g className="transition-transform duration-500 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none" style={{ transform: `rotate(${side * 52}deg)` }}><DishHead /></g>
          </g>
        </svg>
      </div>
      <p className="bg-deeper px-5 pb-8 text-center text-[15px] text-mist">
        Forecast starts {day(forecast.start_ts)}, {clock(forecast.start_ts)} JST. Oldest orbit measurement: {day(Date.parse(`${oldest.slice(0, 19)}Z`) / 1000)}. Orbit data: CelesTrak. Map outline: Natural Earth.
      </p>
    </footer>
  );
}
