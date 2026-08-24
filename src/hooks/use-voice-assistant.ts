"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export type VoiceState = "idle" | "listening" | "thinking" | "speaking";

interface UseVoiceAssistantOptions {
    onTranscript?: (transcript: string) => void;
    onStateChange?: (state: VoiceState) => void;
    onVolumeChange?: (volume: number) => void;
    onError?: (error: string) => void;
    silenceTimeout?: number;
    autoStopOnSilence?: boolean;
    noiseReduction?: boolean;
    noiseSensitivity?: number;
    voiceSpeed?: number;
    voicePitch?: number;
    voiceURI?: string;
}

interface UseVoiceAssistantReturn {
    state: VoiceState;
    isListening: boolean;
    isSpeaking: boolean;
    transcript: string;
    volume: number;
    rawVolume: number; // Volume before noise filtering
    error: string | null;
    startListening: () => void;
    stopListening: () => void;
    speak: (text: string) => void;
    stopSpeaking: () => void;
    setThinking: () => void;
    setIdle: () => void;
    isSupported: boolean;
    voices: SpeechSynthesisVoice[];
    selectedVoice: SpeechSynthesisVoice | null;
    setVoice: (voice: SpeechSynthesisVoice | null) => void;
}

// Web Speech API type augmentation
interface SpeechRecognitionEvent extends Event {
    resultIndex: number;
    results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
    error: string;
}

interface ISpeechRecognition extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onstart: (() => void) | null;
    onresult: ((event: SpeechRecognitionEvent) => void) | null;
    onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
}

declare global {
    interface Window {
        SpeechRecognition: new () => ISpeechRecognition;
        webkitSpeechRecognition: new () => ISpeechRecognition;
    }
}

export function useVoiceAssistant(
    options: UseVoiceAssistantOptions = {}
): UseVoiceAssistantReturn {
    const {
        onTranscript,
        onStateChange,
        onVolumeChange,
        onError,
        silenceTimeout = 2000,
        autoStopOnSilence = true,
        noiseReduction = true,
        noiseSensitivity = 50,
        voiceSpeed = 1.0,
        voicePitch = 1.0,
        voiceURI,
    } = options;

    const [state, setState] = useState<VoiceState>("idle");
    const [transcript, setTranscript] = useState("");
    const [volume, setVolume] = useState(0);
    const [rawVolume, setRawVolume] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [isSupported, setIsSupported] = useState(true);

    // Refs for mutable values
    const recognitionRef = useRef<ISpeechRecognition | null>(null);
    const synthRef = useRef<SpeechSynthesisUtterance | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const animationFrameRef = useRef<number>(0);
    const lastSpeechTimeRef = useRef<number>(0);
    const stateRef = useRef<VoiceState>("idle");

    // Noise baseline tracking
    const noiseBaselineRef = useRef<number>(0);
    const noiseCalibrationSamples = useRef<number[]>([]);

    // Store callbacks in refs to avoid dependency issues
    const onVolumeChangeRef = useRef(onVolumeChange);
    const onTranscriptRef = useRef(onTranscript);
    const onErrorRef = useRef(onError);
    const onStateChangeRef = useRef(onStateChange);
    const autoStopOnSilenceRef = useRef(autoStopOnSilence);
    const silenceTimeoutRef = useRef(silenceTimeout);
    const noiseReductionRef = useRef(noiseReduction);
    const noiseSensitivityRef = useRef(noiseSensitivity);

    // Update refs when props change
    useEffect(() => {
        onVolumeChangeRef.current = onVolumeChange;
        onTranscriptRef.current = onTranscript;
        onErrorRef.current = onError;
        onStateChangeRef.current = onStateChange;
        autoStopOnSilenceRef.current = autoStopOnSilence;
        silenceTimeoutRef.current = silenceTimeout;
        noiseReductionRef.current = noiseReduction;
        noiseSensitivityRef.current = noiseSensitivity;
    }, [onVolumeChange, onTranscript, onError, onStateChange, autoStopOnSilence, silenceTimeout, noiseReduction, noiseSensitivity]);

    // Keep stateRef in sync
    useEffect(() => {
        stateRef.current = state;
    }, [state]);

    // Check browser support
    useEffect(() => {
        if (typeof window !== "undefined") {
            const SpeechRecognition =
                window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRecognition) {
                window.setTimeout(() => {
                    setIsSupported(false);
                    setError("Speech recognition is not supported in this browser");
                }, 0);
            }
        }
    }, []);

    // Update state with callback
    const updateState = useCallback((newState: VoiceState) => {
        setState(newState);
        stateRef.current = newState;
        onStateChangeRef.current?.(newState);
    }, []);

    // Stop audio analysis
    const stopAudioAnalysis = useCallback(() => {
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = 0;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track: MediaStreamTrack) => track.stop());
            streamRef.current = null;
        }
        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
        analyserRef.current = null;
        setVolume(0);
        setRawVolume(0);
        // Reset noise calibration
        noiseBaselineRef.current = 0;
        noiseCalibrationSamples.current = [];
    }, []);

    // Stop speech recognition
    const stopListening = useCallback(() => {
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // Ignore errors when stopping
            }
            recognitionRef.current = null;
        }
        stopAudioAnalysis();
    }, [stopAudioAnalysis]);

    // Volume analysis loop - using ref for recursive call
    const analyzeVolumeRef = useRef<() => void>(() => { });

    useEffect(() => {
        analyzeVolumeRef.current = () => {
            if (!analyserRef.current) return;

            const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
            analyserRef.current.getByteFrequencyData(dataArray);

            // Calculate average volume (0-1 range)
            const sum = dataArray.reduce((a, b) => a + b, 0);
            const avg = sum / dataArray.length / 255;
            const rawVol = Math.min(1, avg * 2.5);

            setRawVolume(rawVol);

            // Noise reduction logic
            let processedVolume = rawVol;

            if (noiseReductionRef.current) {
                // Calibrate noise baseline during first few samples
                if (noiseCalibrationSamples.current.length < 10) {
                    noiseCalibrationSamples.current.push(rawVol);
                    if (noiseCalibrationSamples.current.length === 10) {
                        // Calculate baseline as average of first samples
                        noiseBaselineRef.current = noiseCalibrationSamples.current.reduce((a, b) => a + b, 0) / 10;
                    }
                }

                // Apply noise gate based on sensitivity
                // Higher sensitivity = more aggressive noise filtering
                const threshold = noiseBaselineRef.current * (1 + noiseSensitivityRef.current / 50);

                if (rawVol < threshold) {
                    // Below noise threshold - filter it out
                    processedVolume = 0;
                } else {
                    // Above threshold - subtract baseline and normalize
                    processedVolume = Math.max(0, (rawVol - noiseBaselineRef.current) / (1 - noiseBaselineRef.current));
                }
            }

            setVolume(processedVolume);
            onVolumeChangeRef.current?.(processedVolume);

            // Track speech activity (use processed volume for accuracy)
            if (processedVolume > 0.05) {
                lastSpeechTimeRef.current = Date.now();
            }

            // Auto-stop on silence
            if (
                autoStopOnSilenceRef.current &&
                stateRef.current === "listening" &&
                lastSpeechTimeRef.current > 0 &&
                Date.now() - lastSpeechTimeRef.current > silenceTimeoutRef.current
            ) {
                stopListening();
                return;
            }

            animationFrameRef.current = requestAnimationFrame(analyzeVolumeRef.current);
        };
    }, [stopListening]);

    // Start microphone and audio analysis
    const startAudioAnalysis = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            audioContextRef.current = new AudioContext();
            analyserRef.current = audioContextRef.current.createAnalyser();
            analyserRef.current.fftSize = 256;
            analyserRef.current.smoothingTimeConstant = 0.8;

            const source = audioContextRef.current.createMediaStreamSource(stream);
            source.connect(analyserRef.current);

            // Reset noise calibration for fresh start
            noiseCalibrationSamples.current = [];
            noiseBaselineRef.current = 0;

            analyzeVolumeRef.current();
        } catch (err) {
            const message =
                err instanceof Error ? err.message : "Microphone access denied";
            setError(message);
            onErrorRef.current?.(message);
        }
    }, []);

    // Start speech recognition
    const startListening = useCallback(() => {
        if (!isSupported) return;

        const SpeechRecognition =
            window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) return;

        // Stop any previous instance
        if (recognitionRef.current) {
            try {
                recognitionRef.current.stop();
            } catch {
                // Ignore
            }
        }

        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = "en-US";

        recognitionRef.current.onstart = () => {
            updateState("listening");
            lastSpeechTimeRef.current = Date.now();
            startAudioAnalysis();
        };

        recognitionRef.current.onresult = (event: SpeechRecognitionEvent) => {
            let finalTranscript = "";
            let interimTranscript = "";

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                if (result.isFinal) {
                    finalTranscript += result[0].transcript;
                } else {
                    interimTranscript += result[0].transcript;
                }
            }

            const currentTranscript = finalTranscript || interimTranscript;
            setTranscript(currentTranscript);

            if (finalTranscript) {
                onTranscriptRef.current?.(finalTranscript);
            }
        };

        recognitionRef.current.onerror = (event: SpeechRecognitionErrorEvent) => {
            if (event.error !== "aborted") {
                setError(event.error);
                onErrorRef.current?.(event.error);
            }
        };

        recognitionRef.current.onend = () => {
            stopAudioAnalysis();
            if (stateRef.current === "listening") {
                updateState("thinking");
            }
        };

        try {
            recognitionRef.current.start();
        } catch (err) {
            const message =
                err instanceof Error ? err.message : "Failed to start recognition";
            setError(message);
            onErrorRef.current?.(message);
        }
    }, [isSupported, updateState, startAudioAnalysis, stopAudioAnalysis]);

    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);

    // Load voices
    useEffect(() => {
        if (typeof window !== "undefined" && window.speechSynthesis) {
            const loadVoices = () => {
                const availableVoices = window.speechSynthesis.getVoices();
                setVoices(availableVoices);

                if (voiceURI) {
                    const voice = availableVoices.find(v => v.voiceURI === voiceURI);
                    if (voice) {
                        setSelectedVoice(voice);
                        return;
                    }
                }

                // Default to the first English voice if one has not been selected.
                if (availableVoices.length > 0) {
                    const defaultVoice = availableVoices.find(v => v.lang.startsWith('en')) || availableVoices[0];
                    setSelectedVoice(current => current ?? defaultVoice);
                }
            };

            loadVoices();
            window.speechSynthesis.onvoiceschanged = loadVoices;
        }
    }, [voiceURI]);

    // Text-to-Speech with configurable speed and pitch
    const speak = useCallback(
        (text: string) => {
            if (typeof window === "undefined" || !window.speechSynthesis) {
                setError("Speech synthesis not supported");
                return;
            }

            // Cancel any ongoing speech
            window.speechSynthesis.cancel();

            synthRef.current = new SpeechSynthesisUtterance(text);
            synthRef.current.rate = voiceSpeed;
            synthRef.current.pitch = voicePitch;

            if (selectedVoice) {
                synthRef.current.voice = selectedVoice;
            }

            synthRef.current.volume = 1;

            synthRef.current.onstart = () => {
                updateState("speaking");
            };

            synthRef.current.onend = () => {
                updateState("idle");
                setTranscript("");
            };

            synthRef.current.onerror = () => {
                setError("Speech synthesis error");
                onErrorRef.current?.("Speech synthesis error");
                updateState("idle");
            };

            window.speechSynthesis.speak(synthRef.current);
        },
        [updateState, voiceSpeed, voicePitch, selectedVoice]
    );

    // Stop speaking
    const stopSpeaking = useCallback(() => {
        if (typeof window !== "undefined" && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
        updateState("idle");
    }, [updateState]);

    // Manual state setters
    const setThinking = useCallback(() => {
        updateState("thinking");
    }, [updateState]);

    const setIdle = useCallback(() => {
        stopListening();
        stopSpeaking();
        updateState("idle");
        setTranscript("");
    }, [updateState, stopListening, stopSpeaking]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            // Capture current ref values for cleanup
            const recognition = recognitionRef.current;
            const stream = streamRef.current;
            const audioContext = audioContextRef.current;
            const animFrame = animationFrameRef.current;

            if (animFrame) {
                cancelAnimationFrame(animFrame);
            }
            if (recognition) {
                try {
                    recognition.stop();
                } catch {
                    // Ignore
                }
            }
            if (stream) {
                stream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
            }
            if (audioContext) {
                audioContext.close();
            }
            if (typeof window !== "undefined" && window.speechSynthesis) {
                window.speechSynthesis.cancel();
            }
        };
    }, []);

    return {
        state,
        isListening: state === "listening",
        isSpeaking: state === "speaking",
        transcript,
        volume,
        rawVolume,
        error,
        startListening,
        stopListening,
        speak,
        stopSpeaking,
        setThinking,
        setIdle,
        isSupported,
        voices,
        selectedVoice,
        setVoice: setSelectedVoice,
    };
}
