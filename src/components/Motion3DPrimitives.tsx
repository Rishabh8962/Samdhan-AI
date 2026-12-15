import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  liftZ?: number;
  glare?: boolean;
  disabled?: boolean;
}

/**
 * Interactive 3D perspective card with spring-damped pointer tilt and cursor-tracked specular sheen.
 * Purely compositor-driven (transform + opacity) via MotionValues with zero React re-renders on hover.
 */
export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className = '',
  maxTilt = 9,
  liftZ = 14,
  glare = true,
  disabled = false,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const hovering = useMotionValue(0);

  const springConfig = { stiffness: 210, damping: 22, mass: 0.55 };
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [maxTilt, -maxTilt]), springConfig);
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-maxTilt, maxTilt]), springConfig);
  const translateZ = useSpring(useTransform(hovering, [0, 1], [0, liftZ]), springConfig);
  const scale = useSpring(useTransform(hovering, [0, 1], [1, 1.018]), springConfig);

  const sheenX = useSpring(useTransform(pointerX, [-0.5, 0.5], [15, 85]), springConfig);
  const sheenY = useSpring(useTransform(pointerY, [-0.5, 0.5], [15, 85]), springConfig);
  const sheenOpacity = useSpring(useTransform(hovering, [0, 1], [0, 0.24]), springConfig);
  const sheenBackground = useMotionTemplate`radial-gradient(460px circle at ${sheenX}% ${sheenY}%, rgba(125, 211, 252, 0.34), rgba(56, 189, 248, 0.08) 42%, transparent 72%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(Math.max(-0.5, Math.min(0.5, nx)));
    pointerY.set(Math.max(-0.5, Math.min(0.5, ny)));
    hovering.set(1);
  };

  const handleMouseLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
    hovering.set(0);
  };

  return (
    <div style={{ perspective: '1300px' }} className={className}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX: disabled ? 0 : rotateX,
          rotateY: disabled ? 0 : rotateY,
          z: disabled ? 0 : translateZ,
          scale: disabled ? 1 : scale,
          transformStyle: 'preserve-3d',
        }}
        className="relative h-full w-full will-change-transform"
      >
        {children}
        {glare && !disabled && (
          <motion.div
            aria-hidden="true"
            style={{
              background: sheenBackground,
              opacity: sheenOpacity,
            }}
            className="pointer-events-none absolute inset-0 rounded-[inherit] z-20"
          />
        )}
      </motion.div>
    </div>
  );
};

interface ScrollSlideRevealProps {
  children: React.ReactNode;
  className?: string;
  direction?: 'up' | 'left' | 'right' | 'zoom-3d';
  delay?: number;
  distance?: number;
}

/**
 * Scroll-triggered 3D slide & perspective entrance reveal.
 */
export const ScrollSlideReveal: React.FC<ScrollSlideRevealProps> = ({
  children,
  className = '',
  direction = 'up',
  delay = 0,
  distance = 56,
}) => {
  const initial = (() => {
    switch (direction) {
      case 'left':
        return { opacity: 0, x: -distance, y: 12, rotateY: 10, scale: 0.96 };
      case 'right':
        return { opacity: 0, x: distance, y: 12, rotateY: -10, scale: 0.96 };
      case 'zoom-3d':
        return { opacity: 0, y: distance * 0.7, rotateX: 14, scale: 0.92 };
      case 'up':
      default:
        return { opacity: 0, y: distance, rotateX: 9, scale: 0.96 };
    }
  })();

  return (
    <div style={{ perspective: '1200px' }} className={className}>
      <motion.div
        initial={initial}
        whileInView={{ opacity: 1, x: 0, y: 0, rotateX: 0, rotateY: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{
          duration: 0.68,
          delay,
          ease: [0.16, 1, 0.3, 1],
        }}
        style={{ transformStyle: 'preserve-3d' }}
        className="h-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

interface ParallaxScrollSectionProps {
  children: React.ReactNode;
  className?: string;
  yRange?: [number, number];
  rotateXRange?: [number, number];
  scaleRange?: [number, number];
}

/**
 * Continuous scroll-driven parallax & subtle 3D tilt bound to section scroll progress.
 */
export const ParallaxScrollSection: React.FC<ParallaxScrollSectionProps> = ({
  children,
  className = '',
  yRange = [32, -24],
  rotateXRange = [4, 0],
  scaleRange = [0.97, 1],
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'center center'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.3,
  });

  const y = useTransform(smoothProgress, [0, 1], yRange);
  const rotateX = useTransform(smoothProgress, [0, 1], rotateXRange);
  const scale = useTransform(smoothProgress, [0, 1], scaleRange);

  return (
    <div ref={ref} style={{ perspective: '1400px' }} className={className}>
      <motion.div
        style={{ y, rotateX, scale, transformStyle: 'preserve-3d' }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
};

export const ScrollProgressBeam: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 z-50 h-[3px] bg-slate-900/40 pointer-events-none"
    >
      <motion.div
        style={{ scaleX, transformOrigin: '0% 50%' }}
        className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-500 shadow-[0_0_12px_rgba(56,189,248,0.65)]"
      />
    </div>
  );
};

export const AnimatedCounter: React.FC<{
  value: number;
  suffix?: string;
  duration?: number;
}> = ({ value, suffix = '', duration = 1.05 }) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(0);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }
    const startVal = prevRef.current;
    const controls = animate(startVal, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    prevRef.current = value;
    return () => controls.stop();
  }, [value, duration]);

  return (
    <span>
      {display.toLocaleString()}
      {suffix}
    </span>
  );
};
