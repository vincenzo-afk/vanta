"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Mic, StopCircle, VolumeX, RotateCcw, ArrowLeft, Settings, Waves } from "lucide-react";
import { SiriOrb } from "@/components/ui/siri-orb";
import { useVoiceAssistant } from "@/hooks/use-voice-assistant";
import { useVoiceSettings } from "@/contexts/voice-settings-context";
import { VoiceSettingsPanel } from "@/components/ui/voice-settings-panel";
import { useThinkingStore } from "@/lib/useThinkingStore";
import { cn } from "@/lib/utils";

export default function VoiceAssistantPage() {
    const router = useRouter();
    const { settings } = useVoiceSettings();
    const [showSettings, setShowSettings] = useState(false);
    const [isPushToTalkActive, setIsPushToTalkActive] = useState(false);
    const pushToTalkRef = useRef(false);

    // Track if we should restart listening after speaking (for hands-free mode)
    const shouldRestartListeningRef = useRef(false);
    const restartListeningTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Track if we just finished speaking to add delay
    const justFinishedSpeakingRef = useRef(false);

    const { thinkMode } = useThinkingStore();

    // Voice assistant hook with settings
    const {
        state: voiceState,
        volume,
        rawVolume,
        transcript,
        error: voiceError,
        isSupported,
        startListening,
        stopListening,
        speak,
        stopSpeaking,
        setIdle,
        setThinking,
    } = useVoiceAssistant({
        onTranscript: async (text) => {
            // Stop listening immediately
            stopListening();
            setThinking();

            try {
                let messageToSend = text;

                // If Think Mode is enabled, run inference first
                if (thinkMode) {
                    try {
                        const thinkResponse = await fetch('/api/think', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ query: text }),
                        });

                        const thinkResult = await thinkResponse.json();

                        if (thinkResult.success && thinkResult.thinking) {
                            // Append thoughts to the message to provide context for the final answer
                            messageToSend = `${text}\n\n<thinking>\n${thinkResult.thinking.content}\n</thinking>`;
                        }
                    } catch (error) {
                        console.error("Think inference error:", error);
                        // Continue without thinking context if it fails
                    }
                }

                // Call API with Gemini model
                const response = await fetch('/api/text', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        messages: [{ role: 'user', content: messageToSend }],
                        model: 'gemini-1.5-pro', // Use correct Gemini model ID
                    }),
                });

                const result = await response.json();

                if (result.success) {
                    speak(result.content);
                } else {
                    speak("I'm sorry, I encountered an error processing your request.");
                }
            } catch (error) {
                console.error("Voice assistant error:", error);
                speak("I'm sorry, something went wrong.");
            }
        },
        silenceTimeout: settings.silenceTimeout,
        autoStopOnSilence: settings.autoStopOnSilence,
        noiseReduction: settings.noiseReduction,
        noiseSensitivity: settings.noiseSensitivity,
        voiceSpeed: settings.voiceSpeed,
        voicePitch: settings.voicePitch,
        voiceURI: settings.voiceURI,
    });

    // Handle voice state changes for hands-free mode loop prevention
    useEffect(() => {
        // When AI starts speaking, mark that we should restart listening after
        if (voiceState === "speaking" && settings.mode === "hands-free") {
            shouldRestartListeningRef.current = true;
            justFinishedSpeakingRef.current = false;

            // Clear any pending restart timeout
            if (restartListeningTimeoutRef.current) {
                clearTimeout(restartListeningTimeoutRef.current);
                restartListeningTimeoutRef.current = null;
            }
        }

        // When AI finishes speaking (goes to idle), restart listening after a delay
        if (voiceState === "idle" && shouldRestartListeningRef.current && settings.mode === "hands-free") {
            shouldRestartListeningRef.current = false;
            justFinishedSpeakingRef.current = true;

            // Add a delay before restarting to prevent echo pickup
            restartListeningTimeoutRef.current = setTimeout(() => {
                justFinishedSpeakingRef.current = false;
                if (settings.mode === "hands-free" && isSupported) {
                    startListening();
                }
            }, 1500); // 1.5 second delay to let audio settle
        }

        return () => {
            if (restartListeningTimeoutRef.current) {
                clearTimeout(restartListeningTimeoutRef.current);
            }
        };
    }, [voiceState, settings.mode, isSupported, startListening]);

    // Auto-start listening in hands-free mode (only on initial mount)
    useEffect(() => {
        if (settings.mode === "hands-free" && isSupported && voiceState === "idle") {
            const timer = setTimeout(() => {
                // Only start if we haven't just finished speaking
                if (!justFinishedSpeakingRef.current) {
                    startListening();
                }
            }, 500);
            return () => clearTimeout(timer);
        }
        // Only run on mount
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Push-to-talk keyboard handling
    useEffect(() => {
        if (settings.mode !== "push-to-talk") return;

        const handleKeyDown = (e: KeyboardEvent) => {
            // Space bar for push-to-talk
            if (e.code === "Space" && !e.repeat && !pushToTalkRef.current) {
                e.preventDefault();
                pushToTalkRef.current = true;
                setIsPushToTalkActive(true);
                startListening();
            }
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            if (e.code === "Space" && pushToTalkRef.current) {
                e.preventDefault();
                pushToTalkRef.current = false;
                setIsPushToTalkActive(false);
                stopListening();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);
        };
    }, [settings.mode, startListening, stopListening]);

    // Handle going back
    const handleBack = useCallback(() => {
        // Clear any pending timeouts
        if (restartListeningTimeoutRef.current) {
            clearTimeout(restartListeningTimeoutRef.current);
        }
        shouldRestartListeningRef.current = false;
        setIdle();
        router.back();
    }, [router, setIdle]);

    // Handle escape key to go back
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                handleBack();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [handleBack]);

    // Push-to-talk button handlers
    const handlePushToTalkStart = () => {
        if (settings.mode === "push-to-talk") {
            setIsPushToTalkActive(true);
            startListening();
        }
    };

    const handlePushToTalkEnd = () => {
        if (settings.mode === "push-to-talk" && isPushToTalkActive) {
            setIsPushToTalkActive(false);
            stopListening();
        }
    };

    // Manual toggle for hands-free mode
    const handleMicToggle = () => {
        if (voiceState === "listening") {
            shouldRestartListeningRef.current = false;
            stopListening();
        } else if (voiceState === "idle") {
            startListening();
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 overflow-hidden">
            {/* Background Effects */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1 }}
                    className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-3xl"
                />
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1, delay: 0.2 }}
                    className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-3xl"
                />
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1, delay: 0.4 }}
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-radial from-purple-500/5 to-transparent rounded-full"
                />
            </div>

            {/* Back Button */}
            <motion.button
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
                onClick={handleBack}
                className="absolute top-6 left-6 z-10 flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 transition-all backdrop-blur-md border border-white/10"
            >
                <ArrowLeft className="w-5 h-5 text-white" />
                <span className="text-sm font-medium text-white">Back</span>
            </motion.button>

            {/* Settings Button */}
            <motion.button
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
                onClick={() => setShowSettings(true)}
                className="absolute top-6 right-20 z-10 p-3 rounded-full bg-white/10 hover:bg-white/20 transition-all backdrop-blur-md border border-white/10"
            >
                <Settings className="w-5 h-5 text-white" />
            </motion.button>

            {/* Close Button */}
            <motion.button
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
                onClick={handleBack}
                className="absolute top-6 right-6 z-10 p-3 rounded-full bg-white/10 hover:bg-white/20 transition-all backdrop-blur-md border border-white/10"
            >
                <X className="w-5 h-5 text-white" />
            </motion.button>

            {/* Mode Indicator */}
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="absolute top-6 left-1/2 -translate-x-1/2 z-10"
            >
                <div className="flex items-center gap-3 px-5 py-2.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10">
                    {/* Noise Reduction Indicator */}
                    {settings.noiseReduction && (
                        <div className="flex items-center gap-1 pr-3 border-r border-white/20">
                            <Waves className="w-3.5 h-3.5 text-blue-400" />
                            <span className="text-xs text-blue-400">NR</span>
                        </div>
                    )}

                    {/* State Indicator */}
                    <div className="relative flex items-center justify-center">
                        <div className={cn(
                            "w-3 h-3 rounded-full transition-colors",
                            voiceState === "idle" ? "bg-gray-500" :
                                voiceState === "listening" ? "bg-green-500" :
                                    voiceState === "thinking" ? "bg-purple-500" : "bg-orange-500"
                        )} />
                        {voiceState !== "idle" && (
                            <div className={cn(
                                "absolute w-3 h-3 rounded-full animate-ping",
                                voiceState === "listening" ? "bg-green-500" :
                                    voiceState === "thinking" ? "bg-purple-500" : "bg-orange-500"
                            )} />
                        )}
                    </div>
                    <span className="text-sm font-semibold text-white">
                        {voiceState === "idle"
                            ? (justFinishedSpeakingRef.current ? "Waiting..." : "Ready")
                            : voiceState === "listening" ? "Listening..." :
                                voiceState === "thinking" ? "Processing..." : "Speaking..."}
                    </span>

                    {/* Mode Badge */}
                    <div className="pl-3 border-l border-white/20">
                        <span className={cn(
                            "text-xs font-medium px-2 py-0.5 rounded-full",
                            settings.mode === "hands-free"
                                ? "bg-green-500/20 text-green-400"
                                : "bg-purple-500/20 text-purple-400"
                        )}>
                            {settings.mode === "hands-free" ? "Hands-Free" : "Push-to-Talk"}
                        </span>
                    </div>
                </div>
            </motion.div>

            {/* Main Orb */}
            <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.1 }}
                className="relative z-10"
            >
                <SiriOrb
                    state={voiceState}
                    size="320px"
                    volume={volume}
                    volumeSensitivity={1.3}
                    animationDuration={20}
                    showGlow={true}
                    showPulseRing={true}
                    className="drop-shadow-2xl"
                />

                {/* Raw vs Processed Volume Comparison (when noise reduction is on) */}
                {settings.noiseReduction && voiceState === "listening" && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="absolute -bottom-16 left-1/2 -translate-x-1/2 flex items-center gap-4"
                    >
                        <div className="text-center">
                            <div className="h-1 w-16 rounded-full bg-white/10 overflow-hidden">
                                <motion.div
                                    className="h-full bg-white/30"
                                    animate={{ width: `${rawVolume * 100}%` }}
                                />
                            </div>
                            <span className="text-[10px] text-white/30 mt-1">Raw</span>
                        </div>
                        <div className="text-center">
                            <div className="h-1 w-16 rounded-full bg-white/10 overflow-hidden">
                                <motion.div
                                    className="h-full bg-green-500"
                                    animate={{ width: `${volume * 100}%` }}
                                />
                            </div>
                            <span className="text-[10px] text-green-400 mt-1">Filtered</span>
                        </div>
                    </motion.div>
                )}
            </motion.div>

            {/* Transcript Display */}
            <AnimatePresence>
                {transcript && voiceState === "listening" && (
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute bottom-48 left-1/2 -translate-x-1/2 max-w-lg text-center z-20"
                    >
                        <p className="text-white/90 text-xl font-light bg-white/5 backdrop-blur-md px-8 py-4 rounded-2xl border border-white/10 shadow-xl">
                            &ldquo;{transcript}&rdquo;
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Error Display */}
            <AnimatePresence>
                {voiceError && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute top-24 left-1/2 -translate-x-1/2 z-20"
                    >
                        <p className="text-red-400 text-sm bg-red-500/10 backdrop-blur-md px-5 py-2.5 rounded-xl border border-red-500/20">
                            {voiceError}
                        </p>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Browser Support Warning */}
            {!isSupported && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute top-24 left-1/2 -translate-x-1/2 z-20"
                >
                    <p className="text-amber-400 text-sm bg-amber-500/10 backdrop-blur-md px-5 py-2.5 rounded-xl border border-amber-500/20">
                        Speech recognition not supported. Try Chrome or Edge.
                    </p>
                </motion.div>
            )}

            {/* Control Buttons */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="absolute bottom-16 left-1/2 -translate-x-1/2 flex items-center gap-5 z-20"
            >
                {/* Main Mic Button */}
                {settings.mode === "push-to-talk" ? (
                    // Push-to-talk button (hold to speak)
                    <button
                        onMouseDown={handlePushToTalkStart}
                        onMouseUp={handlePushToTalkEnd}
                        onMouseLeave={handlePushToTalkEnd}
                        onTouchStart={handlePushToTalkStart}
                        onTouchEnd={handlePushToTalkEnd}
                        disabled={!isSupported || voiceState === "speaking"}
                        className={cn(
                            "w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl select-none",
                            isPushToTalkActive
                                ? "bg-gradient-to-r from-pink-500 to-purple-500 text-white shadow-pink-500/30 scale-110"
                                : "bg-white/10 border-2 border-dashed border-white/30 text-white hover:bg-white/20",
                            (!isSupported || voiceState === "speaking") && "opacity-50 cursor-not-allowed"
                        )}
                    >
                        <Mic className="w-8 h-8" />
                    </button>
                ) : (
                    // Hands-free toggle button
                    <button
                        onClick={handleMicToggle}
                        disabled={!isSupported || voiceState === "speaking" || voiceState === "thinking"}
                        className={cn(
                            "w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl",
                            voiceState === "listening"
                                ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-green-500/30 scale-110"
                                : "bg-white/10 border border-white/20 text-white hover:bg-white/20 hover:scale-105",
                            (!isSupported || voiceState === "speaking" || voiceState === "thinking") && "opacity-50 cursor-not-allowed"
                        )}
                    >
                        {voiceState === "listening" ? (
                            <StopCircle className="w-7 h-7" />
                        ) : (
                            <Mic className="w-7 h-7" />
                        )}
                    </button>
                )}

                {/* Stop Speaking */}
                <AnimatePresence>
                    {voiceState === "speaking" && (
                        <motion.button
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            onClick={() => {
                                shouldRestartListeningRef.current = false;
                                stopSpeaking();
                            }}
                            className="w-14 h-14 rounded-full flex items-center justify-center bg-white/10 border border-white/20 text-white hover:bg-white/20 transition-all"
                        >
                            <VolumeX className="w-6 h-6" />
                        </motion.button>
                    )}
                </AnimatePresence>

                {/* Reset */}
                <AnimatePresence>
                    {voiceState !== "idle" && (
                        <motion.button
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            onClick={() => {
                                shouldRestartListeningRef.current = false;
                                if (restartListeningTimeoutRef.current) {
                                    clearTimeout(restartListeningTimeoutRef.current);
                                }
                                setIdle();
                            }}
                            className="w-12 h-12 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 transition-all"
                        >
                            <RotateCcw className="w-5 h-5" />
                        </motion.button>
                    )}
                </AnimatePresence>
            </motion.div>

            {/* Hint Text */}
            <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="absolute bottom-6 text-sm text-white/40"
            >
                {settings.mode === "push-to-talk"
                    ? "Hold the mic button or SPACE to speak"
                    : voiceState === "idle"
                        ? "Tap microphone to start"
                        : voiceState === "listening"
                            ? "Listening... speak clearly"
                            : voiceState === "thinking"
                                ? "Processing your request..."
                                : "Speaking... mic paused"}
            </motion.p>

            {/* Keyboard Shortcut Hint */}
            <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
                className="absolute bottom-2 text-xs text-white/20"
            >
                Press ESC to go back
            </motion.p>

            {/* Settings Panel */}
            <VoiceSettingsPanel
                isOpen={showSettings}
                onClose={() => setShowSettings(false)}
            />
        </div>
    );
}
