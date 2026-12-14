/** A table seen from above: six seats, cards and a die. Drawn, not photographed. */
export function TableIllustration({ className = "" }: { className?: string }) {
  const seats = [
    { x: 160, y: 34, color: "#c2410c" },
    { x: 262, y: 92, color: "#0f766e" },
    { x: 262, y: 208, color: "#f59e0b" },
    { x: 160, y: 266, color: "#7c3aed" },
    { x: 58, y: 208, color: "#db2777" },
    { x: 58, y: 92, color: "#2563eb" },
  ];
  return (
    <svg viewBox="0 0 320 300" className={`pop-in ${className}`} aria-hidden="true">
      <circle cx="160" cy="150" r="96" fill="#e9c9a8" />
      <circle cx="160" cy="150" r="86" fill="#f3dcc2" />
      {seats.map((s, i) => (
        <g key={i}>
          <circle cx={s.x} cy={s.y} r="26" fill={s.color} />
          <circle cx={s.x} cy={s.y - 6} r="8" fill="#fff7ee" opacity="0.9" />
          <path d={`M${s.x - 13} ${s.y + 14} q13 -14 26 0`} fill="#fff7ee" opacity="0.9" />
        </g>
      ))}
      <rect
        x="112"
        y="118"
        width="34"
        height="48"
        rx="5"
        fill="#fff"
        transform="rotate(-12 129 142)"
      />
      <rect
        x="122"
        y="122"
        width="34"
        height="48"
        rx="5"
        fill="#0f766e"
        transform="rotate(6 139 146)"
      />
      <rect
        x="168"
        y="150"
        width="30"
        height="30"
        rx="7"
        fill="#c2410c"
        transform="rotate(14 183 165)"
      />
      <g fill="#fff7ee" transform="rotate(14 183 165)">
        <circle cx="176" cy="157" r="3" />
        <circle cx="183" cy="165" r="3" />
        <circle cx="190" cy="173" r="3" />
      </g>
      <path d="M190 116 202 108 214 116 214 130 202 138 190 130Z" fill="#f59e0b" />
    </svg>
  );
}
