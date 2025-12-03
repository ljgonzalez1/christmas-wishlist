import { useEffect, useState } from "react";
import { STAR_CONFIG } from "@/lib/config";

interface MagicStarProps {
  className?: string;
  style?: React.CSSProperties;
  size?: number;
}

// Función para generar los puntos de una estrella con N puntas
const generateStarPoints = (
  numPoints: number,
  outerRadius: number,
  innerRadius: number,
  centerX: number = 50,
  centerY: number = 50
): string => {
  const points: string[] = [];
  const angleStep = (Math.PI * 2) / numPoints;

  for (let i = 0; i < numPoints * 2; i++) {
    const angle = i * (angleStep / 2) - Math.PI / 2;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);
    points.push(`${x},${y}`);
  }

  return points.join(" ");
};

export const MagicStar = ({ className, style, size }: MagicStarProps) => {
  const [numPoints] = useState(() =>
    Math.floor(Math.random() * (STAR_CONFIG.MAX_POINTS - STAR_CONFIG.MIN_POINTS + 1)) + STAR_CONFIG.MIN_POINTS
  );
  const [gradientId] = useState(() => `star-gradient-${Math.random().toString(36).substr(2, 9)}`);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Hacer que la estrella aparezca y desaparezca de forma efímera
    const visibilityInterval = setInterval(() => {
      setIsVisible(prev => !prev);
    }, STAR_CONFIG.VISIBILITY_MIN_MS + Math.random() * (STAR_CONFIG.VISIBILITY_MAX_MS - STAR_CONFIG.VISIBILITY_MIN_MS));

    return () => clearInterval(visibilityInterval);
  }, []);

  const starPoints = generateStarPoints(numPoints, STAR_CONFIG.OUTER_RADIUS, STAR_CONFIG.INNER_RADIUS);

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{
        ...style,
        opacity: isVisible ? 1 : 0,
        transition: `opacity ${STAR_CONFIG.VISIBILITY_TRANSITION_DURATION} ease-in-out`,
      }}
    >
      <defs>
        <radialGradient id={gradientId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={STAR_CONFIG.CENTER_OPACITY} />
          <stop offset="30%" stopColor="#FFF4CC" stopOpacity={STAR_CONFIG.CENTER_OPACITY * 0.95} />
          <stop offset="60%" stopColor="#FFE066" stopOpacity={STAR_CONFIG.CENTER_OPACITY * 0.8} />
          <stop offset="100%" stopColor="#F4D03F" stopOpacity={STAR_CONFIG.TIP_OPACITY} />
        </radialGradient>
        <filter id={`glow-${gradientId}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <polygon
        points={starPoints}
        fill={`url(#${gradientId})`}
        filter={`url(#glow-${gradientId})`}
      />
    </svg>
  );
};
