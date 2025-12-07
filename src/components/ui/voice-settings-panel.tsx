"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Settings,
    Mic,
    Hand,
    Volume2,
    VolumeX,
    Gauge,
    Clock,
    RotateCcw,
    Waves,
    X,
    Sparkles
} from "lucide-react";
import { useVoiceSettings, type VoiceMode, AI_VOICES, type AIVoiceName } from "@/contexts/voice-settings-context";
import { cn } from "@/lib/utils";

interface VoiceSettingsPanelProps {
    isOpen: boolean;
    onClose: () => void;
    variant?: "modal" | "inline";
    onVoiceChange?: (voice: AIVoiceName) => void;
}

export function VoiceSettingsPanel({ isOpen, onClose, variant = "modal", onVoiceChange }: VoiceSettingsPanelProps) {
    const { settings, updateSettings, resetSettings } = useVoiceSettings();
    const [availableVoices, setAvailableVoices] = React.useState<SpeechSynthesisVoice[]>([]);

    React.useEffect(() => {
        if (typeof window !== "undefined" && window.speechSynthesis) {
            const loadVoices = () => {
                const voices = window.speechSynthesis.getVoices();
                setAvailableVoices(voices);
            };
            loadVoices();
            window.speechSynthesis.onvoiceschanged = loadVoices;
        }
    }, []);

    const handleAIVoiceChange = (voiceId: AIVoiceName) => {
        updateSettings({ aiVoice: voiceId });
        onVoiceChange?.(voiceId);
    };

    const modeOptions: { value: VoiceMode; label: string; description: string; icon: React.ReactNode }[] = [
        {
            value: "push-to-talk",
            label: "Push to Talk",
            description: "Hold button or SPACE to speak",
            icon: <Mic className="w-5 h-5" />,
        },
        {
            value: "hands-free",
            label: "Hands-Free",
            description: "Continuous listening mode",
            icon: <Hand className="w-5 h-5" />,
        },
    ];

    const content = (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 border border-purple-500/20">
                        <Settings className="w-5 h-5 text-purple-400" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold text-white">Voice Settings</h3>
                        <p className="text-sm text-white/50">Configure voice assistant</p>
                    </div>
                </div>
                {variant === "modal" && (
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                    >
                        <X className="w-5 h-5 text-white/70" />
                    </button>
                )}
            </div>

            {/* AI Voice Selection */}
            <div className="space-y-3">
                <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    AI Voice
                </label>
                <div className="grid grid-cols-2 gap-2">
                    {AI_VOICES.map((voice) => (
                        <button
                            key={voice.id}
                            onClick={() => handleAIVoiceChange(voice.id)}
                            className={cn(
                                "p-3 rounded-xl border transition-all text-left",
                                settings.aiVoice === voice.id
                                    ? "bg-purple-500/20 border-purple-500/50 shadow-lg shadow-purple-500/10"
                                    : "bg-white/5 border-white/10 hover:bg-white/10"
                            )}
                        >
                            <p className={cn(
                                "font-medium text-sm",
                                settings.aiVoice === voice.id ? "text-purple-300" : "text-white"
                            )}>
                                {voice.name}
                            </p>
                            <p className="text-xs text-white/50 mt-0.5">{voice.desc}</p>
                        </button>
                    ))}
                </div>
            </div>

            {/* Voice Mode */}
            <div className="space-y-3">
                <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                    <Mic className="w-4 h-4 text-green-400" />
                    Input Mode
                </label>
                <div className="grid grid-cols-2 gap-3">
                    {modeOptions.map((option) => (
                        <button
                            key={option.value}
                            onClick={() => {
                                updateSettings({
                                    mode: option.value,
                                    continuousListening: option.value === "hands-free",
                                    autoStopOnSilence: option.value === "push-to-talk",
                                });
                            }}
                            className={cn(
                                "p-4 rounded-xl border transition-all text-left",
                                settings.mode === option.value
                                    ? "bg-green-500/20 border-green-500/50 shadow-lg shadow-green-500/10"
                                    : "bg-white/5 border-white/10 hover:bg-white/10"
                            )}
                        >
                            <div className={cn(
                                "mb-2",
                                settings.mode === option.value ? "text-green-400" : "text-white/60"
                            )}>
                                {option.icon}
                            </div>
                            <p className="font-medium text-white text-sm">{option.label}</p>
                            <p className="text-xs text-white/50 mt-1">{option.description}</p>
                        </button>
                    ))}
                </div>
            </div>

            {/* Noise Reduction */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                        <Waves className="w-4 h-4 text-blue-400" />
                        Noise Reduction
                    </label>
                    <button
                        onClick={() => updateSettings({ noiseReduction: !settings.noiseReduction })}
                        className={cn(
                            "relative w-12 h-6 rounded-full transition-colors",
                            settings.noiseReduction ? "bg-blue-500" : "bg-white/20"
                        )}
                    >
                        <motion.div
                            animate={{ x: settings.noiseReduction ? 24 : 2 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                        />
                    </button>
                </div>

                <AnimatePresence>
                    {settings.noiseReduction && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-2"
                        >
                            <div className="flex items-center justify-between text-xs text-white/50">
                                <span>Sensitivity</span>
                                <span>{settings.noiseSensitivity}%</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={settings.noiseSensitivity}
                                onChange={(e) => updateSettings({ noiseSensitivity: parseInt(e.target.value) })}
                                className="w-full h-2 rounded-full appearance-none bg-white/10 cursor-pointer
                                    [&::-webkit-slider-thumb]:appearance-none 
                                    [&::-webkit-slider-thumb]:w-4 
                                    [&::-webkit-slider-thumb]:h-4 
                                    [&::-webkit-slider-thumb]:rounded-full 
                                    [&::-webkit-slider-thumb]:bg-blue-500
                                    [&::-webkit-slider-thumb]:shadow-lg
                                    [&::-webkit-slider-thumb]:cursor-pointer"
                            />
                            <p className="text-xs text-white/40">
                                Higher = more aggressive noise filtering
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Silence Detection */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                        <VolumeX className="w-4 h-4 text-orange-400" />
                        Auto-Stop on Silence
                    </label>
                    <button
                        onClick={() => updateSettings({ autoStopOnSilence: !settings.autoStopOnSilence })}
                        className={cn(
                            "relative w-12 h-6 rounded-full transition-colors",
                            settings.autoStopOnSilence ? "bg-orange-500" : "bg-white/20"
                        )}
                    >
                        <motion.div
                            animate={{ x: settings.autoStopOnSilence ? 24 : 2 }}
                            transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            className="absolute top-1 w-4 h-4 rounded-full bg-white shadow-md"
                        />
                    </button>
                </div>

                <AnimatePresence>
                    {settings.autoStopOnSilence && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-2"
                        >
                            <div className="flex items-center justify-between text-xs text-white/50">
                                <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    Silence Timeout
                                </span>
                                <span>{settings.silenceTimeout / 1000}s</span>
                            </div>
                            <input
                                type="range"
                                min="500"
                                max="5000"
                                step="500"
                                value={settings.silenceTimeout}
                                onChange={(e) => updateSettings({ silenceTimeout: parseInt(e.target.value) })}
                                className="w-full h-2 rounded-full appearance-none bg-white/10 cursor-pointer
                                    [&::-webkit-slider-thumb]:appearance-none 
                                    [&::-webkit-slider-thumb]:w-4 
                                    [&::-webkit-slider-thumb]:h-4 
                                    [&::-webkit-slider-thumb]:rounded-full 
                                    [&::-webkit-slider-thumb]:bg-orange-500
                                    [&::-webkit-slider-thumb]:shadow-lg
                                    [&::-webkit-slider-thumb]:cursor-pointer"
                            />
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Browser Voice Selection (for TTS fallback) */}
            <div className="space-y-3">
                <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-pink-400" />
                    Fallback TTS Voice
                </label>
                <select
                    value={settings.voiceURI || ""}
                    onChange={(e) => updateSettings({ voiceURI: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-purple-500/50"
                >
                    <option value="">Default System Voice</option>
                    {availableVoices.map((voice) => (
                        <option key={voice.voiceURI} value={voice.voiceURI}>
                            {voice.name} ({voice.lang})
                        </option>
                    ))}
                </select>
                <p className="text-xs text-white/40">Used when real-time audio is unavailable</p>
            </div>

            {/* Voice Output Settings */}
            <div className="space-y-4">
                <label className="text-sm font-medium text-white/80 flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-cyan-400" />
                    TTS Settings
                </label>

                {/* Speed */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-white/50">
                        <span>Speed</span>
                        <span>{settings.voiceSpeed.toFixed(1)}x</span>
                    </div>
                    <input
                        type="range"
                        min="0.5"
                        max="2"
                        step="0.1"
                        value={settings.voiceSpeed}
                        onChange={(e) => updateSettings({ voiceSpeed: parseFloat(e.target.value) })}
                        className="w-full h-2 rounded-full appearance-none bg-white/10 cursor-pointer
                            [&::-webkit-slider-thumb]:appearance-none 
                            [&::-webkit-slider-thumb]:w-4 
                            [&::-webkit-slider-thumb]:h-4 
                            [&::-webkit-slider-thumb]:rounded-full 
                            [&::-webkit-slider-thumb]:bg-cyan-500
                            [&::-webkit-slider-thumb]:shadow-lg
                            [&::-webkit-slider-thumb]:cursor-pointer"
                    />
                </div>

                {/* Pitch */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-white/50">
                        <span>Pitch</span>
                        <span>{settings.voicePitch.toFixed(1)}</span>
                    </div>
                    <input
                        type="range"
                        min="0.5"
                        max="2"
                        step="0.1"
                        value={settings.voicePitch}
                        onChange={(e) => updateSettings({ voicePitch: parseFloat(e.target.value) })}
                        className="w-full h-2 rounded-full appearance-none bg-white/10 cursor-pointer
                            [&::-webkit-slider-thumb]:appearance-none 
                            [&::-webkit-slider-thumb]:w-4 
                            [&::-webkit-slider-thumb]:h-4 
                            [&::-webkit-slider-thumb]:rounded-full 
                            [&::-webkit-slider-thumb]:bg-cyan-500
                            [&::-webkit-slider-thumb]:shadow-lg
                            [&::-webkit-slider-thumb]:cursor-pointer"
                    />
                </div>
            </div>

            {/* Reset Button */}
            <button
                onClick={resetSettings}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-white/10 text-white/60 hover:text-white hover:bg-white/5 transition-all"
            >
                <RotateCcw className="w-4 h-4" />
                Reset to Defaults
            </button>
        </div>
    );

    if (variant === "inline") {
        return <div className="p-4">{content}</div>;
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm"
                    />
                    {/* Panel */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="fixed z-[111] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md max-h-[85vh] overflow-y-auto p-6 rounded-2xl bg-slate-900/95 border border-white/10 shadow-2xl backdrop-blur-xl"
                    >
                        {content}
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
