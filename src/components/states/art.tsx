/** Decorative illustrations of the system pages (brand navy and teal). They are hidden from screen readers by their wrappers. */

/** 404: a signpost pointing two ways. */
export function SignpostArt() {
  return (
    <svg className="relative w-40 h-40 sm:w-44 sm:h-44" fill="none" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="100" cy="172" fill="#dde9ff" rx="46" ry="8" />
      <rect fill="#0d468d" height="118" rx="4" width="12" x="94" y="54" />
      <path d="M94 58C94 55.79 95.79 54 98 54H102C104.21 54 106 55.79 106 58V66H94V58Z" fill="#003068" />
      <g transform="rotate(-6 100 76)">
        <path d="M38 64H138L152 76L138 88H38C34.69 88 32 85.31 32 82V70C32 66.69 34.69 64 38 64Z" fill="#216772" />
        <rect fill="#acedfa" height="6" rx="3" width="64" x="46" y="73" />
      </g>
      <g transform="rotate(14 104 114)">
        <path d="M162 100H68L54 112L68 124H162C165.31 124 168 121.31 168 118V106C168 102.69 165.31 100 162 100Z" fill="#0d468d" />
        <rect fill="#d7e2ff" height="6" rx="3" width="66" x="82" y="109" />
      </g>
      <circle cx="100" cy="76" fill="#f8f9ff" r="3" />
      <circle cx="100" cy="112" fill="#f8f9ff" r="3" />
      <path d="M148 44L154 38M158 52L166 50M44 46L38 40" stroke="#90d1dd" strokeLinecap="round" strokeWidth="3" />
    </svg>
  );
}

/** 500: two tangled paths. */
export function TangledPathsArt() {
  return (
    <svg className="w-40 h-28" fill="none" viewBox="0 0 160 112" xmlns="http://www.w3.org/2000/svg">
      <path d="M18 76C34 76 38 40 56 40C74 40 68 78 86 78C104 78 96 34 116 34C132 34 134 58 144 58" stroke="#0d468d" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" />
      <path d="M22 44C40 44 46 82 66 82C86 82 78 32 98 32C116 32 114 74 138 74" stroke="#216772" strokeDasharray="6 4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.5" />
      <rect fill="#003068" height="14" rx="3" width="12" x="10" y="69" />
      <rect fill="#003068" height="14" rx="3" width="12" x="138" y="51" />
      <circle cx="80" cy="56" fill="#f8a33d" r="6" />
    </svg>
  );
}

/** Offline: a Wi-Fi signal crossed out. */
export function WifiOffArt() {
  return (
    <svg className="w-36 h-36" fill="none" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
      <circle cx="80" cy="80" r="68" fill="#eff4ff" />
      <circle cx="80" cy="80" r="52" stroke="#dde9ff" strokeDasharray="4 4" strokeWidth="1.5" />
      <path d="M36 66C48.5 53.5 63.5 47 80 47C96.5 47 111.5 53.5 124 66" stroke="#003068" strokeLinecap="round" strokeWidth="5" />
      <path d="M51 82C59.5 73.5 69.2 69 80 69C90.8 69 100.5 73.5 109 82" stroke="#216772" strokeLinecap="round" strokeWidth="5" />
      <path d="M66 98C70 94 74.8 92 80 92C85.2 92 90 94 94 98" stroke="#003068" strokeLinecap="round" strokeWidth="5" />
      <circle cx="80" cy="112" r="5.5" fill="#216772" />
      <path d="M38 122L122 38" stroke="#ffffff" strokeLinecap="round" strokeWidth="10" />
      <path d="M38 122L122 38" stroke="#003068" strokeLinecap="round" strokeWidth="5" />
    </svg>
  );
}

/** Maintenance: a tower crane lifting a panel. */
export function CraneArt() {
  return (
    <svg className="w-48 h-40" fill="none" viewBox="0 0 220 180" xmlns="http://www.w3.org/2000/svg">
      <rect fill="#dde9ff" height="6" rx="3" width="172" x="24" y="152" />
      <rect fill="#0d468d" height="14" rx="2" width="28" x="66" y="138" />
      <rect fill="#003068" height="104" width="12" x="74" y="34" />
      <path d="M74 52L86 64M86 52L74 64M74 76L86 88M86 76L74 88M74 100L86 112M86 100L74 112" stroke="#90b7ff" strokeLinecap="round" strokeWidth="2" />
      <path d="M32 34H188L178 22H42L32 34Z" fill="#0d468d" />
      <path d="M80 14L44 34M80 14L176 34" stroke="#216772" strokeLinecap="round" strokeWidth="2.5" />
      <circle cx="80" cy="14" fill="#216772" r="4" />
      <rect fill="#216772" height="12" rx="2" width="20" x="38" y="34" />
      <rect fill="#acedfa" height="14" rx="2" width="20" x="70" y="24" />
      <g className="crane-load">
        <rect fill="#216772" height="6" rx="2" width="14" x="142" y="34" />
        <line stroke="#0d468d" strokeDasharray="3 2" strokeWidth="2" x1="149" x2="149" y1="40" y2="82" />
        <path d="M145 82H153L149 90L145 82Z" fill="#216772" />
        <rect fill="#216772" height="24" rx="4" width="36" x="131" y="90" />
        <rect fill="#acedfa" height="4" rx="2" width="26" x="136" y="96" />
        <rect fill="#90d1dd" height="4" rx="2" width="16" x="136" y="104" />
      </g>
      <circle cx="184" cy="28" fill="#f8a33d" r="3.5" />
    </svg>
  );
}
