const PETALS = [
  { left: '8%', delay: '0s', duration: '17s', size: 14, rotate: '12deg' },
  { left: '21%', delay: '3.5s', duration: '21s', size: 11, rotate: '-25deg' },
  { left: '38%', delay: '7s', duration: '18s', size: 13, rotate: '40deg' },
  { left: '54%', delay: '1.8s', duration: '23s', size: 15, rotate: '-10deg' },
  { left: '71%', delay: '5.5s', duration: '19s', size: 12, rotate: '30deg' },
  { left: '86%', delay: '2.2s', duration: '22s', size: 14, rotate: '-35deg' },
  { left: '94%', delay: '9s', duration: '20s', size: 10, rotate: '18deg' },
];

const SPARKLES = [
  { top: '14%', left: '12%', delay: '0s', duration: '4.2s', size: 5 },
  { top: '26%', left: '82%', delay: '1.4s', duration: '5.1s', size: 6 },
  { top: '52%', left: '7%', delay: '2.1s', duration: '4.8s', size: 4 },
  { top: '68%', left: '91%', delay: '0.6s', duration: '4.5s', size: 5 },
  { top: '81%', left: '24%', delay: '3s', duration: '5.4s', size: 4 },
  { top: '38%', left: '76%', delay: '2.6s', duration: '3.9s', size: 4 },
];

export function AmbientBackdrop() {
  return (
    <div
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle floating rose petals */}
      {PETALS.map((petal, idx) => (
        <span
          key={`petal-${idx}`}
          className="animate-petal absolute -top-8 rounded-[60%_40%_65%_35%/55%_45%_55%_45%]"
          style={{
            left: petal.left,
            width: petal.size,
            height: petal.size * 1.25,
            animationDelay: petal.delay,
            animationDuration: petal.duration,
            background:
              idx % 2 === 0
                ? 'linear-gradient(135deg, rgba(244,220,224,0.85), rgba(200,150,155,0.45))'
                : 'linear-gradient(135deg, rgba(255,245,247,0.9), rgba(212,165,154,0.42))',
            boxShadow: '0 2px 6px rgba(200,150,155,0.18)',
            transform: `rotate(${petal.rotate})`,
          }}
        />
      ))}

      {/* Soft golden sparkles */}
      {SPARKLES.map((spark, idx) => (
        <span
          key={`spark-${idx}`}
          className="animate-twinkle absolute rounded-full"
          style={{
            top: spark.top,
            left: spark.left,
            width: spark.size,
            height: spark.size,
            animationDelay: spark.delay,
            animationDuration: spark.duration,
            background: 'radial-gradient(circle, #E6C1A8 0%, rgba(212,165,154,0) 75%)',
          }}
        />
      ))}
    </div>
  );
}
