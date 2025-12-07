import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  isActive: boolean;
  audioLevel: number;
}

const Visualizer: React.FC<VisualizerProps> = ({ isActive, audioLevel }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let time = 0;
    
    // Particles for the "neural dust" effect
    const particles: { x: number; y: number; size: number; speed: number; angle: number }[] = [];
    for (let i = 0; i < 20; i++) {
        particles.push({
            x: 0, y: 0, 
            size: Math.random() * 2, 
            speed: 0.02 + Math.random() * 0.03, 
            angle: Math.random() * Math.PI * 2 
        });
    }

    const render = () => {
      // 1. Setup Canvas
      // Use device pixel ratio for crisp edges on high-DPI screens
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      
      // Normalize coordinate system
      ctx.scale(dpr, dpr);
      const logicalWidth = rect.width;
      const logicalHeight = rect.height;
      const cx = logicalWidth / 2;
      const cy = logicalHeight / 2;

      ctx.clearRect(0, 0, logicalWidth, logicalHeight);
      
      // 2. Animation Logic
      const slowTime = Date.now() * 0.001;
      // Smooth audio level (simple dampening could be added here if needed, but we use raw for responsiveness)
      const reaction = isActive ? Math.max(0.1, audioLevel * 1.5) : 0.05;
      
      // Breathing effect
      const breathe = Math.sin(slowTime * 1.5) * 0.05 + 1; // 0.95 - 1.05
      
      // Base Radius of the Orb
      const baseRadius = 70 * breathe + (reaction * 80); 
      
      // 3. Draw The Orb (Core)
      const gradient = ctx.createRadialGradient(
          cx - baseRadius * 0.3, cy - baseRadius * 0.3, 0, // Light source offset
          cx, cy, baseRadius
      );
      
      if (isActive) {
          // Active: Cyan/Blue Energy
          gradient.addColorStop(0, '#a5f3fc'); // Bright center (Cyan-200)
          gradient.addColorStop(0.3, '#22d3ee'); // Body (Cyan-400)
          gradient.addColorStop(0.8, '#0891b2'); // Darker edge (Cyan-600)
          gradient.addColorStop(1, 'rgba(8, 145, 178, 0)'); // Fade
      } else {
          // Idle: Slate/Grey Dormant
          gradient.addColorStop(0, '#94a3b8'); // Slate-400
          gradient.addColorStop(0.4, '#475569'); // Slate-600
          gradient.addColorStop(1, 'rgba(15, 23, 42, 0)'); // Slate-900 transparent
      }
      
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      
      // 4. Draw Inner Core Structure (Wireframe hint)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(slowTime * 0.2);
      ctx.strokeStyle = isActive ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, baseRadius * 0.6, baseRadius * 0.8, slowTime, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, baseRadius * 0.8, baseRadius * 0.6, -slowTime, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 5. Draw Shockwaves (Voice Reaction)
      if (isActive && audioLevel > 0.01) {
          const waveCount = 3;
          for (let i = 0; i < waveCount; i++) {
              ctx.beginPath();
              // Waves expanding out
              const waveOffset = (slowTime * 2 + i * 0.4) % 1.5; // 0 to 1.5
              const waveRadius = baseRadius + (waveOffset * 60);
              const alpha = Math.max(0, 1 - (waveOffset / 1.5));
              
              ctx.arc(cx, cy, waveRadius, 0, Math.PI * 2);
              ctx.strokeStyle = `rgba(34, 211, 238, ${alpha * 0.6})`;
              ctx.lineWidth = 2;
              ctx.stroke();
          }
      }
      
      // 6. Draw Neural Particles (Orbiting Dust)
      ctx.fillStyle = isActive ? '#22d3ee' : '#64748b';
      particles.forEach((p, i) => {
          // Orbit logic
          p.angle += p.speed * (isActive ? 2 : 0.5);
          const r = baseRadius + 30 + (Math.sin(slowTime + i) * 10);
          
          const px = cx + Math.cos(p.angle) * r;
          const py = cy + Math.sin(p.angle) * r;
          
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationFrameId);
  }, [isActive, audioLevel]);

  return (
    <canvas 
        ref={canvasRef} 
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
    />
  );
};

export default Visualizer;