"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

// Voice assistant settings types
export type VoiceMode = "hands-free" | "push-to-talk";

export interface VoiceSettings {
    mode: VoiceMode;
    noiseReduction: boolean;
    noiseSensitivity: number; // 0-100, higher = more aggressive noise filtering
    autoStopOnSilence: boolean;
    silenceTimeout: number; // ms
    voiceSpeed: number; // 0.5 - 2.0
    voicePitch: number; // 0.5 - 2.0
    continuousListening: boolean; // For hands-free mode
    voiceURI?: string; // Selected voice URI
}

const defaultSettings: VoiceSettings = {
    mode: "push-to-talk",
    noiseReduction: true,
    noiseSensitivity: 50,
    autoStopOnSilence: true,
    silenceTimeout: 2000,
    voiceSpeed: 1.0,
    voicePitch: 1.0,
    continuousListening: false,
    voiceURI: undefined,
};

interface VoiceSettingsContextType {
    settings: VoiceSettings;
    updateSettings: (updates: Partial<VoiceSettings>) => void;
    resetSettings: () => void;
}

const VoiceSettingsContext = createContext<VoiceSettingsContextType | null>(null);

const STORAGE_KEY = "vanta-voice-settings";

export function VoiceSettingsProvider({ children }: { children: React.ReactNode }) {
    const [settings, setSettings] = useState<VoiceSettings>(defaultSettings);
    const [isHydrated, setIsHydrated] = useState(false);

    // Load settings from localStorage on mount
    useEffect(() => {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                setSettings({ ...defaultSettings, ...parsed });
            }
        } catch (e) {
            console.error("Failed to load voice settings:", e);
        }
        setIsHydrated(true);
    }, []);

    // Save settings to localStorage whenever they change
    useEffect(() => {
        if (isHydrated) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            } catch (e) {
                console.error("Failed to save voice settings:", e);
            }
        }
    }, [settings, isHydrated]);

    const updateSettings = useCallback((updates: Partial<VoiceSettings>) => {
        setSettings((prev) => ({ ...prev, ...updates }));
    }, []);

    const resetSettings = useCallback(() => {
        setSettings(defaultSettings);
    }, []);

    return (
        <VoiceSettingsContext.Provider value={{ settings, updateSettings, resetSettings }}>
            {children}
        </VoiceSettingsContext.Provider>
    );
}

export function useVoiceSettings() {
    const context = useContext(VoiceSettingsContext);
    if (!context) {
        throw new Error("useVoiceSettings must be used within a VoiceSettingsProvider");
    }
    return context;
}

export { defaultSettings };
