/**
 * First-open loading screen: the animated AmpliNxt Foundation logo.
 * Used only by `app/loading.tsx`, which Next.js streams while the signed-in frame is still being
 * prepared on the server. Moving between pages afterwards shows the page skeletons instead.
 *
 * Everything is SVG + CSS (`LogoLoader.module.css`), with no JavaScript, so it moves before any script
 * has downloaded on a slow network and it works under a strict Content-Security-Policy.
 * Timed by CSS: it appears after 0.5 s, says "network is slow" at 6 s and offers "Try again" at 15 s.
 */
import styles from "./LogoLoader.module.css";
import { LOGO, SWOOSH_LINES } from "./logoShapes";

/** Gradient stops, so each gradient below stays on one line. */
const stops = (list: [number, string][]) => list.map(([offset, color]) => <stop key={offset} offset={offset} stopColor={color} />);

/** Sets when one part starts moving (seconds). */
const delay = (seconds: number) => ({ animationDelay: `${seconds.toFixed(2)}s` });

/** The three swooshes, back to front. `start` is when each begins to sweep in. */
const SWOOSHES = [
  { key: "pale", fill: "#c2efee", start: 0.65 },
  { key: "teal", fill: "url(#anx-teal)", start: 0.58 },
  { key: "navy", fill: "url(#anx-navy)", start: 0.5 },
] as const;

export function LogoLoader() {
  return (
    <div className={styles.screen} aria-busy="true">
      <div className={styles.content}>
        <svg className={styles.logo} viewBox="130 470 1650 860" role="img" aria-label="AmpliNxt Foundation, Nurturing Innovation">
          <defs>
            <linearGradient id="anx-navy" gradientUnits="userSpaceOnUse" x1="260" y1="0" x2="1230" y2="0">{stops([[0, "#18276e"], [0.12, "#19306f"], [0.5, "#1c9fae"], [1, "#c9f2f0"]])}</linearGradient>
            <linearGradient id="anx-teal" gradientUnits="userSpaceOnUse" x1="170" y1="0" x2="1270" y2="0">{stops([[0, "#43d6c9"], [0.5, "#1fb9c1"], [1, "#1a93a6"]])}</linearGradient>
            <linearGradient id="anx-arrow" gradientUnits="userSpaceOnUse" x1="1470" y1="690" x2="1700" y2="530">{stops([[0, "#d5f5f4"], [0.6, "#24c5ca"], [1, "#1fc3cc"]])}</linearGradient>
            <linearGradient id="anx-nxt" gradientUnits="userSpaceOnUse" x1="0" y1="625" x2="0" y2="845">{stops([[0, "#2dd0ca"], [0.45, "#22b0bd"], [1, "#1a467a"]])}</linearGradient>
            <linearGradient id="anx-shine">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            {/* Each swoosh: a mask that draws it in, and a clip that keeps the running light inside it */}
            {SWOOSHES.map(({ key, start }) => (
              <mask key={key} id={`anx-mask-${key}`} maskUnits="userSpaceOnUse" x="0" y="300" width="1932" height="1100">
                <path className={styles.sweep} style={delay(start)} pathLength={1} d={SWOOSH_LINES[key]} />
              </mask>
            ))}
            {SWOOSHES.map(({ key }) => (
              <clipPath key={key} id={`anx-clip-${key}`}>
                <use href={`#anx-${key}`} />
              </clipPath>
            ))}
            <clipPath id="anx-clip-word">
              {LOGO.word.concat(LOGO.nxt).map((_, i) => (
                <use key={i} href={`#anx-letter-${i}`} />
              ))}
            </clipPath>
          </defs>

          {SWOOSHES.map(({ key, fill }, i) => (
            <g key={key}>
              <path id={`anx-${key}`} mask={`url(#anx-mask-${key})`} fillRule="evenodd" clipRule="evenodd" fill={fill} d={LOGO[key]} />
              <g clipPath={`url(#anx-clip-${key})`}>
                <path className={styles.flow} style={delay(1.6 + (2 - i) * 0.18)} pathLength={1} d={SWOOSH_LINES[key]} />
              </g>
            </g>
          ))}
          <path className={styles.arrow} fill="url(#anx-arrow)" fillRule="evenodd" d={LOGO.arrow} />
          {/* Letters: the outline is drawn first, then filled ("AmpliNxt" one letter after another) */}
          {LOGO.word.concat(LOGO.nxt).map((d, i) => (
            <path key={i} id={`anx-letter-${i}`} className={styles.letter} style={delay(0.55 + i * 0.05)} pathLength={1} fillRule="evenodd" clipRule="evenodd"
              fill={i < LOGO.word.length ? "#17286b" : "url(#anx-nxt)"} d={d} />
          ))}
          <g className={styles.words} style={delay(1.2)}>
            <path fill="#8f8f91" fillRule="evenodd" d={LOGO.foundation} />
            <rect x="359" y="1205" width="1257" height="5" fill="#2b3550" />
            <path fill="#17286b" fillRule="evenodd" d={LOGO.tagline} />
          </g>
          <g clipPath="url(#anx-clip-word)">
            <rect className={styles.shine} x="-60" y="560" width="190" height="380" fill="url(#anx-shine)" />
          </g>
        </svg>

        <div className={styles.bar} aria-hidden="true">
          <i />
        </div>
        {/* The three messages share one spot; CSS swaps them as time passes */}
        <div className={styles.messages} role="status">
          <p className={styles.first}>Loading…</p>
          <p className={styles.slow}>Your network is slow. Still loading…</p>
          <p className={styles.stuck}>This is taking longer than usual.</p>
        </div>
        {/* A plain link to this same address: reloads the page even if JavaScript has not arrived */}
        <a className={styles.retry} href="">
          Try again
        </a>
      </div>
    </div>
  );
}
