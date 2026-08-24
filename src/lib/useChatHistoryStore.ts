import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ChatAttachment {
    name: string;
    type: string;
    size: number;
}

export interface MemoryRecord {
    id: string;
    content: string;
    source: 'explicit' | 'profile';
    createdAt: number;
}

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: number;
    usedModel?: string;
    usedModelName?: string;
    provider?: string;
    isImageGeneration?: boolean;
    isVideoGeneration?: boolean;
    generatedUrl?: string;
    attachments?: ChatAttachment[];
}

export interface ChatSession {
    id: string;
    title: string;
    messages: ChatMessage[];
    createdAt: number;
    updatedAt: number;
}

export interface UserSettings {
    // General
    appearance: 'System' | 'Dark' | 'Light';
    accentColor: string;
    language: string;
    spokenLanguage: string;
    voice: string;
    separateVoiceMode: boolean;

    // Personalization
    baseStyle: string;
    customInstructions: string;
    nickname: string;
    moreAboutYou: string;
    memoryEnabled: boolean;
    historyEnabled: boolean;

    // Advanced
    webSearch: boolean;
    codeInterpreter: boolean;
    canvas: boolean;
    voiceEnabled: boolean;
    advancedVoice: boolean;
    connectorSearch: boolean;
}

interface ChatHistoryState {
    // Chat Sessions
    sessions: ChatSession[];
    currentSessionId: string | null;

    // User Settings
    settings: UserSettings;
    memories: MemoryRecord[];

    // Actions - Sessions
    createNewSession: () => string;
    setCurrentSession: (sessionId: string) => void;
    addMessageToSession: (sessionId: string, message: ChatMessage) => void;
    updateSessionTitle: (sessionId: string, title: string) => void;
    deleteSession: (sessionId: string) => void;
    clearAllSessions: () => void;
    getCurrentSession: () => ChatSession | null;

    // Actions - Settings
    updateSettings: (settings: Partial<UserSettings>) => void;
    resetSettings: () => void;

    // Actions - Memory
    addMemory: (content: string, source?: MemoryRecord['source']) => void;
    removeMemory: (memoryId: string) => void;
    clearMemories: () => void;
}

const defaultSettings: UserSettings = {
    appearance: 'System',
    accentColor: 'Purple',
    language: 'Auto-detect',
    spokenLanguage: 'Auto-detect',
    voice: 'Maple',
    separateVoiceMode: true,
    baseStyle: 'Default',
    customInstructions: '',
    nickname: '',
    moreAboutYou: '',
    memoryEnabled: true,
    historyEnabled: true,
    webSearch: true,
    codeInterpreter: true,
    canvas: true,
    voiceEnabled: true,
    advancedVoice: true,
    connectorSearch: true,
};

// Generate a title from the first message
const generateTitle = (content: string): string => {
    const cleanContent = content.replace(/\[.*?\]/g, '').trim();
    if (cleanContent.length <= 40) return cleanContent;
    return cleanContent.substring(0, 37) + '...';
};

// Generate unique ID
const generateId = (): string => {
    return `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

export const useChatHistoryStore = create<ChatHistoryState>()(
    persist(
        (set, get) => ({
            sessions: [],
            currentSessionId: null,
            settings: defaultSettings,
            memories: [],

            createNewSession: () => {
                const newSession: ChatSession = {
                    id: generateId(),
                    title: 'New Chat',
                    messages: [],
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                };

                set(state => ({
                    sessions: [newSession, ...state.sessions],
                    currentSessionId: newSession.id,
                }));

                return newSession.id;
            },

            setCurrentSession: (sessionId: string) => {
                set({ currentSessionId: sessionId });
            },

            addMessageToSession: (sessionId: string, message: ChatMessage) => {
                set(state => {
                    const sessions = state.sessions.map(session => {
                        if (session.id === sessionId) {
                            const updatedMessages = [...session.messages, message];
                            // Update title if this is the first user message
                            const title = session.messages.length === 0 && message.role === 'user'
                                ? generateTitle(message.content)
                                : session.title;

                            return {
                                ...session,
                                messages: updatedMessages,
                                title,
                                updatedAt: Date.now(),
                            };
                        }
                        return session;
                    });

                    return { sessions };
                });
            },

            updateSessionTitle: (sessionId: string, title: string) => {
                set(state => ({
                    sessions: state.sessions.map(session =>
                        session.id === sessionId
                            ? { ...session, title, updatedAt: Date.now() }
                            : session
                    ),
                }));
            },

            deleteSession: (sessionId: string) => {
                set(state => {
                    const newSessions = state.sessions.filter(s => s.id !== sessionId);
                    const newCurrentId = state.currentSessionId === sessionId
                        ? (newSessions.length > 0 ? newSessions[0].id : null)
                        : state.currentSessionId;

                    return {
                        sessions: newSessions,
                        currentSessionId: newCurrentId,
                    };
                });
            },

            clearAllSessions: () => {
                set({ sessions: [], currentSessionId: null });
            },

            getCurrentSession: () => {
                const state = get();
                if (!state.currentSessionId) return null;
                return state.sessions.find(s => s.id === state.currentSessionId) || null;
            },

            updateSettings: (newSettings: Partial<UserSettings>) => {
                set(state => ({
                    settings: { ...state.settings, ...newSettings },
                }));
            },

            resetSettings: () => {
                set({ settings: defaultSettings });
            },

            addMemory: (content: string, source: MemoryRecord['source'] = 'explicit') => {
                const normalized = content.trim().replace(/\s+/g, ' ');
                if (!normalized) return;

                set(state => {
                    const duplicate = state.memories.some(memory =>
                        memory.content.localeCompare(normalized, undefined, { sensitivity: 'accent' }) === 0
                    );
                    if (duplicate) return state;

                    const memory: MemoryRecord = {
                        id: `memory_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                        content: normalized.slice(0, 500),
                        source,
                        createdAt: Date.now(),
                    };
                    return { memories: [memory, ...state.memories].slice(0, 50) };
                });
            },

            removeMemory: (memoryId: string) => {
                set(state => ({ memories: state.memories.filter(memory => memory.id !== memoryId) }));
            },

            clearMemories: () => {
                set({ memories: [] });
            },
        }),
        {
            name: 'vanta-chat-history',
            partialize: (state) => ({
                sessions: state.sessions.slice(0, 100), // Keep max 100 sessions
                currentSessionId: state.currentSessionId,
                settings: state.settings,
                memories: state.memories.slice(0, 50),
            }),
        }
    )
);

// Helper to group sessions by date
export const groupSessionsByDate = (sessions: ChatSession[]) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterday = today - 86400000;
    const lastWeek = today - 7 * 86400000;
    const lastMonth = today - 30 * 86400000;

    const groups: { title: string; sessions: ChatSession[] }[] = [
        { title: 'Today', sessions: [] },
        { title: 'Yesterday', sessions: [] },
        { title: 'Previous 7 Days', sessions: [] },
        { title: 'Previous 30 Days', sessions: [] },
        { title: 'Older', sessions: [] },
    ];

    sessions.forEach(session => {
        const sessionDate = new Date(session.updatedAt);
        const sessionDay = new Date(sessionDate.getFullYear(), sessionDate.getMonth(), sessionDate.getDate()).getTime();

        if (sessionDay >= today) {
            groups[0].sessions.push(session);
        } else if (sessionDay >= yesterday) {
            groups[1].sessions.push(session);
        } else if (sessionDay >= lastWeek) {
            groups[2].sessions.push(session);
        } else if (sessionDay >= lastMonth) {
            groups[3].sessions.push(session);
        } else {
            groups[4].sessions.push(session);
        }
    });

    return groups.filter(g => g.sessions.length > 0);
};
