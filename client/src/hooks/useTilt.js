import { useCallback, useRef } from 'react';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export function useTilt(maxTilt = 10) {
  const ref = useRef(null);

  const handleMove = useCallback(
    (event) => {
      const node = ref.current;
      if (!node) return;

      const rect = node.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const rotateX = clamp(((y - rect.height / 2) / (rect.height / 2)) * -maxTilt, -maxTilt, maxTilt);
      const rotateY = clamp(((x - rect.width / 2) / (rect.width / 2)) * maxTilt, -maxTilt, maxTilt);

      node.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(8px)`;
    },
    [maxTilt],
  );

  const handleLeave = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    node.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0)';
  }, []);

  return { ref, handleMove, handleLeave };
}
