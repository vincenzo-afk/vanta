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

export const VOICES = [
  { id: 'Puck', name: 'Axel', desc: 'Playful' },
  { id: 'Charon', name: 'Eli', desc: 'Deep' },
  { id: 'Fenrir', name: 'Milo', desc: 'Intense' },
  { id: 'Kore', name: 'Luna', desc: 'Calm' },
  { id: 'Aoede', name: 'Lexi', desc: 'Confident' },
] as const;

export type VoiceName = typeof VOICES[number]['id'];