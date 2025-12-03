import { useRef, useEffect, useState } from "react";
import { MagicStar } from "./MagicStar";
import { STAR_CONFIG } from "@/lib/config";

interface StarryBackgroundProps {
  starCount: number;
}

interface StarPosition {
  id: number;
  left: number;
  top: number;
  size: number;
}

export const StarryBackground = ({ starCount }: StarryBackgroundProps) => {
  // Usar useRef para mantener las posiciones fijas independientemente de re-renders
  const starsRef = useRef<StarPosition[]>([]);
  const [, forceUpdate] = useState({});

  useEffect(() => {
    // Solo generar estrellas una vez al montar
    if (starsRef.current.length === 0) {
      const generatedStars: StarPosition[] = [];
      for (let i = 0; i < starCount; i++) {
        generatedStars.push({
          id: i,
          left: Math.random() * 100,
          top: Math.random() * 100,
          size: STAR_CONFIG.SMALL_MIN_SIZE + Math.random() * (STAR_CONFIG.SMALL_MAX_SIZE - STAR_CONFIG.SMALL_MIN_SIZE),
        });
      }
      starsRef.current = generatedStars;
      forceUpdate({});
    }
  }, []); // Solo ejecutar al montar, ignorar cambios en starCount

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {starsRef.current.map((star) => (
        <MagicStar
          key={star.id}
          className="absolute"
          style={{
            left: `${star.left}%`,
            top: `${star.top}%`,
            width: `${star.size}px`,
            height: `${star.size}px`,
          }}
        />
      ))}
    </div>
  );
};
