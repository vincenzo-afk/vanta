"use client";

import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
    isActive: boolean;
    audioLevel: number; // 0 to 1
}

const GeminiVisualizer: React.FC<VisualizerProps> = ({ isActive, audioLevel }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let animationId: number;
        let time = 0;

        const render = () => {
            time += 0.05;
            const width = canvas.width;
            const height = canvas.height;
            const centerX = width / 2;
            const centerY = height / 2;

            ctx.clearRect(0, 0, width, height);

            // Base radius + audio reactivity
            // If active, pulse more. If audioLevel is high, expand.
            const baseRadius = isActive ? 60 : 40;
            const dynamicRadius = baseRadius + (audioLevel * 100);

            // Draw Outer Glow - Using purple/violet theme to match Vanta's branding
            const gradient = ctx.createRadialGradient(centerX, centerY, baseRadius * 0.5, centerX, centerY, dynamicRadius * 1.5);
            gradient.addColorStop(0, 'rgba(139, 92, 246, 0.8)'); // Purple 500
            gradient.addColorStop(0.5, 'rgba(167, 139, 250, 0.3)'); // Purple 400
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(centerX, centerY, dynamicRadius * 1.5, 0, Math.PI * 2);
            ctx.fill();

            // Draw Core
            ctx.fillStyle = '#8b5cf6'; // Purple 500
            ctx.beginPath();

            // Organic blob shape using sine waves
            for (let i = 0; i <= 360; i += 5) {
                const angle = (i * Math.PI) / 180;
                // Create 3 offset sine waves for "blobby" movement
                const rOffset = Math.sin(angle * 3 + time) * 5 + Math.cos(angle * 5 - time) * 5;
                const r = (isActive ? dynamicRadius : baseRadius) + rOffset;

                const x = centerX + Math.cos(angle) * r;
                const y = centerY + Math.sin(angle) * r;

                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();

            // Inner Core (White hot)
            ctx.fillStyle = '#ede9fe'; // Purple 100
            ctx.beginPath();
            ctx.arc(centerX, centerY, baseRadius * 0.3, 0, Math.PI * 2);
            ctx.fill();

            animationId = requestAnimationFrame(render);
        };

        render();

        return () => cancelAnimationFrame(animationId);
    }, [isActive, audioLevel]);

    return (
        <div className="relative flex items-center justify-center w-64 h-64">
            <canvas
                ref={canvasRef}
                width={300}
                height={300}
                className="w-full h-full"
            />
        </div>
    );
};

export default GeminiVisualizer;
