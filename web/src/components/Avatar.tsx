interface Props {
  name: string;
  color: string;
  size?: string;
  /** Hidden until the reveal: a soft blur and a question mark instead of a face. */
  hidden?: boolean;
  className?: string;
}

/**
 * A drawn, smiling face in the person's colour: friendlier than an initial and
 * never a photo of a stranger (docs/ux-guidelines.md, section 4).
 */
export function Avatar({ name, color, size = "size-10", hidden = false, className = "" }: Props) {
  return (
    <span
      className={`relative inline-flex ${size} shrink-0 overflow-hidden rounded-full border-2 border-surface ${className}`}
      style={{ background: hidden ? "var(--line)" : color }}
      aria-hidden="true"
      title={hidden ? undefined : name}
    >
      <svg
        viewBox="0 0 40 40"
        className={`size-full ${hidden ? "scale-110 blur-[3px]" : ""}`}
        aria-hidden="true"
      >
        <circle cx="20" cy="21" r="12" fill="#fff7ee" opacity={hidden ? 0.5 : 0.95} />
        {!hidden && (
          <>
            <circle cx="15.5" cy="19" r="1.7" fill="#2a211c" />
            <circle cx="24.5" cy="19" r="1.7" fill="#2a211c" />
            <path
              d="M15 24.2q5 4.4 10 0"
              fill="none"
              stroke="#2a211c"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="12.8" cy="23.4" r="1.6" fill={color} opacity="0.35" />
            <circle cx="27.2" cy="23.4" r="1.6" fill={color} opacity="0.35" />
          </>
        )}
      </svg>
      {hidden && (
        <span className="absolute inset-0 flex items-center justify-center text-sm font-black text-muted">
          ?
        </span>
      )}
    </span>
  );
}
