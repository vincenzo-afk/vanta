"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Power, ArrowLeft, Settings, Hand, Zap, VolumeX, RotateCcw, Activity, Sparkles } from "lucide-react";
import { SiriOrb } from "@/components/ui/siri-orb";
import { VoiceSettingsPanel } from "@/components/ui/voice-settings-panel";
import { useVoiceSettings, AI_VOICES, type AIVoiceName } from "@/contexts/voice-settings-context";
import { getGeminiLiveService, ConnectionState, InputMode, VOICES, type VoiceName } from "@/lib/geminiLiveService";
import { API_KEYS } from "@/lib/ai-config";
import { cn } from "@/lib/utils";
import Image from "next/image";

type VoiceState = "idle" | "listening" | "thinking" | "speaking";

export default function VoiceAssistantPage() {
    const router = useRouter();
    const { settings, updateSettings } = useVoiceSettings();
    const [showSettings, setShowSettings] = useState(false);

    // Gemini Live State
    const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
    const [isPushingTalk, setIsPushingTalk] = useState(false);
    const [audioLevel, setAudioLevel] = useState(0);
    const [currentThought, setCurrentThought] = useState('');
    const [transcript, setTranscript] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    // Sync input mode with settings
    const inputMode = settings.mode === 'push-to-talk' ? InputMode.PUSH_TO_TALK : InputMode.VOICE_ACTIVITY;
    const selectedVoice = settings.aiVoice as VoiceName;

    // Map connection state to voice state for UI
    const voiceState: VoiceState = connectionState === ConnectionState.CONNECTED
        ? (audioLevel > 0.015 ? "listening" : (currentThought ? "thinking" : "idle"))
        : "idle";

    // Get singleton service instance
    const geminiServiceRef = useRef(getGeminiLiveService());

    // Initialize service with API key
    useEffect(() => {
        // Try environment variable first, then fallback to config
        const apiKey = process.env.NEXT_PUBLIC_GOOGLE_AI_KEY || API_KEYS.GOOGLE_AI;
        geminiServiceRef.current.setApiKey(apiKey);
    }, []);

    // Handle connection
    const toggleConnection = useCallback(async () => {
        setErrorMessage('');
        if (connectionState === ConnectionState.CONNECTED) {
            geminiServiceRef.current.disconnect();
            setCurrentThought('');
            setTranscript('');
        } else {
            await geminiServiceRef.current.connect(selectedVoice);
        }
    }, [connectionState, selectedVoice]);

    // Handle Voice Change
    const handleVoiceChange = async (voice: AIVoiceName) => {
        updateSettings({ aiVoice: voice });
        if (connectionState === ConnectionState.CONNECTED) {
            geminiServiceRef.current.disconnect();
            setTimeout(async () => {
                await geminiServiceRef.current.connect(voice as VoiceName);
            }, 500);
        }
    };

    // Toggle input mode via settings
    const toggleInputMode = () => {
        const newMode = settings.mode === 'push-to-talk' ? 'hands-free' : 'push-to-talk';
        updateSettings({
            mode: newMode,
            continuousListening: newMode === 'hands-free',
            autoStopOnSilence: newMode === 'push-to-talk'
        });
    };

    // Mute Logic based on Mode
    useEffect(() => {
        if (inputMode === InputMode.PUSH_TO_TALK) {
            geminiServiceRef.current.setMuted(!isPushingTalk);
        } else {
            geminiServiceRef.current.setMuted(false);
        }
    }, [inputMode, isPushingTalk]);

    // Handle transcript updates from service
    const handleTranscriptUpdate = useCallback((text: string, isUser: boolean, isThought: boolean) => {
        setTranscript(prev => {
            const fullText = prev + text;

            // Regex to extract ALL thoughts
            const thoughtRegex = /<thinking>([\s\S]*?)<\/thinking>/g;
            let match;
            let lastThought = '';

            // Find the LAST thought in the buffer to display
            while ((match = thoughtRegex.exec(fullText)) !== null) {
                lastThought = match[1];
            }

            if (lastThought) {
                setCurrentThought(lastThought);
            }

            return fullText;
        });
    }, []);

    // Setup service callbacks
    useEffect(() => {
        const service = geminiServiceRef.current;

        service.onConnectionStateChange = (state) => {
            setConnectionState(state as ConnectionState);
            if (state !== ConnectionState.ERROR) {
                setErrorMessage('');
            }
        };

        service.onAudioLevelUpdate = (level) => {
            setAudioLevel(level);
        };

        service.onTranscriptUpdate = handleTranscriptUpdate;

        service.onError = (error: string) => {
            setErrorMessage(error);
            console.error('[VoicePage] Error:', error);
        };

        return () => {
            service.disconnect();
        };
    }, [handleTranscriptUpdate]);

    const isConnected = connectionState === ConnectionState.CONNECTED;
    const isConnecting = connectionState === ConnectionState.CONNECTING;

    // PTT Handlers
    const startPTT = () => setIsPushingTalk(true);
    const stopPTT = () => setIsPushingTalk(false);

    // Handle going back
    const handleBack = useCallback(() => {
        geminiServiceRef.current.disconnect();
        router.back();
    }, [router]);

    // Handle escape key
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                handleBack();
            }
            // Space for push-to-talk
            if (e.code === "Space" && inputMode === InputMode.PUSH_TO_TALK && isConnected && !e.repeat) {
                e.preventDefault();
                startPTT();
            }
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            if (e.code === "Space" && inputMode === InputMode.PUSH_TO_TALK) {
                e.preventDefault();
                stopPTT();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("keyup", handleKeyUp);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("keyup", handleKeyUp);
        };
    }, [handleBack, inputMode, isConnected]);

    // Reset function
    const handleReset = () => {
        setCurrentThought('');
        setTranscript('');
        setAudioLevel(0);
    };

    return (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 overflow-hidden p-6">
            {/* Background Effects */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1 }}
                    className={cn(
                        "absolute top-1/4 left-1/4 w-[500px] h-[500px] rounded-full blur-3xl transition-colors duration-1000",
                        isConnected ? "bg-purple-500/20" : "bg-purple-500/10"
                    )}
                />
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1, delay: 0.2 }}
                    className={cn(
                        "absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full blur-3xl transition-colors duration-1000",
                        isConnected ? "bg-cyan-500/20" : "bg-cyan-500/10"
                    )}
                />
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 1, delay: 0.4 }}
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-radial from-purple-500/5 to-transparent rounded-full"
                />
            </div>

            {/* Header */}
            <header className="w-full max-w-5xl flex justify-between items-center z-10">
                <div className="flex items-center gap-3">
                    {/* Back Button */}
                    <motion.button
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        onClick={handleBack}
                        className="w-10 h-10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 rounded-full transition-all"
                    >
                        <ArrowLeft size={20} />
                    </motion.button>

                    {/* Logo */}
                    <div className="w-10 h-10 relative overflow-hidden rounded-xl border border-purple-500/30 bg-purple-500/10">
                        <Image
                            src="/logo.png"
                            alt="Vanta Logo"
                            fill
                            className="object-cover"
                        />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
                            VANTA
                            <Sparkles className="w-4 h-4 text-purple-400" />
                        </h1>
                        <p className="text-xs text-purple-400/60 font-mono uppercase">Neural Interface</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Mode Toggle */}
                    <motion.button
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={toggleInputMode}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium border transition-all",
                            inputMode === InputMode.PUSH_TO_TALK
                                ? 'border-orange-500/50 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20'
                                : 'border-cyan-500/50 bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20'
                        )}
                    >
                        {inputMode === InputMode.PUSH_TO_TALK ? <Hand size={14} /> : <Zap size={14} />}
                        {inputMode === InputMode.PUSH_TO_TALK ? 'Push to Talk' : 'Hands Free'}
                    </motion.button>

                    {/* Connection Status */}
                    <div className={cn(
                        "flex items-center gap-2 px-3 py-2 rounded-full text-xs font-mono border transition-all",
                        isConnected ? 'border-green-500/30 bg-green-500/10 text-green-400' :
                            isConnecting ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400' :
                                'border-slate-700 bg-slate-800/50 text-slate-400'
                    )}>
                        <div className={cn(
                            "w-2 h-2 rounded-full",
                            isConnected ? 'bg-green-500 animate-pulse' :
                                isConnecting ? 'bg-yellow-500' :
                                    'bg-slate-500'
                        )}></div>
                        {connectionState}
                    </div>

                    {/* Settings Button */}
                    <motion.button
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => setShowSettings(true)}
                        className="w-10 h-10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 rounded-full transition-all border border-white/10"
                    >
                        <Settings size={18} />
                    </motion.button>
                </div>
            </header>

            {/* Main Orb Area */}
            <main className="flex-1 flex flex-col items-center justify-center z-10 relative w-full max-w-3xl">
                {/* Siri Orb */}
                <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 20 }}
                    className="relative"
                >
                    <SiriOrb
                        state={voiceState}
                        size="240px"
                        volume={audioLevel}
                        volumeSensitivity={3}
                        showGlow={true}
                        showPulseRing={isConnected}
                    />

                    {/* PTT Ring when connected */}
                    {isConnected && inputMode === InputMode.PUSH_TO_TALK && (
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{
                                scale: isPushingTalk ? 1.05 : 1,
                                opacity: 1,
                                borderColor: isPushingTalk ? 'rgba(34, 197, 94, 0.5)' : 'rgba(249, 115, 22, 0.3)'
                            }}
                            onMouseDown={startPTT}
                            onMouseUp={stopPTT}
                            onMouseLeave={stopPTT}
                            onTouchStart={startPTT}
                            onTouchEnd={stopPTT}
                            className={cn(
                                "absolute inset-0 rounded-full border-4 cursor-pointer transition-all duration-200",
                                isPushingTalk ? "border-green-500/50 bg-green-500/5" : "border-orange-500/30 hover:border-orange-500/50"
                            )}
                        />
                    )}
                </motion.div>

                {/* Status Text */}
                <motion.div
                    className="text-center mt-8 min-h-20"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                >
                    {/* Error Message Display */}
                    {errorMessage && (
                        <div className="bg-red-500/20 border border-red-500/40 rounded-xl px-4 py-3 mb-4 max-w-lg mx-auto">
                            <p className="text-red-300 text-sm mb-2">{errorMessage}</p>
                            <p className="text-red-200/60 text-xs">
                                Get an API key from{' '}
                                <a
                                    href="https://aistudio.google.com/apikey"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-purple-400 hover:text-purple-300 underline"
                                >
                                    Google AI Studio
                                </a>
                                {' '}and add it to <code className="bg-slate-800 px-1 rounded text-xs">.env.local</code>
                            </p>
                        </div>
                    )}

                    {!isConnected && !isConnecting && !errorMessage && (
                        <p className="text-slate-400 text-xl animate-pulse">Press Initialize to start</p>
                    )}
                    {!isConnected && !isConnecting && errorMessage && (
                        <p className="text-slate-400 text-lg">Update your API key and try again</p>
                    )}
                    {isConnecting && (
                        <p className="text-purple-400 text-xl animate-pulse">Establishing connection...</p>
                    )}
                    {isConnected && inputMode === InputMode.VOICE_ACTIVITY && (
                        <p className="text-cyan-300 text-xl">
                            {audioLevel > 0.015 ? "I'm listening..." : "Speak anytime..."}
                        </p>
                    )}
                    {isConnected && inputMode === InputMode.PUSH_TO_TALK && !isPushingTalk && (
                        <p className="text-slate-500 text-lg">Press and hold to speak</p>
                    )}
                    {isConnected && inputMode === InputMode.PUSH_TO_TALK && isPushingTalk && (
                        <p className="text-green-400 text-xl animate-pulse">Recording...</p>
                    )}
                </motion.div>

                {/* Thinking Display */}
                <AnimatePresence>
                    {currentThought && isConnected && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            className="absolute bottom-0 left-1/2 -translate-x-1/2 max-w-2xl w-full"
                        >
                            <div className="bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-purple-500/20 p-4 shadow-xl">
                                <div className="flex items-center gap-2 mb-2 text-purple-400">
                                    <Activity size={14} className="animate-pulse" />
                                    <span className="text-xs font-mono uppercase tracking-widest">Processing</span>
                                </div>
                                <p className="text-purple-200/80 text-sm font-light line-clamp-3">
                                    {currentThought}
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            {/* Footer Controls */}
            <footer className="w-full max-w-3xl flex flex-col items-center gap-6 z-10">
                {/* Voice Selector */}
                <motion.div
                    className="bg-slate-900/50 rounded-xl border border-slate-800 p-2 flex flex-wrap justify-center gap-2"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                >
                    {VOICES.map(voice => (
                        <button
                            key={voice.id}
                            onClick={() => handleVoiceChange(voice.id)}
                            className={cn(
                                "px-4 py-2 rounded-full text-xs font-medium transition-all duration-200",
                                selectedVoice === voice.id
                                    ? 'bg-purple-500 text-white shadow-lg shadow-purple-500/30'
                                    : 'text-slate-400 hover:text-purple-200 hover:bg-slate-800'
                            )}
                            title={voice.desc}
                        >
                            {voice.name}
                        </button>
                    ))}
                </motion.div>

                {/* Main Controls */}
                <motion.div
                    className="flex justify-center items-center gap-6"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                >
                    {/* Reset Button */}
                    <AnimatePresence>
                        {isConnected && currentThought && (
                            <motion.button
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0, opacity: 0 }}
                                onClick={handleReset}
                                className="w-12 h-12 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-all border border-white/10"
                            >
                                <RotateCcw className="w-5 h-5" />
                            </motion.button>
                        )}
                    </AnimatePresence>

                    {/* Main Power Button */}
                    <button
                        onClick={toggleConnection}
                        className={cn(
                            "relative group flex items-center justify-center w-20 h-20 rounded-full border-2 transition-all duration-300",
                            isConnected
                                ? 'border-red-500/50 bg-red-500/10 hover:bg-red-500/20 text-red-400 shadow-[0_0_30px_rgba(239,68,68,0.3)]'
                                : 'border-purple-500/50 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 shadow-[0_0_30px_rgba(139,92,246,0.3)]'
                        )}
                    >
                        <Power size={32} />
                        <span className="absolute -bottom-10 text-xs font-medium uppercase tracking-widest text-slate-500 group-hover:text-slate-300 transition-colors">
                            {isConnected ? 'Disconnect' : 'Initialize'}
                        </span>
                    </button>

                    {/* Mute Button (when connected) */}
                    <AnimatePresence>
                        {isConnected && (
                            <motion.button
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0, opacity: 0 }}
                                onClick={() => geminiServiceRef.current.setMuted(!isPushingTalk)}
                                className="w-12 h-12 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-all border border-white/10"
                            >
                                <VolumeX className="w-5 h-5" />
                            </motion.button>
                        )}
                    </AnimatePresence>
                </motion.div>

                {/* Footer Text */}
                <motion.div
                    className="text-center text-xs text-slate-600 font-mono"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.6 }}
                >
                    <p>VANTA VOICE // REAL-TIME AI // NATIVE AUDIO</p>
                </motion.div>

                {/* Keyboard Hint */}
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.8 }}
                    className="text-xs text-white/20"
                >
                    {inputMode === InputMode.PUSH_TO_TALK
                        ? "Hold SPACE to speak • ESC to go back"
                        : "ESC to go back"
                    }
                </motion.p>
            </footer>

            {/* Settings Panel */}
            <VoiceSettingsPanel
                isOpen={showSettings}
                onClose={() => setShowSettings(false)}
                onVoiceChange={handleVoiceChange}
            />
        </div>
    );
}
