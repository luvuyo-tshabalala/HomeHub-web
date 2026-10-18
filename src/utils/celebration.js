import confetti from 'canvas-confetti';

/**
 * Triggers a chore completion reward confetti celebration.
 * Uses brand Emerald Green, Sky Blue, and Warm Orange colors.
 */
export function triggerChoreCelebration() {
  const brandColors = ['#2E7D32', '#4ADE80', '#42A5F5', '#38BDF8', '#FB8C00', '#F59E0B'];

  // Left burst
  confetti({
    particleCount: 45,
    angle: 60,
    spread: 55,
    origin: { x: 0.1, y: 0.7 },
    colors: brandColors,
  });

  // Right burst
  confetti({
    particleCount: 45,
    angle: 120,
    spread: 55,
    origin: { x: 0.9, y: 0.7 },
    colors: brandColors,
  });

  // Central celebratory shower
  setTimeout(() => {
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.6 },
      colors: brandColors,
      scalar: 1.1,
    });
  }, 150);
}

export default triggerChoreCelebration;

