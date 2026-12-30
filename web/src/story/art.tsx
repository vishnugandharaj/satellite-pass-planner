/** The satellite and dish drawings shared by every scene. */
import type { Ref } from "react";

export function SatelliteArt({ colour, ref, scale = 1 }: { colour: string; ref?: Ref<SVGGElement>; scale?: number }) {
  return (
    <g ref={ref}>
      <g transform={`rotate(-18) scale(${scale})`}>
        <path d="M-9 0H9" stroke="#fff" strokeWidth="2.5" />
        <g fill={colour} stroke="#fff" strokeWidth="1.2">
          <rect x="-29" y="-7" width="19" height="14" rx="1.5" />
          <rect x="10" y="-7" width="19" height="14" rx="1.5" />
        </g>
        <path d="M-19.5-7V7M19.5-7V7" stroke="#fff" strokeWidth="1" />
        <rect x="-7" y="-9" width="14" height="18" rx="3" fill="#fff" stroke="#12292d" strokeWidth="1.4" />
        <circle cy="3" r="2.6" fill="#12292d" />
      </g>
    </g>
  );
}

export function DishHead({ colour = "#fff" }: { colour?: string }) {
  return (
    <>
      <path d="M-34-16Q0 22 34-16Z" fill={colour} />
      <path d="M-20-14L0-34L20-14M0-34V0" stroke={colour} strokeWidth="2.5" fill="none" />
      <circle cy="-35" r="4.5" fill={colour} />
    </>
  );
}

export function DishArt({ ref, colour = "#fff" }: { ref?: Ref<SVGGElement>; colour?: string }) {
  return (
    <g>
      <path d="M-15 46L-3 4H3L15 46Z" fill={colour} />
      <g ref={ref}><DishHead colour={colour} /></g>
    </g>
  );
}
