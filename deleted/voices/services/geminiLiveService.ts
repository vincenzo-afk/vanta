import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { ConnectionState, VoiceName } from "../types";
import { createPcmBlob, decodeAudioData, base64ToArrayBuffer } from "./audioUtils";

// Audio Configuration
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const BUFFER_SIZE = 4096;

// VAD / Noise Gate Configuration
const NOISE_THRESHOLD = 0.015; // RMS Threshold (Adjustable)
const VAD_HANGOVER_FRAMES = 10; // How many frames to keep "open" after silence detected (approx 250ms)

export class GeminiLiveService {
    public onConnectionStateChange: ((state: ConnectionState) => void) | null = null;
    public onAudioLevelUpdate: ((level: number) => void) | null = null;
    public onTranscriptUpdate: ((text: string, isUser: boolean, isThought: boolean) => void) | null = null;

    private ai: GoogleGenAI;
    private session: any = null;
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

    constructor() {
        if (!process.env.API_KEY) {
            throw new Error("API_KEY is missing from environment variables");
        }
        this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    }

    public setMuted(muted: boolean) {
        this.isMuted = muted;
    }

    public async connect(voiceName: VoiceName = 'Kore') {
        try {
            this.updateState(ConnectionState.CONNECTING);

            // 1. Setup Audio Input (Microphone) with Browser Noise Cancellation
            // Critical for Cross-Talk: echoCancellation ensures the AI doesn't hear itself
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: INPUT_SAMPLE_RATE,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });

            this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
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
            this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
                sampleRate: OUTPUT_SAMPLE_RATE
            });
            this.outputNode = this.outputAudioContext.createGain();
            this.outputNode.connect(this.outputAudioContext.destination);

            // Initialize nextStartTime
            this.nextStartTime = this.outputAudioContext.currentTime;

            // 5. Connect to Gemini Live
            this.session = await this.ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        console.log("Session connected");
                        this.updateState(ConnectionState.CONNECTED);
                    },
                    onmessage: (message: LiveServerMessage) => {
                        this.handleMessage(message);
                    },
                    onerror: (e) => {
                        console.error("Session error", e);
                        this.updateState(ConnectionState.ERROR);
                        this.disconnect();
                    },
                    onclose: (e) => {
                        console.log("Session closed", e);
                        this.updateState(ConnectionState.DISCONNECTED);
                        this.disconnect();
                    }
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } }
                    },
                    systemInstruction: `You are Vanta, a highly intelligent, autonomous neural interface.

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
                    Vanta: "<thinking>User querying origin. Retrieving identity protocols. Owner: Bharani Kumar.</thinking>I am Vanta, a neural interface system developed by the Vanta Group under the leadership of Bharani Kumar."`,
                    tools: [
                        { googleSearch: {} }, 
                        { googleMaps: {} }
                    ],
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
                    for(let i=0; i<inputData.length; i++) inputData[i] = 0;
                }

                // Send to Gemini
                if (this.session) {
                    const blob = createPcmBlob(inputData);
                    this.session.sendRealtimeInput({ media: blob });
                }
            };

        } catch (error) {
            console.error("Connection failed:", error);
            this.updateState(ConnectionState.ERROR);
            this.disconnect();
        }
    }

    private async handleMessage(message: LiveServerMessage) {
        try {
            // CRITICAL: Handle Interruption
            // If the server detects the user is speaking, it sends an 'interrupted' flag.
            // We must stop current audio immediately to allow the user to speak.
            if (message.serverContent?.interrupted) {
                console.log("Interruption signal received. Stopping playback.");
                this.stopAudioPlayback();
                // We do not return here, because the same message might contain the start of the new response.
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
            console.error("Error handling message:", err);
        }
    }

    private stopAudioPlayback() {
        // Stop all currently playing sources
        this.activeSources.forEach(source => {
            try {
                source.stop();
                source.disconnect();
            } catch (e) {
                // Ignore errors if source already stopped
            }
        });
        this.activeSources.clear();

        // Reset the audio scheduling cursor to current time
        // This ensures the next chunk plays immediately, not in the future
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

    public disconnect() {
        if (this.session) {
            try {
                this.session.close();
            } catch (e) {
                console.warn("Error closing session:", e);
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

        if (this.inputAudioContext) {
            this.inputAudioContext.close();
            this.inputAudioContext = null;
        }

        if (this.outputAudioContext) {
            this.outputAudioContext.close();
            this.outputAudioContext = null;
        }

        this.updateState(ConnectionState.DISCONNECTED);
    }

    private updateState(state: ConnectionState) {
        if (this.onConnectionStateChange) {
            this.onConnectionStateChange(state);
        }
    }
}