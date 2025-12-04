"use client";

import { cn } from "@/lib/utils";
import { useState, useCallback } from "react";
import {
    Settings,
    Mic,
    MicOff,
    Volume2,
    VolumeX,
    RotateCcw,
    Sparkles,
} from "lucide-react";
import { SiriOrb, OrbState } from "@/components/ui/siri-orb";
import { useVoiceAssistant } from "@/hooks/use-voice-assistant";

// ============================================================================
// MINIMAL BUTTON COMPONENT
// ============================================================================

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "candy" | "default" | "outline" | "ghost";
    size?: "sm" | "md" | "lg" | "icon";
}

const Button: React.FC<ButtonProps> = ({
    children,
    className,
    variant = "default",
    size = "md",
    disabled,
    ...props
}) => {
    const base =
        "inline-flex items-center justify-center rounded-xl font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-900 disabled:opacity-50 disabled:pointer-events-none";
    const variants: Record<string, string> = {
        default:
            "bg-gray-200 text-black hover:bg-gray-300 dark:bg-white/10 dark:text-white dark:hover:bg-white/20",
        candy:
            "bg-gradient-to-r from-pink-500 to-purple-500 text-white hover:from-pink-600 hover:to-purple-600 shadow-lg shadow-pink-500/25",
        outline:
            "border border-white/20 text-white hover:bg-white/10 backdrop-blur-sm",
        ghost: "text-white/70 hover:text-white hover:bg-white/10",
    };
    const sizes: Record<string, string> = {
        sm: "px-3 py-1.5 text-sm",
        md: "px-4 py-2 text-base",
        lg: "px-6 py-3 text-lg",
        icon: "p-2.5",
    };
    return (
        <button
            className={cn(base, variants[variant], sizes[size], className)}
            disabled={disabled}
            {...props}
        >
            {children}
        </button>
    );
};

// ============================================================================
// STATE INDICATOR BADGE
// ============================================================================

const StateIndicator: React.FC<{ state: OrbState }> = ({ state }) => {
    const stateConfig = {
        idle: {
            label: "Ready",
            color: "bg-gray-500",
            pulse: false,
        },
        listening: {
            label: "Listening",
            color: "bg-green-500",
            pulse: true,
        },
        thinking: {
            label: "Processing",
            color: "bg-purple-500",
            pulse: true,
        },
        speaking: {
            label: "Speaking",
            color: "bg-orange-500",
            pulse: true,
        },
    };

    const config = stateConfig[state];

    return (
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/10">
            <div className="relative flex items-center justify-center">
                <div className={cn("w-2.5 h-2.5 rounded-full", config.color)} />
                {config.pulse && (
                    <div
                        className={cn(
                            "absolute w-2.5 h-2.5 rounded-full animate-ping",
                            config.color
                        )}
                    />
                )}
            </div>
            <span className="text-sm font-medium text-white/90">{config.label}</span>
        </div>
    );
};

// ============================================================================
// VOLUME METER
// ============================================================================

const VolumeMeter: React.FC<{ volume: number }> = ({ volume }) => {
    const bars = 8;
    return (
        <div className="flex items-end gap-0.5 h-6">
            {Array.from({ length: bars }).map((_, i) => {
                const threshold = (i + 1) / bars;
                const isActive = volume >= threshold * 0.8;
                const height = 8 + i * 2;
                return (
                    <div
                        key={i}
                        className={cn(
                            "w-1 rounded-full transition-all duration-100",
                            isActive
                                ? "bg-gradient-to-t from-green-500 to-green-300"
                                : "bg-white/20"
                        )}
                        style={{ height: isActive ? height : 4 }}
                    />
                );
            })}
        </div>
    );
};

// ============================================================================
// SIRI ORB DEMO COMPONENT
// ============================================================================

export default function SiriOrbDemo() {
    const [showSettings, setShowSettings] = useState(false);
    const [selectedSize, setSelectedSize] = useState("256px");
    const [animationDuration, setAnimationDuration] = useState(20);
    const [showGlow, setShowGlow] = useState(true);
    const [showPulseRing, setShowPulseRing] = useState(true);

    // Simulated AI response for demo
    const [aiResponse, setAiResponse] = useState<string | null>(null);

    // Voice assistant hook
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
        setThinking,
        setIdle,
    } = useVoiceAssistant({
        onTranscript: (text) => {
            console.log("Transcript:", text);
            // Simulate AI processing
            handleUserInput(text);
        },
        onStateChange: (newState) => {
            console.log("State changed:", newState);
        },
        silenceTimeout: 2000,
        autoStopOnSilence: true,
    });

    // Simulate AI response
    const handleUserInput = useCallback(
        (input: string) => {
            // Move to thinking state
            setThinking();

            // Simulate API delay
            setTimeout(() => {
                const responses = [
                    `I heard you say "${input}". How can I help you with that?`,
                    `Interesting! You mentioned "${input}". Let me think about that...`,
                    `Got it! "${input}" - I'm here to assist you with whatever you need.`,
                    `Thanks for sharing. "${input}" is a great topic. What would you like to know?`,
                ];

                const response = responses[Math.floor(Math.random() * responses.length)];
                setAiResponse(response);

                // Speak the response
                speak(response);
            }, 1500 + Math.random() * 1000);
        },
        [setThinking, speak]
    );

    // Demo: simulate speaking response
    const handleDemoSpeak = useCallback(() => {
        const demoText =
            "Hello! I'm your AI assistant. I can help you with questions, tasks, and more. Just click the microphone and start talking.";
        setAiResponse(demoText);
        speak(demoText);
    }, [speak]);

    // Size options
    const sizeOptions = [
        { value: "128px", label: "S" },
        { value: "192px", label: "M" },
        { value: "256px", label: "L" },
        { value: "320px", label: "XL" },
    ];

    return (
        <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center relative overflow-hidden">
            {/* Background Effects */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />
                <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-radial from-purple-500/5 to-transparent rounded-full" />
            </div>

            {/* State Indicator */}
            <div className="absolute top-8 left-1/2 -translate-x-1/2 z-20">
                <StateIndicator state={state} />
            </div>

            {/* Main Orb */}
            <div className="relative z-10 flex flex-col items-center gap-8">
                <SiriOrb
                    state={state}
                    size={selectedSize}
                    volume={volume}
                    volumeSensitivity={1.2}
                    animationDuration={animationDuration}
                    showGlow={showGlow}
                    showPulseRing={showPulseRing}
                    className="drop-shadow-2xl"
                />

                {/* Volume Meter (visible when listening) */}
                {state === "listening" && (
                    <div className="absolute -bottom-12">
                        <VolumeMeter volume={volume} />
                    </div>
                )}
            </div>

            {/* Transcript Display */}
            {transcript && state === "listening" && (
                <div className="absolute bottom-32 left-1/2 -translate-x-1/2 max-w-md text-center z-20">
                    <p className="text-white/80 text-lg italic bg-white/5 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10">
                        "{transcript}"
                    </p>
                </div>
            )}

            {/* AI Response Display */}
            {aiResponse && state === "speaking" && (
                <div className="absolute bottom-32 left-1/2 -translate-x-1/2 max-w-md text-center z-20">
                    <p className="text-white/90 text-base bg-purple-500/10 backdrop-blur-md px-6 py-3 rounded-2xl border border-purple-500/20">
                        {aiResponse}
                    </p>
                </div>
            )}

            {/* Control Buttons */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 z-20">
                {/* Microphone Button */}
                <Button
                    variant={state === "listening" ? "candy" : "outline"}
                    size="icon"
                    onClick={state === "listening" ? stopListening : startListening}
                    disabled={!isSupported}
                    className={cn(
                        "w-14 h-14 rounded-full",
                        state === "listening" && "animate-pulse"
                    )}
                >
                    {state === "listening" ? (
                        <MicOff className="w-6 h-6" />
                    ) : (
                        <Mic className="w-6 h-6" />
                    )}
                </Button>

                {/* Stop Speaking Button */}
                {state === "speaking" && (
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={stopSpeaking}
                        className="w-14 h-14 rounded-full"
                    >
                        <VolumeX className="w-6 h-6" />
                    </Button>
                )}

                {/* Reset Button */}
                {state !== "idle" && (
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={setIdle}
                        className="w-12 h-12 rounded-full"
                    >
                        <RotateCcw className="w-5 h-5" />
                    </Button>
                )}

                {/* Demo Speak Button (for testing) */}
                {state === "idle" && (
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleDemoSpeak}
                        className="w-12 h-12 rounded-full"
                        title="Demo speak"
                    >
                        <Volume2 className="w-5 h-5" />
                    </Button>
                )}
            </div>

            {/* Error Display */}
            {error && (
                <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20">
                    <p className="text-red-400 text-sm bg-red-500/10 backdrop-blur-md px-4 py-2 rounded-lg border border-red-500/20">
                        {error}
                    </p>
                </div>
            )}

            {/* Settings Button */}
            <div className="absolute right-4 bottom-4 z-20">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowSettings(!showSettings)}
                    className="w-10 h-10 rounded-full"
                >
                    <Settings className="h-5 w-5" />
                </Button>
            </div>

            {/* Settings Panel */}
            {showSettings && (
                <div className="absolute right-4 bottom-16 z-30 w-72 bg-slate-900/95 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl p-5 space-y-5">
                    <div className="flex items-center justify-between">
                        <h3 className="text-white font-semibold flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-purple-400" />
                            Settings
                        </h3>
                        <button
                            onClick={() => setShowSettings(false)}
                            className="text-white/50 hover:text-white"
                        >
                            ✕
                        </button>
                    </div>

                    {/* Size Selection */}
                    <div>
                        <label className="block text-sm font-medium text-white/70 mb-2">
                            Size
                        </label>
                        <div className="flex gap-2">
                            {sizeOptions.map((option) => (
                                <Button
                                    key={option.value}
                                    variant={selectedSize === option.value ? "candy" : "default"}
                                    size="sm"
                                    onClick={() => setSelectedSize(option.value)}
                                    className="flex-1"
                                >
                                    {option.label}
                                </Button>
                            ))}
                        </div>
                    </div>

                    {/* Animation Speed */}
                    <div>
                        <label className="block text-sm font-medium text-white/70 mb-2">
                            Animation Speed: {animationDuration}s
                        </label>
                        <input
                            type="range"
                            min="5"
                            max="40"
                            value={animationDuration}
                            onChange={(e) => setAnimationDuration(Number(e.target.value))}
                            className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-purple-500"
                        />
                    </div>

                    {/* Toggle Options */}
                    <div className="space-y-3">
                        <label className="flex items-center justify-between cursor-pointer">
                            <span className="text-sm text-white/70">Show Glow</span>
                            <input
                                type="checkbox"
                                checked={showGlow}
                                onChange={(e) => setShowGlow(e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="relative w-10 h-5 bg-white/10 peer-focus:ring-2 peer-focus:ring-purple-500 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500"></div>
                        </label>

                        <label className="flex items-center justify-between cursor-pointer">
                            <span className="text-sm text-white/70">Pulse Ring</span>
                            <input
                                type="checkbox"
                                checked={showPulseRing}
                                onChange={(e) => setShowPulseRing(e.target.checked)}
                                className="sr-only peer"
                            />
                            <div className="relative w-10 h-5 bg-white/10 peer-focus:ring-2 peer-focus:ring-purple-500 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500"></div>
                        </label>
                    </div>

                    {/* Browser Support Info */}
                    {!isSupported && (
                        <div className="text-xs text-amber-400 bg-amber-500/10 p-2 rounded-lg">
                            Speech recognition not supported in this browser. Try Chrome or
                            Edge.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
