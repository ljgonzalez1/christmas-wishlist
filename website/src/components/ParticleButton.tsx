import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Gift } from "lucide-react";

interface ParticleButtonProps {
  onClick: () => void;
  children: React.ReactNode;
  variant?: "default" | "hero" | "festive" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "xl" | "icon";
  className?: string;
}

interface Particle {
  id: number;
  x: number;
  y: number;
  angle: number;
  velocity: number;
}

export const ParticleButton = ({
                                 onClick,
                                 children,
                                 variant = "hero",
                                 size = "xl",
                                 className = ""
                               }: ParticleButtonProps) => {
  const [particles, setParticles] = useState<Particle[]>([]);
  const [isHovered, setIsHovered] = useState(false);

  const generateParticles = () => {
    const newParticles: Particle[] = [];
    const particleCount = 12;

    for (let i = 0; i < particleCount; i++) {
      newParticles.push({
        id: Date.now() + i,
        x: 0,
        y: 0,
        angle: (Math.PI * 2 * i) / particleCount,
        velocity: 2 + Math.random() * 2,
      });
    }

    setParticles(newParticles);

    // Limpiar partículas después de la animación
    setTimeout(() => {
      setParticles([]);
    }, 1000);
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
    generateParticles();
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  return (
    <div
      className="relative inline-block"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Button
        variant={variant}
        size={size}
        onClick={onClick}
        className={`${className} ${isHovered ? 'scale-105' : ''} transition-transform duration-300`}
      >
        {children}
        <Gift className="ml-2 w-5 h-5" />
      </Button>

      {/* Contenedor de partículas */}
      <div className="absolute inset-0 pointer-events-none overflow-visible">
        {particles.map((particle) => (
          <div
            key={particle.id}
            className="absolute left-1/2 top-1/2 w-2 h-2 rounded-full bg-accent animate-particle"
            style={{
              transform: `translate(-50%, -50%)`,
              animation: `particle-burst 1s ease-out forwards`,
              '--particle-x': `${Math.cos(particle.angle) * 60 * particle.velocity}px`,
              '--particle-y': `${Math.sin(particle.angle) * 60 * particle.velocity}px`,
            } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
};
