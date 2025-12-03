import { useEffect, useState } from "react";

interface Particle {
  id: number;
  x: number;
  y: number;
  angle: number;
  velocity: number;
}

export const GlobalClickParticles = () => {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      // No generar partículas si el click es en un input o textarea (para evitar interferir con escritura)
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      const newParticles: Particle[] = [];
      const particleCount = 8;

      for (let i = 0; i < particleCount; i++) {
        newParticles.push({
          id: Date.now() + i + Math.random(),
          x: e.clientX,
          y: e.clientY,
          angle: (Math.PI * 2 * i) / particleCount,
          velocity: 1.5 + Math.random() * 1.5,
        });
      }

      setParticles(prev => [...prev, ...newParticles]);

      // Limpiar partículas después de la animación
      setTimeout(() => {
        setParticles(prev => prev.filter(p => !newParticles.find(np => np.id === p.id)));
      }, 800);
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute w-2 h-2 rounded-full bg-accent"
          style={{
            left: particle.x,
            top: particle.y,
            transform: 'translate(-50%, -50%)',
            animation: 'particle-burst 0.8s ease-out forwards',
            '--particle-x': `${Math.cos(particle.angle) * 50 * particle.velocity}px`,
            '--particle-y': `${Math.sin(particle.angle) * 50 * particle.velocity}px`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
};
