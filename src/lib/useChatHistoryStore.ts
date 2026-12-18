import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ChatAttachment {
    name: string;
    type: string;
    size: number;
    /** Small image preview (data URL) kept for display only. */
    preview?: string;
}

export interface MemoryRecord {
    id: string;
    content: string;
    source: 'explicit' | 'auto' | 'manual';
    createdAt: number;
}

export interface SearchSource {
    title: string;
    url: string;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: number;
    modelName?: string;
    provider?: string;
    reasoning?: string;
    imageUrl?: string;
    sources?: SearchSource[];
    attachments?: ChatAttachment[];
    error?: boolean;
    /** Modes the user turned on for this message. */
    modes?: { search?: boolean; think?: boolean; image?: boolean };
}

export interface ChatSession {
    id: string;
    title: string;
    messages: ChatMessage[];
    createdAt: number;
    updatedAt: number;
    pinned?: boolean;
}

export type ResponseStyle = 'Default' | 'Concise' | 'Detailed' | 'Friendly' | 'Professional';

export interface UserSettings {
    nickname: string;
    moreAboutYou: string;
    customInstructions: string;
    baseStyle: ResponseStyle;
    /** Save and use long-term memories. */
    memoryEnabled: boolean;
    /** Use relevant snippets from other chats as context. */
    historyEnabled: boolean;
}

interface ChatHistoryState {
    sessions: ChatSession[];
    currentSessionId: string | null;
    settings: UserSettings;
    memories: MemoryRecord[];

    newChat: () => void;
    setCurrentSession: (sessionId: string | null) => void;
    /** Creates the session if needed; returns its id. */
    ensureSession: () => string;
    appendMessage: (sessionId: string, message: ChatMessage) => void;
    setMessages: (sessionId: string, messages: ChatMessage[]) => void;
    renameSession: (sessionId: string, title: string) => void;
    togglePin: (sessionId: string) => void;
    deleteSession: (sessionId: string) => void;
    clearAllSessions: () => void;

    updateSettings: (settings: Partial<UserSettings>) => void;

    addMemory: (content: string, source?: MemoryRecord['source']) => boolean;
    removeMemory: (memoryId: string) => void;
    clearMemories: () => void;
}

export const defaultSettings: UserSettings = {
    nickname: '',
    moreAboutYou: '',
    customInstructions: '',
    baseStyle: 'Default',
    memoryEnabled: true,
    historyEnabled: true,
};

export const makeId = (prefix: string) =>
    `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;

const titleFrom = (content: string): string => {
    const clean = content.replace(/\s+/g, ' ').trim();
    if (!clean) return 'New chat';
    return clean.length <= 48 ? clean : `${clean.slice(0, 45).trimEnd()}…`;
};

// localStorage is ~5 MB; never persist large generated images or previews.
const MAX_PERSISTED_DATA_URL = 150_000;
const slimForStorage = (message: ChatMessage): ChatMessage => ({
    ...message,
    imageUrl: message.imageUrl && message.imageUrl.length > MAX_PERSISTED_DATA_URL ? undefined : message.imageUrl,
    attachments: message.attachments?.map(a => ({ ...a, preview: a.preview && a.preview.length > 40_000 ? undefined : a.preview })),
});

export const useChatHistoryStore = create<ChatHistoryState>()(
    persist(
        (set, get) => ({
            sessions: [],
            currentSessionId: null,
            settings: defaultSettings,
            memories: [],

            // A session is only created once the first message is sent, so empty chats never pile up.
            newChat: () => set({ currentSessionId: null }),

            setCurrentSession: (sessionId) => set({ currentSessionId: sessionId }),

            ensureSession: () => {
                const { currentSessionId, sessions } = get();
                if (currentSessionId && sessions.some(s => s.id === currentSessionId)) return currentSessionId;
                const session: ChatSession = {
                    id: makeId('chat'),
                    title: 'New chat',
                    messages: [],
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                };
                set(state => ({ sessions: [session, ...state.sessions], currentSessionId: session.id }));
                return session.id;
            },

            appendMessage: (sessionId, message) => set(state => ({
                sessions: state.sessions.map(session => session.id !== sessionId ? session : {
                    ...session,
                    title: session.messages.length === 0 && message.role === 'user' ? titleFrom(message.content) : session.title,
                    messages: [...session.messages, message],
                    updatedAt: Date.now(),
                }),
            })),

            setMessages: (sessionId, messages) => set(state => ({
                sessions: state.sessions.map(session => session.id !== sessionId ? session : {
                    ...session,
                    title: messages.length > 0 && session.title === 'New chat' ? titleFrom(messages[0].content) : session.title,
                    messages,
                    updatedAt: Date.now(),
                }),
            })),

            renameSession: (sessionId, title) => set(state => ({
                sessions: state.sessions.map(s => s.id === sessionId ? { ...s, title: title.trim().slice(0, 80) || s.title } : s),
            })),

            togglePin: (sessionId) => set(state => ({
                sessions: state.sessions.map(s => s.id === sessionId ? { ...s, pinned: !s.pinned } : s),
            })),

            deleteSession: (sessionId) => set(state => ({
                sessions: state.sessions.filter(s => s.id !== sessionId),
                currentSessionId: state.currentSessionId === sessionId ? null : state.currentSessionId,
            })),

            clearAllSessions: () => set({ sessions: [], currentSessionId: null }),

            updateSettings: (newSettings) => set(state => ({ settings: { ...state.settings, ...newSettings } })),

            addMemory: (content, source = 'explicit') => {
                const normalized = content.trim().replace(/\s+/g, ' ').slice(0, 500);
                if (!normalized) return false;
                const lower = normalized.toLowerCase();
                if (get().memories.some(m => m.content.toLowerCase() === lower)) return false;
                const memory: MemoryRecord = { id: makeId('memory'), content: normalized, source, createdAt: Date.now() };
                set(state => ({ memories: [memory, ...state.memories].slice(0, 100) }));
                return true;
            },

            removeMemory: (memoryId) => set(state => ({ memories: state.memories.filter(m => m.id !== memoryId) })),

            clearMemories: () => set({ memories: [] }),
        }),
        {
            name: 'vanta-chat-history',
            version: 2,
            // Older versions stored messages without ids and many unused settings.
            migrate: (persisted) => {
                const old = (persisted ?? {}) as Partial<ChatHistoryState> & { settings?: Partial<UserSettings> };
                const style = old.settings?.baseStyle;
                return {
                    sessions: (old.sessions ?? []).filter(s => s.messages?.length).map(s => ({
                        ...s,
                        messages: s.messages.map(m => ({ ...m, id: m.id ?? makeId('msg') })),
                    })),
                    currentSessionId: null,
                    settings: {
                        ...defaultSettings,
                        nickname: old.settings?.nickname ?? '',
                        moreAboutYou: old.settings?.moreAboutYou ?? '',
                        customInstructions: old.settings?.customInstructions ?? '',
                        baseStyle: (['Default', 'Concise', 'Detailed', 'Friendly', 'Professional'] as const).find(s => s === style) ?? 'Default',
                        memoryEnabled: old.settings?.memoryEnabled ?? true,
                        historyEnabled: old.settings?.historyEnabled ?? true,
                    },
                    memories: (old.memories ?? []).map(m => ({ ...m, source: m.source === 'auto' || m.source === 'manual' ? m.source : 'explicit' })),
                } as unknown as ChatHistoryState;
            },
            partialize: (state) => ({
                sessions: state.sessions.slice(0, 200).map(s => ({ ...s, messages: s.messages.map(slimForStorage) })),
                currentSessionId: state.currentSessionId,
                settings: state.settings,
                memories: state.memories,
            }),
        }
    )
);

export const groupSessionsByDate = (sessions: ChatSession[]) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const groups: { title: string; sessions: ChatSession[] }[] = [
        { title: 'Pinned', sessions: [] },
        { title: 'Today', sessions: [] },
        { title: 'Yesterday', sessions: [] },
        { title: 'Previous 7 days', sessions: [] },
        { title: 'Previous 30 days', sessions: [] },
        { title: 'Older', sessions: [] },
    ];
    [...sessions].sort((a, b) => b.updatedAt - a.updatedAt).forEach(session => {
        if (session.pinned) return groups[0].sessions.push(session);
        const t = session.updatedAt;
        if (t >= today) groups[1].sessions.push(session);
        else if (t >= today - 86_400_000) groups[2].sessions.push(session);
        else if (t >= today - 7 * 86_400_000) groups[3].sessions.push(session);
        else if (t >= today - 30 * 86_400_000) groups[4].sessions.push(session);
        else groups[5].sessions.push(session);
    });
    return groups.filter(g => g.sessions.length > 0);
};
