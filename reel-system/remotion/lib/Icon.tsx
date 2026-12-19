import React from "react";

// Simple stroke icons drawn in code (24x24 grid). Add new ones here and list them in remotion/scenes/README.md.
const P: Record<string, React.ReactNode> = {
  brain: (<>
    <path d="M9 4.5a3 3 0 0 0-3 3v.2A3 3 0 0 0 4 10.5a3 3 0 0 0 1 2.3A3 3 0 0 0 6.5 18 2.8 2.8 0 0 0 9 19.5 2.5 2.5 0 0 0 12 18V6a2.5 2.5 0 0 0-3-1.5Z" />
    <path d="M15 4.5a3 3 0 0 1 3 3v.2a3 3 0 0 1 2 2.8 3 3 0 0 1-1 2.3 3 3 0 0 1-1.5 5.2 2.8 2.8 0 0 1-2.5 1.5A2.5 2.5 0 0 1 12 18" />
    <path d="M9 9.5c1 0 1.8.6 2 1.5M15 9.5c-1 0-1.8.6-2 1.5M8.5 14c.9.2 1.6.8 1.8 1.6M15.5 14c-.9.2-1.6.8-1.8 1.6" />
  </>),
  book: (<>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5Z" />
    <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5Z" />
  </>),
  clock: (<><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></>),
  calendar: (<><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></>),
  check: (<path d="M5 12.5l4.5 4.5L19 7.5" />),
  cross: (<path d="M6 6l12 12M18 6L6 18" />),
  bolt: (<path d="M13 3L5 13.5h6L10 21l8-10.5h-6Z" />),
  chart: (<><path d="M4 4v16h16" /><path d="M7 8c3 0 3.5 7 7 7.5 2.5.3 3.5-1 5-1.5" /></>),
  quiz: (<><rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="M9.5 9a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.1v.5" /><path d="M12 16.2v.3" /></>),
  phone: (<><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>),
  repeat: (<><path d="M17 2.5l3 3-3 3" /><path d="M4 11.5v-1a5 5 0 0 1 5-5h11" /><path d="M7 21.5l-3-3 3-3" /><path d="M20 12.5v1a5 5 0 0 1-5 5H4" /></>),
  person: (<><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" /></>),
  flask: (<><path d="M9 3h6M10 3v6l-5.2 9A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-3L14 9V3" /><path d="M7.5 15h9" /></>),
  star: (<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z" />),
  eye: (<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>),
  pen: (<><path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5Z" /><path d="M13.5 7l3 3" /></>),
  hourglass: (<><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" /></>),
  sparkle: (<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" />),
  target: (<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></>),
  heart: (<path d="M12 20s-7.5-4.6-7.5-10.2A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20Z" />),
  lungs: (<><path d="M12 3v8" /><path d="M12 9.5c-1.6.3-2.6 1.4-3.6 3C7.2 14.6 6 17.6 6 19.4c0 1 .8 1.6 1.8 1.4C10 20.3 11 18.8 11 16.4v-4" />
    <path d="M12 9.5c1.6.3 2.6 1.4 3.6 3 1.2 2.1 2.4 5.1 2.4 6.9 0 1-.8 1.6-1.8 1.4C14 20.3 13 18.8 13 16.4v-4" /></>),
  snow: (<><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" />
    <path d="M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2M4.4 10.6l3.1-1-.6-3.3M19.6 13.4l-3.1 1 .6 3.3M4.4 13.4l3.1 1-.6 3.3M19.6 10.6l-3.1-1 .6-3.3" /></>),
  thermo: (<><path d="M10 4.5a2 2 0 0 1 4 0v9.3a4 4 0 1 1-4 0Z" /><path d="M12 9v7.5" /><circle cx="12" cy="17" r="1.4" /></>),
};

export const ICONS = Object.keys(P);

export const Icon: React.FC<{ name: string; size?: number; color?: string; stroke?: number; style?: React.CSSProperties; draw?: number }> = ({
  name, size = 48, color = "#fff", stroke = 1.8, style, draw = 1,
}) => {
  const body = P[name] || P.sparkle;
  // `draw` 0..1 animates the stroke on (path length normalised with pathLength=1)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" style={{ overflow: "visible", ...style }}>
      <g style={{ strokeDasharray: draw < 1 ? 1 : undefined }}>
        {React.Children.map((body as any).props?.children ?? body, (c: any) =>
          React.isValidElement(c) ? React.cloneElement(c as any, { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - draw }) : c,
        )}
      </g>
    </svg>
  );
};
