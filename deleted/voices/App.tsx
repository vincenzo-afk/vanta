import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Mic, MicOff, Power, Activity, Disc, Hand, Zap, Users, Settings2 } from 'lucide-react';
import { GeminiLiveService } from './services/geminiLiveService';
import Visualizer from './components/Visualizer';
import ThinkingLog from './components/ThinkingLog';
import { ConnectionState, InputMode, VOICES, VoiceName } from './types';

// Singleton instance to avoid re-creation on renders
const geminiService = new GeminiLiveService();

const App: React.FC = () => {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [inputMode, setInputMode] = useState<InputMode>(InputMode.VOICE_ACTIVITY);
  const [isPushingTalk, setIsPushingTalk] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [currentThought, setCurrentThought] = useState('');
  const [rawTranscriptBuffer, setRawTranscriptBuffer] = useState('');
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>('Kore');
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);

  // Handle connection
  const toggleConnection = useCallback(async () => {
    if (connectionState === ConnectionState.CONNECTED) {
      geminiService.disconnect();
    } else {
      await geminiService.connect(selectedVoice);
    }
  }, [connectionState, selectedVoice]);

  // Handle Voice Change (Reconnect if active)
  const handleVoiceChange = async (voice: VoiceName) => {
    setSelectedVoice(voice);
    if (connectionState === ConnectionState.CONNECTED) {
        // Disconnect and immediately reconnect with new voice
        geminiService.disconnect();
        // Small delay to ensure clean teardown before reconnecting
        setTimeout(async () => {
             await geminiService.connect(voice);
        }, 500);
    }
    setShowVoiceMenu(false);
  };

  // Handle Input Mode Toggle
  const toggleInputMode = () => {
    setInputMode(prev => prev === InputMode.VOICE_ACTIVITY ? InputMode.PUSH_TO_TALK : InputMode.VOICE_ACTIVITY);
  };

  // Mute Logic based on Mode
  useEffect(() => {
    if (inputMode === InputMode.PUSH_TO_TALK) {
        // In PTT, mute if NOT pushing
        geminiService.setMuted(!isPushingTalk);
    } else {
        // In Voice Activity (Hands-free), never mute
        geminiService.setMuted(false);
    }
  }, [inputMode, isPushingTalk]);

  // Handle transcript updates from service
  const handleTranscriptUpdate = useCallback((text: string, isUser: boolean, isThought: boolean) => {
    setRawTranscriptBuffer(prev => {
        const fullText = prev + text;
        
        // Regex to extract ALL thoughts
        const thoughtRegex = /<thinking>([\s\S]*?)<\/thinking>/g;
        let match;
        let lastThought = '';
        
        // Find the LAST thought in the buffer to display
        while ((match = thoughtRegex.exec(fullText)) !== null) {
            lastThought = match[1];
        }
        
        if (lastThought) {
            setCurrentThought(lastThought);
        }

        return fullText;
    });
  }, []);

  useEffect(() => {
    // Setup Service Callbacks
    geminiService.onConnectionStateChange = (state) => {
      setConnectionState(state as ConnectionState);
    };

    geminiService.onAudioLevelUpdate = (level) => {
        setAudioLevel(level);
    };
    
    geminiService.onTranscriptUpdate = handleTranscriptUpdate;

    // Cleanup
    return () => {
      geminiService.disconnect();
    };
  }, [handleTranscriptUpdate]);

  const isConnected = connectionState === ConnectionState.CONNECTED;
  const isConnecting = connectionState === ConnectionState.CONNECTING;
  
  // PTT Handlers
  const startPTT = () => setIsPushingTalk(true);
  const stopPTT = () => setIsPushingTalk(false);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-between p-6 overflow-hidden relative select-none">
        
        {/* Background Gradients */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
            <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-cyan-900/20 rounded-full blur-[100px]"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-slate-900/40 rounded-full blur-[100px]"></div>
        </div>

        {/* Header */}
        <header className="w-full max-w-5xl flex justify-between items-center z-10">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-cyan-500/10 border border-cyan-500/30 rounded-lg flex items-center justify-center">
                    <Activity size={20} className="text-cyan-400" />
                </div>
                <div>
                    <h1 className="text-xl font-bold text-slate-100 tracking-tight">VANTA</h1>
                    <p className="text-xs text-cyan-400/60 font-mono uppercase">Vanta Neural Interface</p>
                </div>
            </div>
            
            <div className="flex items-center gap-4">
                <button 
                  onClick={toggleInputMode}
                  className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono border transition-all ${
                    inputMode === InputMode.PUSH_TO_TALK 
                      ? 'border-orange-500/50 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20' 
                      : 'border-cyan-500/50 bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20'
                  }`}
                  title="Toggle Input Mode"
                >
                   {inputMode === InputMode.PUSH_TO_TALK ? <Hand size={12} /> : <Zap size={12} />}
                   {inputMode === InputMode.PUSH_TO_TALK ? 'HOLD TO SPEAK' : 'HANDS FREE'}
                </button>

                <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono border ${
                    isConnected ? 'border-green-500/30 bg-green-500/10 text-green-400' : 
                    isConnecting ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400' :
                    'border-slate-700 bg-slate-800/50 text-slate-400'
                }`}>
                    <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : isConnecting ? 'bg-yellow-500' : 'bg-slate-500'}`}></div>
                    {connectionState}
                </div>
            </div>
        </header>

        {/* Main Visual Area */}
        <main className="flex-1 flex flex-col items-center justify-center w-full max-w-4xl z-10 relative">
            
            <div className="mb-8 relative group">
                {/* Visualizer Container */}
                <div className={`absolute inset-0 bg-cyan-500/20 blur-[60px] rounded-full transition-opacity duration-1000 ${isConnected ? 'opacity-100' : 'opacity-0'}`}></div>
                
                {/* Visualizer / PTT Button */}
                {inputMode === InputMode.PUSH_TO_TALK && isConnected ? (
                   <button
                     className={`relative w-64 h-64 rounded-full border-4 flex items-center justify-center transition-all duration-150 active:scale-95 ${
                        isPushingTalk 
                          ? 'border-cyan-400 bg-cyan-900/30 shadow-[0_0_50px_rgba(34,211,238,0.5)]' 
                          : 'border-slate-700 bg-slate-900/50 hover:border-cyan-500/50'
                     }`}
                     onMouseDown={startPTT}
                     onMouseUp={stopPTT}
                     onMouseLeave={stopPTT}
                     onTouchStart={startPTT}
                     onTouchEnd={stopPTT}
                   >
                      <div className={`transition-all duration-300 ${isPushingTalk ? 'scale-110' : 'scale-100'}`}>
                         {isPushingTalk ? <Mic size={64} className="text-cyan-400" /> : <MicOff size={64} className="text-slate-500" />}
                      </div>
                      <span className="absolute bottom-10 text-xs font-mono text-cyan-500/70 tracking-widest uppercase">
                         {isPushingTalk ? 'TRANSMITTING' : 'HOLD TO SPEAK'}
                      </span>
                   </button>
                ) : (
                  <Visualizer isActive={isConnected} audioLevel={audioLevel} />
                )}
            </div>

            <div className="text-center mb-8 h-12">
                {!isConnected && !isConnecting && (
                    <p className="text-slate-500 text-lg animate-pulse">System Offline. Initialize to begin.</p>
                )}
                {isConnecting && (
                    <p className="text-cyan-400 text-lg animate-pulse">Establishing secure connection...</p>
                )}
                {isConnected && (
                    <>
                        {inputMode === InputMode.PUSH_TO_TALK ? (
                            isPushingTalk ? (
                                <p className="text-cyan-300 text-lg font-medium">Listening...</p>
                            ) : (
                                <p className="text-slate-500 text-lg">Microphone Muted</p>
                            )
                        ) : (
                            audioLevel > 0.05 ? (
                                <p className="text-cyan-300 text-lg font-medium">Listening...</p>
                            ) : (
                                currentThought && (
                                    <p className="text-cyan-500/60 text-sm font-mono uppercase tracking-widest animate-pulse">Processing</p>
                                )
                            )
                        )}
                    </>
                )}
            </div>

            {/* Thinking Log Display */}
            <div className={`transition-all duration-700 w-full flex flex-col items-center ${isConnected ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
                <ThinkingLog thought={currentThought} />
            </div>

        </main>

        {/* Controls */}
        <footer className="w-full max-w-2xl z-10 mb-8 flex flex-col items-center gap-6">
            
            {/* Voice Selector */}
            <div className="bg-slate-900/50 rounded-xl border border-slate-800 p-2 flex flex-wrap justify-center gap-2 max-w-full">
                {VOICES.map(voice => (
                    <button
                        key={voice.id}
                        onClick={() => handleVoiceChange(voice.id)}
                        className={`px-4 py-2 rounded-full text-xs font-mono transition-all duration-200 ${
                            selectedVoice === voice.id 
                            ? 'bg-cyan-500 text-slate-900 font-bold shadow-lg shadow-cyan-500/20' 
                            : 'text-slate-400 hover:text-cyan-200 hover:bg-slate-800'
                        }`}
                        title={voice.desc}
                    >
                        {voice.name}
                    </button>
                ))}
            </div>

            <div className="flex justify-center gap-6">
                 <button 
                    onClick={toggleConnection}
                    className={`
                        relative group flex items-center justify-center w-16 h-16 rounded-full border-2 transition-all duration-300
                        ${isConnected 
                            ? 'border-red-500/50 bg-red-500/10 hover:bg-red-500/20 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.3)]' 
                            : 'border-cyan-500/50 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)]'
                        }
                    `}
                >
                    {isConnected ? <Power size={28} /> : <Power size={28} />}
                    
                    <span className="absolute -bottom-8 text-xs font-mono uppercase tracking-widest text-slate-500 group-hover:text-slate-300 transition-colors">
                        {isConnected ? 'Disconnect' : 'Initialize'}
                    </span>
                </button>
            </div>
            
            <div className="mt-4 text-center text-xs text-slate-600 font-mono">
                <p>VANTA SYSTEM V2.5 // GEMINI NATIVE AUDIO // REAL-TIME PROCESSING</p>
            </div>
        </footer>

    </div>
  );
};

export default App;