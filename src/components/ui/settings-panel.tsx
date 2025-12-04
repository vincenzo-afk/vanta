"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Settings, Mic, Moon, Sun, Globe, Bell, Shield, Palette } from "lucide-react";
import { VoiceSettingsPanel } from "@/components/ui/voice-settings-panel";
import { cn } from "@/lib/utils";

interface SettingsPanelProps {
    isOpen: boolean;
    onClose: () => void;
}

type SettingsTab = "general" | "voice" | "appearance" | "notifications" | "privacy";

export function SettingsPanel({ isOpen, onClose }: SettingsPanelProps) {
    const [activeTab, setActiveTab] = useState<SettingsTab>("voice");

    const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
        { id: "general", label: "General", icon: <Settings className="w-4 h-4" /> },
        { id: "voice", label: "Voice Assistant", icon: <Mic className="w-4 h-4" /> },
        { id: "appearance", label: "Appearance", icon: <Palette className="w-4 h-4" /> },
        { id: "notifications", label: "Notifications", icon: <Bell className="w-4 h-4" /> },
        { id: "privacy", label: "Privacy", icon: <Shield className="w-4 h-4" /> },
    ];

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
                        className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm"
                    />

                    {/* Panel */}
                    <motion.div
                        initial={{ opacity: 0, x: 100 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 100 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="fixed z-[101] top-0 right-0 h-full w-full max-w-2xl bg-slate-900/95 border-l border-white/10 shadow-2xl backdrop-blur-xl flex flex-col"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-white/10">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 border border-purple-500/20">
                                    <Settings className="w-5 h-5 text-purple-400" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-semibold text-white">Settings</h2>
                                    <p className="text-sm text-white/50">Customize your Vanta experience</p>
                                </div>
                            </div>
                            <button
                                onClick={onClose}
                                className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                            >
                                <X className="w-5 h-5 text-white/70" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex flex-1 overflow-hidden">
                            {/* Tabs Sidebar */}
                            <div className="w-48 border-r border-white/10 p-4 space-y-1">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                                            activeTab === tab.id
                                                ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                                                : "text-white/60 hover:text-white hover:bg-white/5"
                                        )}
                                    >
                                        {tab.icon}
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            <div className="flex-1 overflow-y-auto p-6">
                                <AnimatePresence mode="wait">
                                    {activeTab === "voice" && (
                                        <motion.div
                                            key="voice"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.2 }}
                                        >
                                            <VoiceSettingsPanel
                                                isOpen={true}
                                                onClose={() => { }}
                                                variant="inline"
                                            />
                                        </motion.div>
                                    )}

                                    {activeTab === "general" && (
                                        <motion.div
                                            key="general"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.2 }}
                                            className="space-y-6"
                                        >
                                            <div>
                                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                                    <Settings className="w-5 h-5 text-purple-400" />
                                                    General Settings
                                                </h3>
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                                                        <div>
                                                            <p className="font-medium text-white">Language</p>
                                                            <p className="text-sm text-white/50">Select your preferred language</p>
                                                        </div>
                                                        <select className="bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white text-sm">
                                                            <option value="en">English</option>
                                                            <option value="es">Español</option>
                                                            <option value="fr">Français</option>
                                                        </select>
                                                    </div>
                                                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                                                        <div>
                                                            <p className="font-medium text-white">Auto-save Conversations</p>
                                                            <p className="text-sm text-white/50">Automatically save your chat history</p>
                                                        </div>
                                                        <button className="relative w-12 h-6 rounded-full bg-purple-500 transition-colors">
                                                            <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white shadow-md" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {activeTab === "appearance" && (
                                        <motion.div
                                            key="appearance"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.2 }}
                                            className="space-y-6"
                                        >
                                            <div>
                                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                                    <Palette className="w-5 h-5 text-purple-400" />
                                                    Appearance
                                                </h3>
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                                                        <div className="flex items-center gap-3">
                                                            <Moon className="w-5 h-5 text-purple-400" />
                                                            <div>
                                                                <p className="font-medium text-white">Theme</p>
                                                                <p className="text-sm text-white/50">Choose your color theme</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <button className="p-2 rounded-lg bg-purple-500/20 border border-purple-500/30">
                                                                <Moon className="w-4 h-4 text-purple-400" />
                                                            </button>
                                                            <button className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10">
                                                                <Sun className="w-4 h-4 text-white/60" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {activeTab === "notifications" && (
                                        <motion.div
                                            key="notifications"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.2 }}
                                            className="space-y-6"
                                        >
                                            <div>
                                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                                    <Bell className="w-5 h-5 text-purple-400" />
                                                    Notifications
                                                </h3>
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                                                        <div>
                                                            <p className="font-medium text-white">Push Notifications</p>
                                                            <p className="text-sm text-white/50">Receive updates and alerts</p>
                                                        </div>
                                                        <button className="relative w-12 h-6 rounded-full bg-purple-500 transition-colors">
                                                            <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-white shadow-md" />
                                                        </button>
                                                    </div>
                                                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                                                        <div>
                                                            <p className="font-medium text-white">Sound Effects</p>
                                                            <p className="text-sm text-white/50">Play sounds for responses</p>
                                                        </div>
                                                        <button className="relative w-12 h-6 rounded-full bg-white/20 transition-colors">
                                                            <div className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-md" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {activeTab === "privacy" && (
                                        <motion.div
                                            key="privacy"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.2 }}
                                            className="space-y-6"
                                        >
                                            <div>
                                                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                                                    <Shield className="w-5 h-5 text-purple-400" />
                                                    Privacy & Security
                                                </h3>
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                                                        <div>
                                                            <p className="font-medium text-white">Data Collection</p>
                                                            <p className="text-sm text-white/50">Allow usage data collection</p>
                                                        </div>
                                                        <button className="relative w-12 h-6 rounded-full bg-white/20 transition-colors">
                                                            <div className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-md" />
                                                        </button>
                                                    </div>
                                                    <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20">
                                                        <p className="font-medium text-red-400 mb-2">Clear All Data</p>
                                                        <p className="text-sm text-white/50 mb-3">This will delete all your conversations and settings permanently.</p>
                                                        <button className="px-4 py-2 rounded-lg bg-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/30 transition-colors">
                                                            Clear Data
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
