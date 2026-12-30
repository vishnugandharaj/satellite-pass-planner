/** The horizon between the night of the story and the daylight of the dashboard. */
export function Sunrise() {
  const bands = [["#8c3557", 0], ["#c94c55", 62], ["#f0764f", 120], ["#fca468", 172], ["#ffcf9e", 218]] as const;
  return (
    <div aria-hidden="true" className="sky-sunrise relative -mb-px overflow-hidden" style={{ background: "rgb(92 42 85)" }}>
      <svg viewBox="0 0 1440 330" preserveAspectRatio="none" className="-mb-px block h-[clamp(150px,24vw,330px)] w-full">
        {bands.map(([colour, y]) => (
          <path key={colour} d={`M0 330V${y + 96}Q720 ${y - 74} 1440 ${y + 96}V330Z`} fill={colour} />
        ))}
        <path d="M0 330V350Q720 190 1440 350V330Z" fill="var(--c-surface)" />
      </svg>
    </div>
  );
}
