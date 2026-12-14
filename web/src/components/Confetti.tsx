/** A short burst of dice-coloured pieces; hidden with reduced motion (src/index.css). */
export function Confetti() {
  const colors = ["#c2410c", "#0f766e", "#f59e0b", "#db2777", "#2563eb", "#7c3aed"];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-20 h-72 overflow-hidden"
    >
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className="confetti-piece absolute top-0 block size-2.5 rounded-[3px]"
          style={{
            left: `${(i * 53) % 100}%`,
            background: colors[i % colors.length],
            animationDelay: `${(i % 6) * 90}ms`,
          }}
        />
      ))}
    </div>
  );
}
