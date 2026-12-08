export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * A short confetti burst for happy moments (a post was published, an item got back to its owner).
 * Bursts from the top of `from`, or from the upper middle of the screen. Skipped when the user prefers reduced motion.
 */
export function celebrate(from?: Element | null) {
  if (prefersReducedMotion() || typeof document === 'undefined' || !document.body.animate) return;

  const rect = from?.getBoundingClientRect();
  const x0 = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const y0 = rect ? rect.top + Math.min(rect.height / 2, 48) : window.innerHeight / 3;

  const css = getComputedStyle(document.documentElement);
  const colors = ['--primary', '--found', '--lost', '--warn']
    .map((name) => css.getPropertyValue(name).trim())
    .filter(Boolean)
    .concat('#ffd166', '#5ec8f2');

  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);

  const count = window.innerWidth < 540 ? 60 : 90;
  const gravity = 1100; // px/s²
  const steps = 10;
  let longest = 0;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    const w = 6 + Math.random() * 6;
    const h = Math.random() < 0.3 ? w : w * 0.45;
    Object.assign(piece.style, {
      left: `${x0 - w / 2}px`,
      top: `${y0 - h / 2}px`,
      width: `${w}px`,
      height: `${h}px`,
      background: colors[i % colors.length],
      borderRadius: h === w ? '50%' : '2px',
    });
    layer.append(piece);

    // Shoot upwards in a fan, then let gravity pull the piece down.
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.95;
    const speed = 320 + Math.random() * 480;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const life = 1.2 + Math.random() * 0.7;
    const spin = (Math.random() - 0.5) * 1440;
    const drag = 0.75; // horizontal slow-down so pieces don't fly off-screen

    const frames: Keyframe[] = [];
    for (let s = 0; s <= steps; s++) {
      const t = (life * s) / steps;
      const x = vx * t * (1 - (drag * s) / (2 * steps));
      const y = vy * t + 0.5 * gravity * t * t;
      frames.push({
        transform: `translate(${x}px, ${y}px) rotate(${(spin * s) / steps}deg) rotateX(${s * 70}deg)`,
        opacity: s < steps * 0.7 ? 1 : 1 - (s - steps * 0.7) / (steps * 0.3),
      });
    }
    piece.animate(frames, { duration: life * 1000, easing: 'linear', fill: 'forwards' });
    longest = Math.max(longest, life);
  }

  setTimeout(() => layer.remove(), longest * 1000 + 100);
}
