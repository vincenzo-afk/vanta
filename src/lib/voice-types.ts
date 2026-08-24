export enum ConnectionState {
    DISCONNECTED = 'DISCONNECTED',
    CONNECTING = 'CONNECTING',
    CONNECTED = 'CONNECTED',
    ERROR = 'ERROR'
}

export enum InputMode {
    VOICE_ACTIVITY = 'VOICE_ACTIVITY', // Hands-free
    PUSH_TO_TALK = 'PUSH_TO_TALK'     // Hold-to-speak
}

export interface VoiceMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: number;
    isThought?: boolean;
}

export interface ToolCall {
    id: string;
    name: string;
    args: Record<string, unknown>;
}

export interface WeatherData {
    location: string;
    temperature: number;
    condition: string;
}

export const VOICES = [
    { id: 'Puck', name: 'Puck', desc: 'Playful' },
    { id: 'Charon', name: 'Charon', desc: 'Deep' },
    { id: 'Kore', name: 'Kore', desc: 'Calm' },
    { id: 'Fenrir', name: 'Fenrir', desc: 'Intense' },
    { id: 'Aoede', name: 'Aoede', desc: 'Confident' },
] as const;

export type VoiceName = typeof VOICES[number]['id'];
