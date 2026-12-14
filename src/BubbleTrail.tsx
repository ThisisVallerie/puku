import { useEffect, useRef } from 'react';

export function BubbleTrail() {
  const layer = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const banner = layer.current!;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lastX = -100, lastY = -100, lastTime = 0;
    let lastRipple = -Infinity;

    function trail(event: PointerEvent) {
      if (event.pointerType === 'touch' || reducedMotion.matches) return;
      const { pageX: x, pageY: y } = event;
      if (y > banner.offsetHeight) return;
      if (event.timeStamp - lastTime < 32 || Math.hypot(x - lastX, y - lastY) < 13) return;
      lastX = x;
      lastY = y;
      lastTime = event.timeStamp;

      if (lastTime - lastRipple >= 140) {
        lastRipple = lastTime;
        const ripple = document.createElement('span');
        ripple.style.left = x + 'px';
        ripple.style.top = y + 'px';
        ripple.onanimationend = () => ripple.remove();
        water.current!.append(ripple);
      }

      const bubble = document.createElement('i');
      bubble.style.left = x + 'px';
      bubble.style.top = y + 'px';
      bubble.style.width = 10 + Math.random() * 18 + 'px';
      bubble.style.setProperty('--drift', (Math.random() - .5) * 40 + 'px');
      bubble.style.setProperty('--rise', (y < 70 ? 1 : -1) * (30 + Math.random() * 35) + 'px');
      bubble.style.setProperty('--life', 620 + Math.random() * 320 + 'ms');
      bubble.onanimationend = (e) => {
        if (e.animationName === 'bubble-rise') bubble.remove();
      };
      banner.append(bubble);
    }

    window.addEventListener('pointermove', trail);
    return () => window.removeEventListener('pointermove', trail);
  }, []);

  return <>
    <div ref={water} className="water" aria-hidden="true" />
    <div ref={layer} className="bubble-trail" aria-hidden="true" />
  </>;
}
