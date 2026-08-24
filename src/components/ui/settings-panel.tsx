"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    X, Settings, Bell, Shield,
    UserCog, Database, Lock, User, ChevronDown, ChevronUp, Play,
    LayoutGrid, Brain, Check, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { useChatHistoryStore } from "@/lib/useChatHistoryStore";

interface SettingsPanelProps {
    isOpen: boolean;
    onClose: () => void;
}

type SettingsTab = "general" | "notifications" | "personalization" | "apps" | "data" | "security" | "parental" | "account";

export function SettingsPanel({ isOpen, onClose }: SettingsPanelProps) {
    const [activeTab, setActiveTab] = useState<SettingsTab>("general");
    const [isAdvancedOpen, setIsAdvancedOpen] = useState(true);

    // Use persisted settings from store
    const { settings, updateSettings, memories, removeMemory, clearMemories } = useChatHistoryStore();

    const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
        { id: "general", label: "General", icon: <Settings className="w-4 h-4" /> },
        { id: "notifications", label: "Notifications", icon: <Bell className="w-4 h-4" /> },
        { id: "personalization", label: "Personalization", icon: <UserCog className="w-4 h-4" /> },
        { id: "apps", label: "Apps & Connections", icon: <LayoutGrid className="w-4 h-4" /> },
        { id: "data", label: "Data controls", icon: <Database className="w-4 h-4" /> },
        { id: "security", label: "Security", icon: <Shield className="w-4 h-4" /> },
        { id: "parental", label: "Parental controls", icon: <Lock className="w-4 h-4" /> },
        { id: "account", label: "Account", icon: <User className="w-4 h-4" /> },
    ];

    const accentColors = [
        { name: "Purple", class: "bg-purple-500" },
        { name: "Orange", class: "bg-orange-500" },
        { name: "Blue", class: "bg-blue-500" },
        { name: "Green", class: "bg-green-500" },
        { name: "Pink", class: "bg-pink-500" },
        { name: "Cyan", class: "bg-cyan-500" },
    ];

    const appearances = ["System", "Dark", "Light"] as const;
    // Updated to use actual Gemini Live voices
    const voices = [
        { id: "Puck", name: "Axel", desc: "Playful & Energetic" },
        { id: "Charon", name: "Eli", desc: "Deep & Calm" },
        { id: "Kore", name: "Luna", desc: "Warm & Balanced" },
        { id: "Fenrir", name: "Milo", desc: "Bold & Intense" },
        { id: "Aoede", name: "Lexi", desc: "Confident & Clear" },
    ];
    const baseStyles = ["Default", "Concise", "Detailed", "Friendly", "Professional"];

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
                        className="fixed z-[101] top-0 right-0 h-full w-full max-w-3xl bg-[#171717] border-l border-white/10 shadow-2xl flex flex-col"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-white/5">
                            <h2 className="text-xl font-semibold text-white">Settings</h2>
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
                            <div className="w-64 border-r border-white/5 p-4 space-y-1 overflow-y-auto">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                                            activeTab === tab.id
                                                ? "bg-white/10 text-white"
                                                : "text-white/50 hover:text-white hover:bg-white/5"
                                        )}
                                    >
                                        {tab.icon}
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Tab Content */}
                            <div className="flex-1 overflow-y-auto p-8">
                                <AnimatePresence mode="wait">
                                    {activeTab === "general" && (
                                        <motion.div
                                            key="general"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="space-y-8"
                                        >
                                            <h3 className="text-2xl font-semibold text-white mb-6">General</h3>

                                            <div className="space-y-6">
                                                {/* Appearance */}
                                                <DropdownSetting
                                                    label="Appearance"
                                                    value={settings.appearance}
                                                    options={appearances as unknown as string[]}
                                                    onChange={(v) => updateSettings({ appearance: v as typeof settings.appearance })}
                                                />

                                                {/* Accent Color */}
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-white">Accent color</span>
                                                        <div className="flex items-center gap-2">
                                                            {accentColors.map((color) => (
                                                                <button
                                                                    key={color.name}
                                                                    onClick={() => updateSettings({ accentColor: color.name })}
                                                                    className={cn(
                                                                        "w-6 h-6 rounded-full transition-all flex items-center justify-center",
                                                                        color.class,
                                                                        settings.accentColor === color.name && "ring-2 ring-white ring-offset-2 ring-offset-[#171717]"
                                                                    )}
                                                                >
                                                                    {settings.accentColor === color.name && (
                                                                        <Check className="w-3 h-3 text-white" />
                                                                    )}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="h-px bg-white/5" />

                                                {/* Language */}
                                                <DropdownSetting
                                                    label="Language"
                                                    value={settings.language}
                                                    options={["Auto-detect", "English", "Spanish", "French", "German", "Japanese", "Chinese"]}
                                                    onChange={(v) => updateSettings({ language: v })}
                                                />

                                                {/* Spoken Language */}
                                                <div className="space-y-4">
                                                    <DropdownSetting
                                                        label="Spoken language"
                                                        value={settings.spokenLanguage}
                                                        options={["Auto-detect", "English", "Spanish", "French", "German", "Japanese"]}
                                                        onChange={(v) => updateSettings({ spokenLanguage: v })}
                                                    />
                                                    <p className="text-sm text-white/40">
                                                        For best results, select the language you mainly speak. If it&apos;s not listed, it may still be supported via auto-detection.
                                                    </p>
                                                </div>
                                                <div className="h-px bg-white/5" />

                                                {/* Voice */}
                                                <div className="flex items-center justify-between">
                                                    <div className="flex flex-col">
                                                        <span className="text-white">Voice</span>
                                                        <span className="text-xs text-white/40">
                                                            {voices.find(v => v.id === settings.voice)?.desc || "Select a voice"}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <button className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
                                                            <Play className="w-3 h-3 fill-current" />
                                                            <span className="text-sm">Play</span>
                                                        </button>
                                                        <Dropdown
                                                            value={voices.find(v => v.id === settings.voice)?.name || settings.voice}
                                                            options={voices.map(v => v.name)}
                                                            onChange={(name) => {
                                                                const voice = voices.find(v => v.name === name);
                                                                if (voice) {
                                                                    updateSettings({ voice: voice.id });
                                                                }
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="h-px bg-white/5" />

                                                {/* Separate Voice Mode */}
                                                <div className="space-y-4">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-white">Separate voice mode</span>
                                                        <Switch
                                                            checked={settings.separateVoiceMode}
                                                            onCheckedChange={(v) => updateSettings({ separateVoiceMode: v })}
                                                        />
                                                    </div>
                                                    <p className="text-sm text-white/40">
                                                        Keep Vanta Voice in a separate full screen, without real time transcripts and visuals.
                                                    </p>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {activeTab === "personalization" && (
                                        <motion.div
                                            key="personalization"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="space-y-8"
                                        >
                                            <h3 className="text-2xl font-semibold text-white mb-6">Personalization</h3>

                                            <div className="space-y-6">
                                                {/* Base Style */}
                                                <div className="space-y-2">
                                                    <DropdownSetting
                                                        label="Base style and tone"
                                                        value={settings.baseStyle}
                                                        options={baseStyles}
                                                        onChange={(v) => updateSettings({ baseStyle: v })}
                                                    />
                                                    <p className="text-sm text-white/40">
                                                        Set the style and tone of how Vanta responds to you. This doesn&apos;t impact Vanta&apos;s capabilities.
                                                    </p>
                                                </div>
                                                <div className="h-px bg-white/5" />

                                                {/* Custom Instructions */}
                                                <div className="space-y-3">
                                                    <span className="text-white block">Custom instructions</span>
                                                    <textarea
                                                        value={settings.customInstructions}
                                                        onChange={(e) => updateSettings({ customInstructions: e.target.value })}
                                                        placeholder="What would you like Vanta to know about you to provide better responses?"
                                                        className="w-full h-32 bg-white/5 border border-white/10 rounded-xl p-4 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-purple-500/50 resize-none"
                                                    />
                                                </div>
                                                <div className="h-px bg-white/5" />

                                                {/* About You */}
                                                <div className="space-y-4">
                                                    <h4 className="text-lg font-medium text-white">About you</h4>
                                                    <div className="space-y-3">
                                                        <label className="text-sm text-white/70 block">Nickname</label>
                                                        <input
                                                            type="text"
                                                            value={settings.nickname}
                                                            onChange={(e) => updateSettings({ nickname: e.target.value })}
                                                            placeholder="How should Vanta call you?"
                                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-white placeholder:text-white/20 focus:outline-none focus:border-purple-500/50"
                                                        />
                                                    </div>
                                                    <div className="space-y-3">
                                                        <label className="text-sm text-white/70 block">More about you</label>
                                                        <textarea
                                                            value={settings.moreAboutYou}
                                                            onChange={(e) => updateSettings({ moreAboutYou: e.target.value })}
                                                            placeholder="Interests, values, or preferences to keep in mind"
                                                            className="w-full h-24 bg-white/5 border border-white/10 rounded-xl p-4 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-purple-500/50 resize-none"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="h-px bg-white/5" />

                                                {/* Memory */}
                                                <div className="space-y-6">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-lg font-medium text-white">Memory</span>
                                                            <Brain className="w-4 h-4 text-white/40" />
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={clearMemories}
                                                            disabled={memories.length === 0}
                                                            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 text-sm text-white transition-colors"
                                                        >
                                                            Clear all
                                                        </button>
                                                    </div>

                                                    {settings.memoryEnabled && memories.length > 0 && (
                                                        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                                                            <div className="flex items-center justify-between text-xs text-white/50">
                                                                <span>Saved memories ({memories.length})</span>
                                                                <span>Stored locally</span>
                                                            </div>
                                                            {memories.slice(0, 10).map(memory => (
                                                                <div key={memory.id} className="flex items-start gap-2 rounded-lg bg-white/5 px-3 py-2">
                                                                    <p className="min-w-0 flex-1 text-sm text-white/80">{memory.content}</p>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => removeMemory(memory.id)}
                                                                        className="shrink-0 rounded p-1 text-white/40 hover:bg-red-500/20 hover:text-red-300"
                                                                        aria-label={`Remove memory: ${memory.content}`}
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}

                                                    <div className="space-y-4">
                                                        <ToggleSetting
                                                            label="Reference saved memories"
                                                            description="Let Vanta save and use memories when responding."
                                                            checked={settings.memoryEnabled}
                                                            onChange={(v) => updateSettings({ memoryEnabled: v })}
                                                        />
                                                        <ToggleSetting
                                                            label="Reference chat history"
                                                            description="Let Vanta reference recent conversations when responding."
                                                            checked={settings.historyEnabled}
                                                            onChange={(v) => updateSettings({ historyEnabled: v })}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="h-px bg-white/5" />

                                                {/* Advanced Section */}
                                                <div className="space-y-4">
                                                    <button
                                                        onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
                                                        className="flex items-center gap-2 text-lg font-medium text-white hover:text-white/80 transition-colors"
                                                    >
                                                        Advanced {isAdvancedOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                    </button>

                                                    <AnimatePresence>
                                                        {isAdvancedOpen && (
                                                            <motion.div
                                                                initial={{ opacity: 0, height: 0 }}
                                                                animate={{ opacity: 1, height: "auto" }}
                                                                exit={{ opacity: 0, height: 0 }}
                                                                className="space-y-6 pl-1"
                                                            >
                                                                <ToggleSetting
                                                                    label="Web search"
                                                                    description="Let Vanta automatically search the web for answers."
                                                                    checked={settings.webSearch}
                                                                    onChange={(v) => updateSettings({ webSearch: v })}
                                                                />
                                                                <ToggleSetting
                                                                    label="Code"
                                                                    description="Let Vanta execute code using Code Interpreter."
                                                                    checked={settings.codeInterpreter}
                                                                    onChange={(v) => updateSettings({ codeInterpreter: v })}
                                                                />
                                                                <ToggleSetting
                                                                    label="Canvas"
                                                                    description="Collaborate with Vanta on text and code."
                                                                    checked={settings.canvas}
                                                                    onChange={(v) => updateSettings({ canvas: v })}
                                                                />
                                                                <ToggleSetting
                                                                    label="Vanta Voice"
                                                                    description="Enable voice mode in Vanta"
                                                                    checked={settings.voiceEnabled}
                                                                    onChange={(v) => updateSettings({ voiceEnabled: v })}
                                                                />
                                                                <ToggleSetting
                                                                    label="Advanced voice"
                                                                    description="Have more natural conversations in voice mode."
                                                                    checked={settings.advancedVoice}
                                                                    onChange={(v) => updateSettings({ advancedVoice: v })}
                                                                />
                                                                <ToggleSetting
                                                                    label="Connector search"
                                                                    description="Let Vanta automatically search connected sources for answers."
                                                                    checked={settings.connectorSearch}
                                                                    onChange={(v) => updateSettings({ connectorSearch: v })}
                                                                />
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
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
                                            className="space-y-8"
                                        >
                                            <h3 className="text-2xl font-semibold text-white mb-6">Notifications</h3>
                                            <div className="space-y-6">
                                                <ToggleSetting
                                                    label="Push notifications"
                                                    description="Receive updates and alerts on your device."
                                                    checked={true}
                                                    onChange={() => { }}
                                                />
                                                <ToggleSetting
                                                    label="Sound effects"
                                                    description="Play sounds for messages and responses."
                                                    checked={false}
                                                    onChange={() => { }}
                                                />
                                                <ToggleSetting
                                                    label="Email notifications"
                                                    description="Receive important updates via email."
                                                    checked={true}
                                                    onChange={() => { }}
                                                />
                                            </div>
                                        </motion.div>
                                    )}

                                    {activeTab === "data" && (
                                        <motion.div
                                            key="data"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="space-y-8"
                                        >
                                            <h3 className="text-2xl font-semibold text-white mb-6">Data Controls</h3>
                                            <div className="space-y-6">
                                                <ToggleSetting
                                                    label="Improve Vanta for everyone"
                                                    description="Allow your conversations to help improve AI models."
                                                    checked={false}
                                                    onChange={() => { }}
                                                />
                                                <ToggleSetting
                                                    label="Save chat history"
                                                    description="Save and sync your chat history across devices."
                                                    checked={true}
                                                    onChange={() => { }}
                                                />
                                                <div className="pt-4 border-t border-white/5">
                                                    <button className="px-4 py-2 rounded-lg bg-red-500/10 text-red-400 text-sm font-medium hover:bg-red-500/20 transition-colors">
                                                        Delete all chats
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {/* Placeholders for other tabs */}
                                    {['apps', 'security', 'parental', 'account'].includes(activeTab) && (
                                        <motion.div
                                            key={activeTab}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            className="flex flex-col items-center justify-center h-full text-white/40"
                                        >
                                            <div className="p-4 rounded-full bg-white/5 mb-4">
                                                {tabs.find(t => t.id === activeTab)?.icon}
                                            </div>
                                            <p>Settings for {tabs.find(t => t.id === activeTab)?.label} coming soon.</p>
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

// Toggle Setting Component
function ToggleSetting({
    label,
    description,
    checked,
    onChange
}: {
    label: string;
    description: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <div className="flex items-center justify-between">
            <div className="space-y-1">
                <span className="text-white block">{label}</span>
                <p className="text-sm text-white/40">{description}</p>
            </div>
            <Switch checked={checked} onCheckedChange={onChange} />
        </div>
    );
}

// Dropdown Setting Component
function DropdownSetting({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: string[];
    onChange: (value: string) => void;
}) {
    return (
        <>
            <div className="flex items-center justify-between">
                <span className="text-white">{label}</span>
                <Dropdown value={value} options={options} onChange={onChange} />
            </div>
            <div className="h-px bg-white/5" />
        </>
    );
}

// Dropdown Component
function Dropdown({
    value,
    options,
    onChange,
}: {
    value: string;
    options: string[];
    onChange: (value: string) => void;
}) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 text-white/70 cursor-pointer hover:text-white"
            >
                {value} <ChevronDown className="w-4 h-4" />
            </button>

            <AnimatePresence>
                {isOpen && (
                    <>
                        <div
                            className="fixed inset-0 z-10"
                            onClick={() => setIsOpen(false)}
                        />
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="absolute right-0 top-full mt-2 w-48 bg-[#222] border border-white/10 rounded-lg shadow-xl overflow-hidden z-20"
                        >
                            {options.map((option) => (
                                <button
                                    key={option}
                                    onClick={() => {
                                        onChange(option);
                                        setIsOpen(false);
                                    }}
                                    className={cn(
                                        "w-full text-left px-4 py-2 text-sm transition-colors",
                                        value === option
                                            ? "bg-purple-500/20 text-purple-400"
                                            : "text-white/70 hover:bg-white/5 hover:text-white"
                                    )}
                                >
                                    {option}
                                </button>
                            ))}
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
