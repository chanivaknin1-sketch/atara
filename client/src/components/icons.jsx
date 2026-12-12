// אייקונים בקו (לפי קבצי העיצוב)
const paths = {
  home: <><path d="M3 11 12 3l9 8" /><path d="M5 10v10h14V10" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  scissors: <><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></>,
  users: <><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1" /><path d="M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6" /></>,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></>,
  card: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M8 17v-5M13 17V8M18 17v-9" /></>,
  shield: <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />,
  logout: <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h11" />,
  plus: <path d="M12 5v14M5 12h14" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  bell: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 3v9l6 3" /></>,
  userPlus: <><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1" /><path d="M19 8v6M16 11h6" /></>,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  chevron: <path d="m15 18-6-6 6-6" />,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />,
  truck: <><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></>,
};

export function Icon({ name, size = 22, stroke = 1.9, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {paths[name]}
    </svg>
  );
}

// סמל: שתי A חופפות עם נקודה מעל כל אחת – צורת כתר
export function Mark({ size = 30, a = '#4A2E5C', b = '#C2507A' }) {
  return (
    <svg viewBox="0 -18 120 118" width={size} height={size} aria-hidden="true">
      <polygon points="0,100 5,100 37,9 60,100 73,100 41,0 33,0" fill={a} />
      <polygon points="47,100 52,100 84,9 107,100 120,100 88,0 80,0" fill={b} />
      <circle cx="37" cy="-10" r="4.5" fill={a} />
      <circle cx="84" cy="-10" r="4.5" fill={b} />
    </svg>
  );
}

// לוגו ATARA: שלוש A בלי קו אמצעי, וכתר ורוד מעל ה-A האמצעית
export function Logo({ size = 110, color = '#F2E8DC', crown = '#E8A0BC', animate = false }) {
  const A = (
    <svg viewBox="0 0 72 100" aria-hidden="true" style={{ display: 'inline-block', height: '0.64em', width: '0.56em', overflow: 'visible' }}>
      <polygon points="0,100 5,100 37,9 60,100 73,100 41,0 33,0" fill={color} />
    </svg>
  );
  return (
    <div dir="ltr" role="img" aria-label="ATARA" className={animate ? 'fade-up' : ''}
      style={{ display: 'flex', alignItems: 'baseline', gap: '0.1em', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 500, fontSize: size, lineHeight: 1, color }}>
      {A}<span>T</span>
      <span style={{ position: 'relative', display: 'inline-flex' }}>
        {A}
        <svg viewBox="0 0 40 22" aria-hidden="true" className={animate ? 'crown-drop' : ''}
          style={{ position: 'absolute', width: '0.34em', height: '0.19em', top: '-0.3em', left: '50%', marginLeft: '-0.17em' }}>
          <path d="M2 20 L6 4 L14 13 L20 2 L26 13 L34 4 L38 20 Z" fill={crown} />
        </svg>
      </span>
      <span>R</span>{A}
    </div>
  );
}
