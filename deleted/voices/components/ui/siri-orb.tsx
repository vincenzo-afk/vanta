"use client";

import { cn } from "@/lib/utils";
import { useMemo } from "react";

// ============================================================================
// TYPES
// ============================================================================

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

export interface OrbColors {
    bg?: string;
    c1?: string;
    c2?: string;
    c3?: string;
}

export interface StateColorPresets {
    idle?: OrbColors;
    listening?: OrbColors;
    thinking?: OrbColors;
    speaking?: OrbColors;
}

export interface SiriOrbProps {
    /** The current state of the orb */
    state?: OrbState;
    /** Size of the orb (e.g., "192px") */
    size?: string;
    /** Additional classNames */
    className?: string;
    /** Custom color overrides */
    colors?: OrbColors;
    /** Color presets for each state */
    stateColors?: StateColorPresets;
    /** Base animation duration in seconds */
    animationDuration?: number;
    /** Current audio volume level (0-1) for reactive animations */
    volume?: number;
    /** Intensity multiplier for volume-based effects */
    volumeSensitivity?: number;
    /** Whether to show the glow effect */
    showGlow?: boolean;
    /** Whether to show the pulse ring */
    showPulseRing?: boolean;
}

// ============================================================================
// DEFAULT COLOR PRESETS FOR EACH STATE
// ============================================================================

const DEFAULT_STATE_COLORS: Required<StateColorPresets> = {
    idle: {
        bg: "transparent",
        c1: "oklch(75% 0.12 280)", // Soft purple
        c2: "oklch(70% 0.10 220)", // Soft blue
        c3: "oklch(72% 0.11 250)", // Soft violet
    },
    listening: {
        bg: "transparent",
        c1: "oklch(80% 0.20 150)", // Vibrant green
        c2: "oklch(85% 0.18 180)", // Cyan
        c3: "oklch(78% 0.22 120)", // Lime
    },
    thinking: {
        bg: "transparent",
        c1: "oklch(75% 0.18 280)", // Purple
        c2: "oklch(70% 0.20 320)", // Pink
        c3: "oklch(72% 0.16 240)", // Blue-violet
    },
    speaking: {
        bg: "transparent",
        c1: "oklch(78% 0.22 30)", // Orange
        c2: "oklch(82% 0.20 60)", // Yellow
        c3: "oklch(75% 0.24 350)", // Red-pink
    },
};

// ============================================================================
// ANIMATION PARAMETERS PER STATE
// ============================================================================

interface AnimationParams {
    duration: number;
    blur: number;
    contrast: number;
    saturation: number;
    scale: number;
    glowOpacity: number;
    glowScale: number;
    pulseSpeed: number;
}

function getAnimationParams(
    state: OrbState,
    baseDuration: number,
    volume: number,
    sensitivity: number
): AnimationParams {
    const volumeEffect = volume * sensitivity;

    switch (state) {
        case "idle":
            return {
                duration: baseDuration * 1.5,
                blur: 1,
                contrast: 1.6,
                saturation: 1.0,
                scale: 1,
                glowOpacity: 0.2,
                glowScale: 1,
                pulseSpeed: 3,
            };

        case "listening":
            return {
                duration: Math.max(5, baseDuration * 0.5 - volumeEffect * 10),
                blur: 1 + volumeEffect * 0.3,
                contrast: 1.8 + volumeEffect * 0.4,
                saturation: 1.3 + volumeEffect * 0.3,
                scale: 1 + volumeEffect * 0.15,
                glowOpacity: 0.4 + volumeEffect * 0.4,
                glowScale: 1.1 + volumeEffect * 0.3,
                pulseSpeed: 1 + volumeEffect * 2,
            };

        case "thinking":
            return {
                duration: baseDuration * 0.8,
                blur: 1.2,
                contrast: 2.0,
                saturation: 1.2,
                scale: 1.02,
                glowOpacity: 0.35,
                glowScale: 1.05,
                pulseSpeed: 2,
            };

        case "speaking":
            return {
                duration: Math.max(8, baseDuration * 0.6 - volumeEffect * 5),
                blur: 1.1 + volumeEffect * 0.2,
                contrast: 1.9 + volumeEffect * 0.3,
                saturation: 1.4 + volumeEffect * 0.2,
                scale: 1 + volumeEffect * 0.1,
                glowOpacity: 0.5 + volumeEffect * 0.3,
                glowScale: 1.15 + volumeEffect * 0.2,
                pulseSpeed: 1.5 + volumeEffect * 1.5,
            };

        default:
            return {
                duration: baseDuration,
                blur: 1,
                contrast: 1.8,
                saturation: 1.2,
                scale: 1,
                glowOpacity: 0.3,
                glowScale: 1,
                pulseSpeed: 2,
            };
    }
}

// ============================================================================
// SIRI ORB COMPONENT
// ============================================================================

export const SiriOrb: React.FC<SiriOrbProps> = ({
    state = "idle",
    size = "192px",
    className,
    colors,
    stateColors,
    animationDuration = 20,
    volume = 0,
    volumeSensitivity = 1,
    showGlow = true,
    showPulseRing = true,
}) => {
    // Merge state colors with defaults
    const mergedStateColors = useMemo(() => {
        return {
            idle: { ...DEFAULT_STATE_COLORS.idle, ...stateColors?.idle },
            listening: { ...DEFAULT_STATE_COLORS.listening, ...stateColors?.listening },
            thinking: { ...DEFAULT_STATE_COLORS.thinking, ...stateColors?.thinking },
            speaking: { ...DEFAULT_STATE_COLORS.speaking, ...stateColors?.speaking },
        };
    }, [stateColors]);

    // Get current colors based on state
    const currentColors = useMemo(() => {
        const stateColor = mergedStateColors[state];
        return {
            bg: colors?.bg ?? stateColor.bg ?? "transparent",
            c1: colors?.c1 ?? stateColor.c1 ?? "oklch(75% 0.15 350)",
            c2: colors?.c2 ?? stateColor.c2 ?? "oklch(80% 0.12 200)",
            c3: colors?.c3 ?? stateColor.c3 ?? "oklch(78% 0.14 280)",
        };
    }, [colors, mergedStateColors, state]);

    // Get animation parameters based on state and volume
    const animParams = useMemo(() => {
        return getAnimationParams(state, animationDuration, volume, volumeSensitivity);
    }, [state, animationDuration, volume, volumeSensitivity]);

    // Parse size for calculations
    const sizeValue = parseInt(size.replace("px", ""), 10);
    const blurAmount = Math.max(sizeValue * 0.08 * animParams.blur, 8);
    const contrastAmount = Math.max(1.6, animParams.contrast);

    return (
        <div
            className={cn("siri-orb-container relative", className)}
            style={{
                width: size,
                height: size,
            }}
        >
            {/* Glow Effect Layer */}
            {showGlow && (
                <div
                    className="siri-orb-glow absolute inset-0 rounded-full pointer-events-none"
                    style={{
                        background: `radial-gradient(circle, ${currentColors.c1} 0%, ${currentColors.c2} 30%, transparent 70%)`,
                        opacity: animParams.glowOpacity,
                        transform: `scale(${animParams.glowScale})`,
                        filter: `blur(${sizeValue * 0.15}px)`,
                        transition: "opacity 0.3s ease, transform 0.3s ease",
                    }}
                />
            )}

            {/* Pulse Ring Effect */}
            {showPulseRing && state !== "idle" && (
                <div
                    className="siri-orb-pulse absolute inset-0 rounded-full pointer-events-none"
                    style={{
                        border: `2px solid ${currentColors.c1}`,
                        opacity: 0.4,
                        animation: `siri-pulse ${animParams.pulseSpeed}s ease-out infinite`,
                    }}
                />
            )}

            {/* Main Orb */}
            <div
                className="siri-orb"
                style={
                    {
                        width: "100%",
                        height: "100%",
                        transform: `scale(${animParams.scale})`,
                        transition: "transform 0.2s ease-out",
                        "--bg": currentColors.bg,
                        "--c1": currentColors.c1,
                        "--c2": currentColors.c2,
                        "--c3": currentColors.c3,
                        "--animation-duration": `${animParams.duration}s`,
                        "--blur-amount": `${blurAmount}px`,
                        "--contrast-amount": contrastAmount,
                        "--saturation-amount": animParams.saturation,
                    } as React.CSSProperties
                }
            />

            <style jsx>{`
        @property --angle {
          syntax: "<angle>";
          inherits: false;
          initial-value: 0deg;
        }

        .siri-orb {
          display: grid;
          grid-template-areas: "stack";
          overflow: hidden;
          border-radius: 50%;
          position: relative;
          background: radial-gradient(
            circle,
            rgba(0, 0, 0, 0.08) 0%,
            rgba(0, 0, 0, 0.03) 30%,
            transparent 70%
          );
        }

        .dark .siri-orb {
          background: radial-gradient(
            circle,
            rgba(255, 255, 255, 0.08) 0%,
            rgba(255, 255, 255, 0.02) 30%,
            transparent 70%
          );
        }

        .siri-orb::before {
          content: "";
          display: block;
          grid-area: stack;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background:
            conic-gradient(
              from calc(var(--angle) * 1.2) at 30% 65%,
              var(--c3) 0deg,
              transparent 45deg 315deg,
              var(--c3) 360deg
            ),
            conic-gradient(
              from calc(var(--angle) * 0.8) at 70% 35%,
              var(--c2) 0deg,
              transparent 60deg 300deg,
              var(--c2) 360deg
            ),
            conic-gradient(
              from calc(var(--angle) * -1.5) at 65% 75%,
              var(--c1) 0deg,
              transparent 90deg 270deg,
              var(--c1) 360deg
            ),
            conic-gradient(
              from calc(var(--angle) * 2.1) at 25% 25%,
              var(--c2) 0deg,
              transparent 30deg 330deg,
              var(--c2) 360deg
            ),
            conic-gradient(
              from calc(var(--angle) * -0.7) at 80% 80%,
              var(--c1) 0deg,
              transparent 45deg 315deg,
              var(--c1) 360deg
            ),
            radial-gradient(
              ellipse 120% 80% at 40% 60%,
              var(--c3) 0%,
              transparent 50%
            );
          filter: blur(var(--blur-amount))
            contrast(var(--contrast-amount))
            saturate(var(--saturation-amount, 1.2));
          animation: siri-rotate var(--animation-duration) linear infinite;
          transform: translateZ(0);
          will-change: transform;
        }

        .siri-orb::after {
          content: "";
          display: block;
          grid-area: stack;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: radial-gradient(
            circle at 45% 55%,
            rgba(255, 255, 255, 0.15) 0%,
            rgba(255, 255, 255, 0.05) 30%,
            transparent 60%
          );
          mix-blend-mode: overlay;
        }

        @keyframes siri-rotate {
          from {
            --angle: 0deg;
          }
          to {
            --angle: 360deg;
          }
        }

        @keyframes siri-pulse {
          0% {
            transform: scale(1);
            opacity: 0.4;
          }
          50% {
            transform: scale(1.3);
            opacity: 0.1;
          }
          100% {
            transform: scale(1.6);
            opacity: 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .siri-orb::before {
            animation: none;
          }
          .siri-orb-pulse {
            animation: none;
          }
        }
      `}</style>
        </div>
    );
};

export default SiriOrb;
