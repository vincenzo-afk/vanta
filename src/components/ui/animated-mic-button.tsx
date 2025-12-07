"use client";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Square, Volume2 } from "lucide-react";
import { useVoiceAssistant, VoiceState } from "@/hooks/use-voice-assistant";
import { cn } from "@/lib/utils";

interface AnimatedMicButtonProps {
    onTranscript?: (transcript: string) => void;
    onStateChange?: (state: VoiceState) => void;
    className?: string;
    size?: "sm" | "md" | "lg";
    showVisualizer?: boolean;
}

export function AnimatedMicButton({
    onTranscript,
    onStateChange,
    className,
    size = "md",
    showVisualizer = true,
}: AnimatedMicButtonProps) {
    const [pulseIntensity, setPulseIntensity] = useState(0);

    const {
        state,
        volume,
        transcript,
        error,
        isSupported,
        startListening,
        stopListening,
        speak,
        stopSpeaking,
        setIdle,
    } = useVoiceAssistant({
        onTranscript: (text) => {
            onTranscript?.(text);
        },
        onStateChange: (newState) => {
            onStateChange?.(newState);
        },
        onVolumeChange: (vol) => {
            setPulseIntensity(vol);
        },
        silenceTimeout: 2000,
        autoStopOnSilence: true,
    });

    // Size configurations
    const sizeConfig = {
        sm: { button: "w-10 h-10", icon: "w-4 h-4", ring: 56, visualizer: 40 },
        md: { button: "w-12 h-12", icon: "w-5 h-5", ring: 64, visualizer: 48 },
        lg: { button: "w-16 h-16", icon: "w-7 h-7", ring: 80, visualizer: 64 },
    };

    const config = sizeConfig[size];

    const handleClick = useCallback(() => {
        if (state === "listening") {
            stopListening();
        } else if (state === "speaking") {
            stopSpeaking();
        } else {
            startListening();
        }
    }, [state, startListening, stopListening, stopSpeaking]);

    const getButtonColor = () => {
        switch (state) {
            case "listening":
                return "from-red-500 to-pink-500";
            case "thinking":
                return "from-purple-500 to-blue-500";
            case "speaking":
                return "from-green-500 to-emerald-500";
            default:
                return "from-purple-600 to-pink-600";
        }
    };

    const getStateLabel = () => {
        switch (state) {
            case "listening":
                return "Listening...";
            case "thinking":
                return "Processing...";
            case "speaking":
                return "Speaking...";
            default:
                return "Click to speak";
        }
    };

    if (!isSupported) {
        return (
            <div className={cn("flex items-center gap-2 text-amber-400 text-xs", className)}>
                <MicOff className="w-4 h-4" />
                <span>Voice not supported</span>
            </div>
        );
    }

    return (
        <div className={cn("relative flex flex-col items-center gap-2", className)}>
            {/* Animated rings */}
            <AnimatePresence>
                {state === "listening" && showVisualizer && (
                    <>
                        {/* Wave Ripples */}
                        {[0, 1, 2].map((i) => (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0.8, scale: 1 }}
                                animate={{ opacity: 0, scale: 2.5 }}
                                transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    delay: i * 0.6,
                                    ease: "easeOut",
                                }}
                                className="absolute inset-0 rounded-full border border-red-500/40 bg-red-500/5"
                                style={{
                                    width: "100%",
                                    height: "100%",
                                }}
                            />
                        ))}
                    </>
                )}

                {state === "thinking" && showVisualizer && (
                    <motion.div
                        initial={{ opacity: 0, rotate: 0 }}
                        animate={{ opacity: 1, rotate: 360 }}
                        exit={{ opacity: 0 }}
                        transition={{
                            rotate: { duration: 2, repeat: Infinity, ease: "linear" },
                        }}
                        className="absolute inset-0 rounded-full"
                        style={{
                            width: config.ring,
                            height: config.ring,
                            left: "50%",
                            top: "50%",
                            transform: "translate(-50%, -50%)",
                            background: `conic-gradient(from 0deg, transparent, rgba(168, 85, 247, 0.5), transparent)`,
                        }}
                    />
                )}

                {state === "speaking" && showVisualizer && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{
                            opacity: [0.4, 0.7, 0.4],
                            scale: [1, 1.15, 1],
                        }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        transition={{
                            duration: 1.2,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-green-500/30 to-emerald-500/30 blur-sm"
                        style={{
                            width: config.ring,
                            height: config.ring,
                            left: "50%",
                            top: "50%",
                            transform: "translate(-50%, -50%)",
                        }}
                    />
                )}
            </AnimatePresence>

            {/* Main button */}
            <motion.button
                onClick={handleClick}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={cn(
                    "relative z-10 rounded-full flex items-center justify-center",
                    "bg-gradient-to-br shadow-lg transition-all duration-300",
                    "hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:ring-offset-2 focus:ring-offset-transparent",
                    getButtonColor(),
                    config.button
                )}
                aria-label={getStateLabel()}
            >
                <AnimatePresence mode="wait">
                    {state === "listening" ? (
                        <motion.div
                            key="listening"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <Square className={cn("text-white fill-white", config.icon)} />
                        </motion.div>
                    ) : state === "speaking" ? (
                        <motion.div
                            key="speaking"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <Volume2 className={cn("text-white", config.icon)} />
                        </motion.div>
                    ) : state === "thinking" ? (
                        <motion.div
                            key="thinking"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{
                                scale: 1,
                                opacity: 1,
                                rotate: [0, 10, -10, 0],
                            }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{
                                duration: 0.2,
                                rotate: { duration: 0.5, repeat: Infinity }
                            }}
                        >
                            <Mic className={cn("text-white", config.icon)} />
                        </motion.div>
                    ) : (
                        <motion.div
                            key="idle"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="relative"
                        >
                            <Mic className={cn("text-white", config.icon)} />
                            {/* Subtle idle pulse */}
                            <motion.div
                                animate={{
                                    scale: [1, 1.2, 1],
                                    opacity: [0.5, 0, 0.5],
                                }}
                                transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                }}
                                className="absolute inset-0 rounded-full bg-white/20"
                            />
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.button>

            {/* Volume visualizer bars */}
            {state === "listening" && showVisualizer && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="flex items-end gap-0.5 h-4 mt-1"
                >
                    {Array.from({ length: 5 }).map((_, i) => (
                        <motion.div
                            key={i}
                            animate={{
                                height: Math.max(4, (volume * 20) * (0.5 + Math.random() * 0.5)),
                            }}
                            transition={{ duration: 0.1 }}
                            className="w-1 rounded-full bg-gradient-to-t from-red-500 to-pink-400"
                            style={{ minHeight: 4 }}
                        />
                    ))}
                </motion.div>
            )}

            {/* Transcript display */}
            <AnimatePresence>
                {transcript && state === "listening" && (
                    <motion.div
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap"
                    >
                        <span className="text-xs text-white/70 bg-black/40 px-2 py-1 rounded-full backdrop-blur-sm">
                            {transcript.slice(0, 30)}{transcript.length > 30 ? "..." : ""}
                        </span>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Error display */}
            {error && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap"
                >
                    <span className="text-xs text-red-400">{error}</span>
                </motion.div>
            )}
        </div>
    );
}

export default AnimatedMicButton;
