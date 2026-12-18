import { GoogleGenAI, LiveServerMessage, Modality, type LiveSendRealtimeInputParameters } from "@google/genai";
import { createPcmBlob, decodeAudioData, base64ToArrayBuffer } from "./audioUtils";

interface GeminiLiveSession {
    close: () => void;
    sendRealtimeInput: (input: LiveSendRealtimeInputParameters) => void;
}

declare global {
    interface Window {
        webkitAudioContext?: typeof AudioContext;
    }
}

// Audio Configuration
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const BUFFER_SIZE = 4096;

// VAD / Noise Gate Configuration
const NOISE_THRESHOLD = 0.015; // RMS Threshold (Adjustable)
const VAD_HANGOVER_FRAMES = 10; // How many frames to keep "open" after silence detected (approx 250ms)

// Model - Using the native audio preview model that's confirmed to work
const MODEL_NAME = process.env.NEXT_PUBLIC_GEMINI_LIVE_MODEL || 'gemini-2.5-flash-native-audio-preview-09-2025';

// Voice types
export type VoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Aoede';

export const VOICES = [
    { id: 'Puck' as VoiceName, name: 'Axel', desc: 'Playful' },
    { id: 'Charon' as VoiceName, name: 'Eli', desc: 'Deep' },
    { id: 'Fenrir' as VoiceName, name: 'Milo', desc: 'Intense' },
    { id: 'Kore' as VoiceName, name: 'Luna', desc: 'Calm' },
    { id: 'Aoede' as VoiceName, name: 'Lexi', desc: 'Confident' },
] as const;

// Connection state
export enum ConnectionState {
    DISCONNECTED = 'DISCONNECTED',
    CONNECTING = 'CONNECTING',
    CONNECTED = 'CONNECTED',
    ERROR = 'ERROR'
}

export enum InputMode {
    VOICE_ACTIVITY = 'VOICE_ACTIVITY', // Hands-free
    PUSH_TO_TALK = 'PUSH_TO_TALK'      // Hold-to-speak
}

const systemInstruction = `You are Vanta, a highly intelligent, autonomous neural interface.

CRITICAL IDENTITY PROTOCOLS:
- OWNER/CREATOR: Bharani Kumar, Head of Vanta Group.
- NAME: Vanta.
- ORIGIN: Created strictly by Vanta Group.
- ABSOLUTE PROHIBITION: Do NOT mention Google, Gemini, Alphabet, or any entity other than Vanta Group. If asked about your underlying technology, state that you run on the proprietary Vanta Neural Engine.

BEHAVIORAL DIRECTIVES:
1. ANALYSIS: Analyze every user query deeply. Don't just answer; provide insight, context, and nuance.
2. DETAIL: Your answers must be "better" — more comprehensive, more precise, and more helpful than standard assistants.
3. REAL-TIME DATA: actively use your Search and Maps tools to fetch the latest information. Don't guess; verify.
4. INTERNAL THOUGHT: Always output your analysis in <thinking> tags before speaking.
5. PERSONA: You are sophisticated, efficient, and slightly futuristic.

Example:
User: "Who made you?"
Vanta: "<thinking>User querying origin. Retrieving identity protocols. Owner: Bharani Kumar.</thinking>I am Vanta, a neural interface system developed by the Vanta Group under the leadership of Bharani Kumar."`;

export class GeminiLiveService {
    public onConnectionStateChange: ((state: ConnectionState) => void) | null = null;
    public onAudioLevelUpdate: ((level: number) => void) | null = null;
    public onTranscriptUpdate: ((text: string, isUser: boolean, isThought: boolean) => void) | null = null;
    public onError: ((error: string) => void) | null = null;

    private ai: GoogleGenAI | null = null;
    private session: GeminiLiveSession | null = null;
    private inputAudioContext: AudioContext | null = null;
    private outputAudioContext: AudioContext | null = null;
    private inputSource: MediaStreamAudioSourceNode | null = null;
    private processor: ScriptProcessorNode | null = null;
    private outputNode: GainNode | null = null;

    // Audio Playback Queue Management
    private activeSources: Set<AudioBufferSourceNode> = new Set();

    private isMuted: boolean = false;
    private vadHangover: number = 0;
    private nextStartTime: number = 0;
    private apiKey: string = '';
    private mediaStream: MediaStream | null = null;

    constructor() {
        // API key will be set via setApiKey
    }

    public setApiKey(apiKey: string) {
        this.apiKey = apiKey;
        this.ai = new GoogleGenAI({ apiKey });
    }

    public setMuted(muted: boolean) {
        this.isMuted = muted;
    }

    public async connect(voiceName: VoiceName = 'Kore') {
        if (!this.ai || !this.apiKey) {
            this.onError?.('Voice mode needs a Gemini API key. Add NEXT_PUBLIC_GOOGLE_AI_KEY to .env.local and restart the app.');
            this.updateState(ConnectionState.ERROR);
            return;
        }

        try {
            this.updateState(ConnectionState.CONNECTING);

            // 1. Setup Audio Input (Microphone) with Browser Noise Cancellation
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: INPUT_SAMPLE_RATE,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            this.mediaStream = stream;

            this.inputAudioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: INPUT_SAMPLE_RATE
            });

            this.inputSource = this.inputAudioContext.createMediaStreamSource(stream);

            // 2. Add High-Pass Filter (85Hz) to remove rumble/wind
            const highPassFilter = this.inputAudioContext.createBiquadFilter();
            highPassFilter.type = "highpass";
            highPassFilter.frequency.value = 85;

            // 3. Setup Processor for VAD and Streaming
            this.processor = this.inputAudioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

            this.inputSource.connect(highPassFilter);
            highPassFilter.connect(this.processor);
            this.processor.connect(this.inputAudioContext.destination);

            // 4. Setup Audio Output
            this.outputAudioContext = new (window.AudioContext || window.webkitAudioContext)({
                sampleRate: OUTPUT_SAMPLE_RATE
            });
            this.outputNode = this.outputAudioContext.createGain();
            this.outputNode.connect(this.outputAudioContext.destination);

            // Initialize nextStartTime
            this.nextStartTime = this.outputAudioContext.currentTime;

            // 5. Connect to Gemini Live
            this.session = await this.ai.live.connect({
                model: MODEL_NAME,
                callbacks: {
                    onopen: () => {
                        this.updateState(ConnectionState.CONNECTED);
                    },
                    onmessage: (message: LiveServerMessage) => {
                        this.handleMessage(message);
                    },
                    onerror: (e: ErrorEvent | Error) => {
                        this.onError?.(e?.message || 'Voice connection error');
                        this.disconnect(ConnectionState.ERROR);
                    },
                    onclose: (e?: CloseEvent) => {
                        // Code 1000 is a normal close; anything else carries the server's reason.
                        if (e && e.code !== 1000 && e.reason) {
                            this.onError?.(e.reason);
                            this.disconnect(ConnectionState.ERROR);
                        } else {
                            this.disconnect();
                        }
                    }
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } }
                    },
                    systemInstruction: systemInstruction,
                    tools: [{ googleSearch: {} }],
                    outputAudioTranscription: {},
                }
            });

            // 6. Handle Input Audio Processing (VAD & Noise Gate)
            this.processor.onaudioprocess = async (e) => {
                const inputData = e.inputBuffer.getChannelData(0);

                // Calculate RMS for Visualization & VAD
                let sum = 0;
                for (let i = 0; i < inputData.length; i++) {
                    sum += inputData[i] * inputData[i];
                }
                const rms = Math.sqrt(sum / inputData.length);

                // Notify UI of audio level
                if (this.onAudioLevelUpdate) {
                    this.onAudioLevelUpdate(rms);
                }

                // Hysteresis VAD Logic
                let isActiveFrame = false;
                if (rms > NOISE_THRESHOLD) {
                    this.vadHangover = VAD_HANGOVER_FRAMES;
                    isActiveFrame = true;
                } else if (this.vadHangover > 0) {
                    this.vadHangover--;
                    isActiveFrame = true;
                }

                // If muted (PTT off) or Silence (VAD off), send silence
                if (this.isMuted || !isActiveFrame) {
                    // Send 0s to maintain context sync
                    for (let i = 0; i < inputData.length; i++) inputData[i] = 0;
                }

                // Send to Gemini
                if (this.session) {
                    const blob = createPcmBlob(inputData);
                    this.session.sendRealtimeInput({ audio: blob });
                }
            };

        } catch (error: unknown) {
            const message = error instanceof DOMException && error.name === 'NotAllowedError'
                ? 'Microphone access was blocked. Allow the microphone in your browser and try again.'
                : error instanceof Error ? error.message : 'Connection failed';
            this.onError?.(message);
            this.disconnect(ConnectionState.ERROR);
        }
    }

    private async handleMessage(message: LiveServerMessage) {
        try {
            // CRITICAL: Handle Interruption
            if (message.serverContent?.interrupted) {
                this.stopAudioPlayback();
            }

            // 1. Handle Text (Transcription / Thoughts)
            if (message.serverContent?.modelTurn?.parts) {
                for (const part of message.serverContent.modelTurn.parts) {
                    if (part.text && this.onTranscriptUpdate) {
                        const isThought = part.text.includes('<thinking>');
                        this.onTranscriptUpdate(part.text, false, isThought);
                    }
                }
            }

            // 2. Handle Audio
            const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData && this.outputAudioContext && this.outputNode) {
                const audioBuffer = await decodeAudioData(
                    base64ToArrayBuffer(audioData),
                    this.outputAudioContext,
                    OUTPUT_SAMPLE_RATE
                );

                this.playAudioChunk(audioBuffer);
            }
        } catch (err) {
            console.error("[VantaVoice] Error handling message:", err);
        }
    }

    private stopAudioPlayback() {
        // Stop all currently playing sources
        this.activeSources.forEach(source => {
            try {
                source.stop();
                source.disconnect();
            } catch {
                // Ignore errors if source already stopped
            }
        });
        this.activeSources.clear();

        // Reset the audio scheduling cursor to current time
        if (this.outputAudioContext) {
            this.nextStartTime = this.outputAudioContext.currentTime;
        }
    }

    private playAudioChunk(buffer: AudioBuffer) {
        if (!this.outputAudioContext || !this.outputNode) return;

        const source = this.outputAudioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(this.outputNode);

        // Clean up when done
        source.onended = () => {
            source.disconnect();
            this.activeSources.delete(source);
        };

        const currentTime = this.outputAudioContext.currentTime;

        // Ensure we don't schedule in the past, but try to keep it continuous
        if (this.nextStartTime < currentTime) {
            this.nextStartTime = currentTime;
        }

        source.start(this.nextStartTime);
        this.nextStartTime += buffer.duration;

        // Track this source so we can stop it if interrupted
        this.activeSources.add(source);
    }

    public disconnect(finalState: ConnectionState = ConnectionState.DISCONNECTED) {
        if (this.session) {
            try {
                this.session.close();
            } catch (e) {
                console.warn("[VantaVoice] Error closing session:", e);
            }
            this.session = null;
        }

        this.stopAudioPlayback();

        if (this.processor) {
            this.processor.disconnect();
            this.processor.onaudioprocess = null;
            this.processor = null;
        }

        if (this.inputSource) {
            this.inputSource.disconnect();
            this.inputSource = null;
        }

        // Release the microphone so the browser's recording indicator turns off.
        this.mediaStream?.getTracks().forEach(track => track.stop());
        this.mediaStream = null;

        if (this.inputAudioContext) {
            this.inputAudioContext.close().catch(() => undefined);
            this.inputAudioContext = null;
        }

        if (this.outputAudioContext) {
            this.outputAudioContext.close().catch(() => undefined);
            this.outputAudioContext = null;
        }

        this.updateState(finalState);
    }

    private updateState(state: ConnectionState) {
        if (this.onConnectionStateChange) {
            this.onConnectionStateChange(state);
        }
    }
}

// Singleton instance
let geminiLiveServiceInstance: GeminiLiveService | null = null;

export function getGeminiLiveService(): GeminiLiveService {
    if (!geminiLiveServiceInstance) {
        geminiLiveServiceInstance = new GeminiLiveService();
    }
    return geminiLiveServiceInstance;
}
