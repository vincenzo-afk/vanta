"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Copy, RotateCcw } from "lucide-react";
import { ModelSelector } from "@/components/ui/model-selector";
import { motion } from "framer-motion";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { PromptInputBox } from "@/components/ui/ai-prompt-box";
import { SparklesCore } from "@/components/ui/sparkles";
import { ChatBubble, ChatBubbleAvatar, ChatBubbleMessage, ChatBubbleActionWrapper } from "@/components/ui/chat-bubble";
import { TextGenerateEffect } from "@/components/ui/text-generate-effect";
import AnimatedShaderBackground from "@/components/ui/animated-shader-background";
import { GeneratedMediaCard } from "@/components/ui/media-preview";
import { CodeBlock } from "@/components/ui/code-block";
import { SettingsPanel } from "@/components/ui/settings-panel";
import { ThinkingPanel } from "@/components/ui/thinking-panel";
import { useThinkingStore } from "@/lib/useThinkingStore";
import { useChatHistoryStore, type ChatAttachment } from "@/lib/useChatHistoryStore";
import { extractExplicitMemory } from "@/lib/memory";
import { prepareAttachment } from "@/lib/attachment-utils";
import type { ChatContent, ChatContentPart } from "@/lib/ai-types";
import { useVectorStore } from "@/lib/useVectorStore";
import { useImageGalleryStore } from "@/lib/useImageGalleryStore";
import type { WebSearchResult } from "@/lib/search-types";
import { AppSidebar } from "@/components/ui/app-sidebar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ShareButton } from "@/components/ui/share-button";
import { ThoughtBubble } from "@/components/ui/thought-bubble";
import { FullPageChat } from "@/components/ui/fullpage-chat";


interface Message {
  role: 'user' | 'assistant';
  content: string;
  files?: File[];
  isLoading?: boolean;
  isImageGeneration?: boolean;
  isVideoGeneration?: boolean;
  isTableGeneration?: boolean;
  tableData?: Array<Record<string, unknown>>;
  generatedUrl?: string;
  isGenerating?: boolean;
  usedModel?: string;
  usedModelName?: string;
  provider?: string;
  providerName?: string;
  attachments?: ChatAttachment[];
  // Chain of Thought / Thinking fields
  thinking?: string;
  thinkingLine?: string;
  answer?: string;
  hasThinking?: boolean;
  thinkingTime?: number;
  searchContext?: string; // Stores search results context
  hasSearch?: boolean; // Whether search was used
  searchResults?: WebSearchResult[];
}

/**
 * Helper function to generate a weekday-specific greeting.
 * It converts the current day to uppercase and appends the user's name if available.
 * @param userName - The optional name of the user to include in the greeting.
 */
const getWeekdayGreeting = (userName?: string | null) => {
  const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const dayIndex = new Date().getDay();
  const dayGreeting = `HAPPY ${days[dayIndex]}`;

  if (userName) {
    return `${dayGreeting}, ${userName.toUpperCase()}! 👋`;
  }
  return dayGreeting;
};

/**
 * Helper function to generate a time-based greeting (Morning, Afternoon, Evening).
 * @param userName - The optional name of the user to include in the greeting.
 */
const getTimeBasedGreeting = (userName?: string | null) => {
  const hour = new Date().getHours();
  let greeting = '';

  if (hour < 12) {
    greeting = 'Good Morning';
  } else if (hour < 17) {
    greeting = 'Good Afternoon';
  } else {
    greeting = 'Good Evening';
  }

  if (userName) {
    return `${greeting}, ${userName}! 👋`;
  }
  return `${greeting}!`;
};

export default function Home() {
  // User state - simulate for now (will integrate with Supabase auth)
  const [, setUserName] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("HAPPY DAY");
  const [subGreeting, setSubGreeting] = useState("Good Day!");

  useEffect(() => {
    // Check localStorage for user name (temporary until Supabase is set up)
    const storedName = typeof window !== 'undefined' ? localStorage.getItem('vanta_user_name') : null;
    if (storedName) {
      setUserName(storedName);
    }

    setGreeting(getWeekdayGreeting(storedName));
    setSubGreeting(getTimeBasedGreeting(storedName));
  }, []);

  const [messages, setMessages] = useState<Message[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const useFullPageChat = true;

  // Use zustand store for models and think mode
  const {
    selectedModel,
    thinkMode,
    setIsThinking,
    setCurrentThinking,
    markModelRateLimited
  } = useThinkingStore();

  // Chat history store
  const {
    sessions,
    currentSessionId,
    createNewSession,
    setCurrentSession,
    addMessageToSession,
    settings: userSettings,
    memories,
    addMemory,
  } = useChatHistoryStore();
  const { replaceSource, search: searchVectors } = useVectorStore();

  // Image gallery store
  const { addImage } = useImageGalleryStore();

  // Keep memory and profile notes indexed for semantic retrieval.
  useEffect(() => {
    const memoryIds = new Set(memories.map(memory => memory.id));
    const indexedMemoryIds = new Set(
      useVectorStore.getState().items
        .filter(item => item.sourceType === 'memory')
        .map(item => item.sourceId),
    );
    indexedMemoryIds.forEach(id => {
      if (id !== 'profile' && !memoryIds.has(id)) useVectorStore.getState().removeSource('memory', id);
    });
    memories.forEach(memory => replaceSource('memory', memory.id, 'Saved memory', memory.content));
    replaceSource('memory', 'profile', 'User profile', userSettings.moreAboutYou);
  }, [memories, replaceSource, userSettings.moreAboutYou]);

  // Initialize session on mount
  useEffect(() => {
    if (!currentSessionId && sessions.length === 0) {
      createNewSession();
    }
  }, [currentSessionId, sessions.length, createNewSession]);

  // Load messages when switching sessions (only when session ID changes)
  useEffect(() => {
    if (currentSessionId) {
      const session = sessions.find(s => s.id === currentSessionId);
      if (session && session.messages.length > 0) {
        // Only load if the local messages don't match the session
        // This prevents resetting messages during active conversation
        const localCount = messages.length;
        const sessionCount = session.messages.length;

        // If session has more messages than local, OR this is a session switch (local is empty or different)
        if (localCount === 0 || sessionCount > localCount) {
          const loadedMessages: Message[] = session.messages.map(m => ({
            role: m.role,
            content: m.content,
            usedModel: m.usedModel,
            usedModelName: m.usedModelName,
            provider: m.provider,
            attachments: m.attachments,
          }));
          setMessages(loadedMessages);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSessionId]); // Only depend on currentSessionId, not sessions

  const handleNewChat = useCallback(() => {
    createNewSession();
    setMessages([]);
  }, [createNewSession]);

  const handleSelectSession = useCallback((sessionId: string) => {
    setCurrentSession(sessionId);
  }, [setCurrentSession]);

  const handleSendMessage = async (message: string, files?: File[]) => {
    console.log('Message:', message);
    console.log('Files:', files);
    console.log('Model:', selectedModel);
    console.log('Think Mode:', thinkMode);

    // Parse modes from message prefix
    const hasSearch = message.startsWith('[Search]') || message.startsWith('[Search+Think]') || message.startsWith('[Think+Search]');
    const hasThink = message.startsWith('[Think]') || message.startsWith('[Search+Think]') || message.startsWith('[Think+Search]');

    // Clean the message by removing mode prefix
    const cleanMessage = message
      .replace(/^\[Search\+Think\]\s*/i, '')
      .replace(/^\[Think\+Search\]\s*/i, '')
      .replace(/^\[Search\]\s*/i, '')
      .replace(/^\[Think\]\s*/i, '');

    let attachmentParts: ChatContentPart[] = [];
    let attachmentError: string | null = null;
    if (files?.length) {
      try {
        attachmentParts = await Promise.all(files.slice(0, 4).map(prepareAttachment));
      } catch (error) {
        attachmentError = error instanceof Error ? error.message : 'I could not read the uploaded file.';
      }
    }

    const explicitMemory = userSettings.memoryEnabled ? extractExplicitMemory(cleanMessage) : null;
    if (explicitMemory) addMemory(explicitMemory);

    const attachmentMetadata: ChatAttachment[] | undefined = files?.length
      ? files.map(file => ({ name: file.name, type: file.type, size: file.size }))
      : undefined;

    // Index extracted document text for semantic retrieval during this request.
    files?.forEach((file, index) => {
      const part = attachmentParts[index];
      if (part?.type === 'text' && part.text.trim()) {
        const sourceId = `upload:${file.name}:${file.size}:${file.lastModified}`;
        replaceSource('document', sourceId, file.name, part.text, file.type);
      }
    });

    const memoryContext = userSettings.memoryEnabled && cleanMessage.trim()
      ? searchVectors(cleanMessage, 6)
        .map(match => `[${match.sourceType}] ${match.title}: ${match.content}`)
        .join('\n\n')
        .slice(0, 8000)
      : '';

    // Add user message
    setMessages(prev => [...prev, { role: 'user', content: message, files, attachments: attachmentMetadata }]);

    // Save only metadata and text to local history; raw file data remains ephemeral.
    if (currentSessionId && userSettings.historyEnabled) {
      addMessageToSession(currentSessionId, {
        role: 'user',
        content: message,
        timestamp: Date.now(),
        attachments: attachmentMetadata,
      });
    }

    // Add loading message
    setMessages(prev => [...prev, {
      role: 'assistant',
      content: '',
      isLoading: true
    }]);

    try {
      if (attachmentError) {
        const errorText = `I couldn't analyze the uploaded file. ${attachmentError}`;
        setMessages(prev => prev.map((item, index) => index === prev.length - 1 ? { ...item, isLoading: false, content: errorText } : item));
        if (currentSessionId && userSettings.historyEnabled) {
          addMessageToSession(currentSessionId, { role: 'assistant', content: errorText, timestamp: Date.now() });
        }
        return;
      }

      let searchContext = '';
      let webResults: WebSearchResult[] = [];

      // If Search Mode is enabled, get search results first
      if (hasSearch) {
        try {
          setMessages(prev => {
            const newMessages = [...prev];
            const lastMessage = newMessages[newMessages.length - 1];
            if (lastMessage.isLoading) {
              lastMessage.content = '🔍 Searching the web...';
            }
            return [...newMessages];
          });

          const searchResponse = await fetch('/api/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: cleanMessage }),
          });

          const searchResult = await searchResponse.json();

          if (searchResult.success && searchResult.summary) {
            webResults = Array.isArray(searchResult.results) ? searchResult.results : [];
            searchContext = `\n\n---\n**Web Search Results for: "${cleanMessage}"**\n\n${searchResult.summary}\n---\n\nUse the sources above as evidence. Mention relevant source links when appropriate and clearly distinguish retrieved facts from your own explanation.`;
          } else if (searchResult.error) {
            searchContext = `\n\nWeb search was unavailable: ${searchResult.error}. Do not claim that you searched the web.`;
          }
        } catch (error) {
          console.error('Search error:', error);
        }
      }

      // If Think Mode is enabled, use Chain-of-Thought
      if (hasThink && cleanMessage.trim() && !files?.length) {
        setIsThinking(true);
        try {
          setMessages(prev => {
            const newMessages = [...prev];
            const lastMessage = newMessages[newMessages.length - 1];
            if (lastMessage.isLoading) {
              lastMessage.content = '🧠 Thinking step-by-step...';
            }
            return [...newMessages];
          });

          // Use Chain-of-Thought API
          const cotResponse = await fetch('/api/cot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: cleanMessage,
              context: [searchContext, memoryContext].filter(Boolean).join('\n\n')
            }),
          });

          const cotResult = await cotResponse.json();

          if (cotResult.success) {
            // Update message with Thinking results
            setMessages(prev => {
              const newMessages = [...prev];
              const lastMessage = newMessages[newMessages.length - 1];
              if (lastMessage.isLoading) {
                lastMessage.isLoading = false;
                lastMessage.content = cotResult.rawContent || cotResult.answer;
                lastMessage.thinkingLine = cotResult.thinkingLine;
                lastMessage.answer = cotResult.answer;
                lastMessage.hasThinking = cotResult.hasThinking;
                lastMessage.thinkingTime = cotResult.thinkingTime;
                lastMessage.usedModel = "thinking";
                lastMessage.usedModelName = "Deep Thinking";
                lastMessage.providerName = cotResult.provider;
                lastMessage.hasSearch = hasSearch;
                lastMessage.searchResults = webResults;
              }
              return [...newMessages];
            });

            // Also update traditional thinking panel
            if (cotResult.thinking) {
              setCurrentThinking({
                core_thought: cotResult.answer?.substring(0, 100) || "Analysis complete",
                assumptions: [],
                intentions: ["Answer user query with step-by-step reasoning"],
                knowledge_gaps: [],
                emotional_state: "Analytical",
                confidence: 0.9,
                query: cleanMessage,
              });
            }

            setIsThinking(false);
            return; // Exit early since we handled the response
          }
        } catch (error) {
          console.error('Chain of Thought error:', error);
        } finally {
          setIsThinking(false);
        }
      }

      // Update loading message
      setMessages(prev => {
        const newMessages = [...prev];
        const lastMessage = newMessages[newMessages.length - 1];
        if (lastMessage.isLoading) {
          lastMessage.content = '💭 Generating response...';
        }
        return [...newMessages];
      });

      // First, call the text API to determine intent and get response.
      const chatHistory = messages.filter(m => !m.isLoading).map(m => ({
        role: m.role,
        content: m.content,
      }));

      // Rich content is kept on the request only; it is never persisted in local history.
      const textWithContext = searchContext
        ? `${cleanMessage}${searchContext}`
        : cleanMessage;
      const messageContent: ChatContent = attachmentParts.length
        ? [{ type: 'text', text: textWithContext || 'Please analyze the uploaded file.' }, ...attachmentParts]
        : textWithContext;
      const textResponse = await fetch('/api/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...chatHistory, { role: 'user', content: messageContent }],
          model: selectedModel,
          customInstructions: userSettings.customInstructions,
          nickname: userSettings.nickname,
          memory: memoryContext,
        }),
      });

      const textResult = await textResponse.json();

      // Check for rate limiting and mark model
      if (!textResult.success && textResult.error?.includes('rate limit')) {
        markModelRateLimited(selectedModel, textResult.error, 60000);
      }

      // Check if this requires image/video generation
      if (textResult.success && (textResult.intent === 'image' || textResult.requiresGeneration && textResult.intent === 'image')) {
        // Update to show generating image
        setMessages(prev => {
          const newMessages = [...prev];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage.isLoading) {
            lastMessage.isLoading = false;
            lastMessage.content = "🎨 Generating your image with Vanta Imagent...";
            lastMessage.isImageGeneration = true;
            lastMessage.isGenerating = true;
            lastMessage.usedModel = "vanta-imagent";
            lastMessage.usedModelName = "Vanta Imagent";
          }
          return [...newMessages];
        });

        // Extract the actual prompt
        const cleanPrompt = message
          .replace(/generate|create|draw|make|an?|image|picture|of|please|can you|could you/gi, '')
          .trim() || message;

        // Generate image using Vanta Imagent
        const imageResponse = await fetch('/api/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: cleanPrompt, model: 'vanta-imagent' }),
        });

        const imageResult = await imageResponse.json();

        setMessages(prev => {
          const newMessages = [...prev];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage.isImageGeneration) {
            if (imageResult.success) {
              lastMessage.content = `Here's your generated image based on: "${cleanPrompt}"`;
              lastMessage.generatedUrl = imageResult.url;
              lastMessage.usedModelName = "Vanta Imagent";

              // Save to image gallery
              addImage({
                url: imageResult.url,
                prompt: cleanPrompt,
                model: "vanta-imagent",
                modelName: "Vanta Imagent",
                provider: imageResult.provider || "huggingface",
                timestamp: Date.now(),
                width: imageResult.width,
                height: imageResult.height,
              });
            } else {
              lastMessage.content = `❌ Image generation failed: ${imageResult.error}`;
              lastMessage.isImageGeneration = false;
            }
            lastMessage.isGenerating = false;
          }
          return [...newMessages];
        });

      } else if (textResult.success && (textResult.intent === 'video' || textResult.requiresGeneration && textResult.intent === 'video')) {
        // Update to show generating video
        setMessages(prev => {
          const newMessages = [...prev];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage.isLoading) {
            lastMessage.isLoading = false;
            lastMessage.content = "🎬 Generating your video... This may take 1-2 minutes.";
            lastMessage.isVideoGeneration = true;
            lastMessage.isGenerating = true;
            lastMessage.usedModel = "fal-ai/minimax-video";
            lastMessage.usedModelName = "MiniMax Video";
          }
          return [...newMessages];
        });

        // Extract the actual prompt
        const cleanPrompt = message
          .replace(/generate|create|make|an?|video|animate|animation|of|please|can you|could you/gi, '')
          .trim() || message;

        // Generate video
        const videoResponse = await fetch('/api/video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: cleanPrompt }),
        });

        const videoResult = await videoResponse.json();

        setMessages(prev => {
          const newMessages = [...prev];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage.isVideoGeneration) {
            if (videoResult.success) {
              lastMessage.content = `Here's your generated video based on: "${cleanPrompt}"`;
              lastMessage.generatedUrl = videoResult.url;
              lastMessage.usedModelName = videoResult.modelName || "MiniMax Video";
            } else {
              lastMessage.content = `❌ Video generation failed: ${videoResult.error}`;
              lastMessage.isVideoGeneration = false;
            }
            lastMessage.isGenerating = false;
          }
          return [...newMessages];
        });

      } else if (textResult.success) {
        // Regular text response
        setMessages(prev => {
          const newMessages = [...prev];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage.isLoading) {
            lastMessage.isLoading = false;
            lastMessage.content = textResult.content;
            lastMessage.usedModel = textResult.model;
            lastMessage.usedModelName = textResult.modelName;
            lastMessage.provider = textResult.provider;
            lastMessage.providerName = textResult.providerName;
            lastMessage.hasSearch = hasSearch; // Track if search was used
            lastMessage.searchContext = searchContext || undefined;
            lastMessage.searchResults = webResults;
          }
          return [...newMessages];
        });

        // Save assistant response to chat history
        if (currentSessionId) {
          addMessageToSession(currentSessionId, {
            role: 'assistant',
            content: textResult.content,
            timestamp: Date.now(),
            usedModel: textResult.model,
            usedModelName: textResult.modelName,
            provider: textResult.provider,
          });
        }
      } else {
        // Error response
        setMessages(prev => {
          const newMessages = [...prev];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage.isLoading) {
            lastMessage.isLoading = false;
            lastMessage.content = textResult.content || `Sorry, I encountered an error: ${textResult.error || 'Unknown error'}. Please try again.`;
          }
          return [...newMessages];
        });
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => {
        const newMessages = [...prev];
        const lastMessage = newMessages[newMessages.length - 1];
        if (lastMessage.isLoading || lastMessage.isGenerating) {
          lastMessage.isLoading = false;
          lastMessage.isGenerating = false;
          lastMessage.content = `❌ An error occurred. Please try again.`;
        }
        return [...newMessages];
      });
    }
  };

  const handleCopyMessage = (content: string) => {
    navigator.clipboard.writeText(content);
    console.log('Copied:', content);
  };

  const handleRegenerateResponse = async (index: number) => {
    console.log('Regenerating response at index:', index);

    // Find the user message that triggered this response
    // The user message should be right before this assistant message
    const userMessageIndex = index - 1;
    if (userMessageIndex < 0 || messages[userMessageIndex]?.role !== 'user') {
      console.error('Could not find user message to regenerate response');
      return;
    }

    const userMessage = messages[userMessageIndex].content;

    // Set loading state
    setMessages(prev => {
      const newMessages = [...prev];
      newMessages[index] = {
        ...newMessages[index],
        isLoading: true,
        content: '🔄 Regenerating response...'
      };
      return newMessages;
    });

    try {
      // Build chat history up to the user message
      const chatHistory = messages
        .slice(0, userMessageIndex)
        .filter(m => !m.isLoading)
        .map(m => ({
          role: m.role,
          content: m.content,
        }));

      // Call the AI API
      const textResponse = await fetch('/api/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...chatHistory, { role: 'user', content: userMessage }],
          model: selectedModel,
          temperature: 0.9, // Slightly higher temperature for variety
        }),
      });

      const textResult = await textResponse.json();

      // Update the message with the new response
      setMessages(prev => {
        const newMessages = [...prev];
        newMessages[index] = {
          ...newMessages[index],
          isLoading: false,
          content: textResult.success
            ? textResult.content
            : `❌ Failed to regenerate: ${textResult.error || 'Unknown error'}`,
          usedModel: textResult.model,
          usedModelName: textResult.modelName,
          provider: textResult.provider,
          providerName: textResult.providerName,
        };
        return newMessages;
      });

    } catch (error) {
      console.error('Regeneration error:', error);
      setMessages(prev => {
        const newMessages = [...prev];
        newMessages[index] = {
          ...newMessages[index],
          isLoading: false,
          content: '❌ Failed to regenerate response. Please try again.'
        };
        return newMessages;
      });
    }
  };

  return (
    <div className="relative flex h-screen w-full overflow-hidden">
      {/* Animated Shader Background - Lowest Layer */}
      <AnimatedShaderBackground />

      {/* Main Content with Semi-transparent overlay */}
      <div className="relative z-10 flex h-screen w-full overflow-hidden bg-neutral-950/40 backdrop-blur-[2px]">
        <AppSidebar
          onNewChat={handleNewChat}
          onSelectSession={handleSelectSession}
          onOpenSettings={() => setShowSettings(true)}
          currentSessionId={currentSessionId}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full overflow-hidden relative">
          {/* Top Header with Model Selector and Share Button */}
          <div className="absolute top-4 right-4 z-20 flex items-center gap-3">
            <ModelSelector />
            <ShareButton shareText="Check out Vanta - Your AI Assistant!" />
          </div>

          {/* Chat Messages Area */}
          <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8 relative scroll-smooth">
            <div className="max-w-3xl lg:max-w-4xl xl:max-w-5xl mx-auto space-y-4 sm:space-y-6 relative z-10">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full min-h-[60vh] text-center relative">


                  {/* Sparkles Behind Particles - Layer 0 */}
                  <div className="absolute inset-0 w-full h-full pointer-events-none z-[1]">
                    <SparklesCore
                      id="tsparticlesvanta"
                      background="transparent"
                      minSize={0.6}
                      maxSize={1.4}
                      particleDensity={30}
                      className="w-full h-full"
                      particleColor="#8B5CF6"
                    />
                  </div>
                  {/* Main Content Area - Centered Greeting */}
                  <div className="flex-1 flex flex-col items-center justify-center p-4 text-center z-10 mt-[-10vh]">
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                      className="relative flex flex-col items-center"
                    >
                      <div className="relative w-24 h-24 mb-6 rounded-full overflow-hidden border-4 border-white/10 shadow-2xl">
                        <Image
                          src="/logo.jpg"
                          alt="Vanta Logo"
                          fill
                          className="object-cover"
                        />
                      </div>
                      <h2 className="text-4xl md:text-5xl font-bold text-white mb-2 tracking-tight">
                        Vanta
                      </h2>
                      <h1 className="text-6xl md:text-8xl font-black tracking-tighter mb-4 select-none">
                        <span className="bg-clip-text text-transparent bg-gradient-to-b from-white to-white/40 filter drop-shadow-2xl">
                          {greeting}
                        </span>
                      </h1>
                      <p className="text-2xl text-purple-300 mb-4 font-medium">
                        {subGreeting}
                      </p>
                      <p className="text-xl text-gray-400 max-w-lg mx-auto leading-relaxed">
                        Your intelligent companion for <span className="text-purple-400 font-semibold">coding</span>, <span className="text-blue-400 font-semibold">creativity</span>, and <span className="text-green-400 font-semibold">analysis</span>.
                      </p>
                    </motion.div>
                  </div>


                </div>
              ) : useFullPageChat ? (
                <FullPageChat
                  messages={messages}
                  onCopy={handleCopyMessage}
                  onRegenerate={handleRegenerateResponse}
                  className="w-full"
                />
              ) : (
                <div className="space-y-6 py-4">
                  {messages.map((msg, idx) => (
                    <ChatBubble
                      key={idx}
                      variant={msg.role === 'user' ? 'sent' : 'received'}
                    >
                      <ChatBubbleAvatar
                        src={msg.role === 'user'
                          ? "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=64&h=64&q=80&crop=faces&fit=crop"
                          : "/logo.jpg"
                        }
                        fallback={msg.role === 'user' ? "U" : "AI"}
                        className={cn(
                          "h-8 w-8",
                          msg.role === 'assistant' && "ring-2 ring-purple-500/30"
                        )}
                      />
                      <div className="flex flex-col gap-1 sm:gap-2 flex-1 min-w-0">
                        <div className={cn("flex items-center gap-2 sm:gap-3", msg.role === 'user' && "justify-end")}>
                          <span className="text-sm sm:text-base font-semibold text-white">
                            {msg.role === 'user' ? 'You' : 'Vanta'}
                          </span>
                          {msg.role === 'assistant' && !msg.isLoading && (
                            <span className={cn(
                              "text-xs px-2 py-0.5 rounded-full font-medium",
                              msg.isImageGeneration ? "text-blue-200 bg-blue-500/20" :
                                msg.isVideoGeneration ? "text-pink-200 bg-pink-500/20" :
                                  "text-purple-200 bg-purple-500/20"
                            )}>
                              {msg.usedModelName || msg.usedModel || "Vanta Best"}
                            </span>
                          )}
                        </div>

                        <ChatBubbleMessage
                          variant={msg.role === 'user' ? 'sent' : 'received'}
                          isLoading={msg.isLoading}
                          className={cn(
                            "max-w-none text-base sm:text-lg leading-relaxed",
                            msg.role === 'user'
                              ? "bg-gradient-to-br from-purple-600 to-purple-700 text-white backdrop-blur-sm font-medium shadow-lg shadow-purple-500/20"
                              : "text-gray-100" // AI messages are transparent
                          )}
                        >
                          {!msg.isLoading && (
                            msg.role === 'assistant' ? (
                              // Check for Thinking bubble first (Single bubble style)
                              msg.hasThinking && msg.thinkingLine && msg.answer ? (
                                <ThoughtBubble
                                  thinkingLine={msg.thinkingLine}
                                  answer={msg.answer}
                                />
                              ) : msg.isImageGeneration ? (
                                <div className="w-full max-w-md">
                                  <p className="mb-3">{msg.content}</p>
                                  <GeneratedMediaCard
                                    src={msg.generatedUrl || ""}
                                    type="image"
                                    prompt={msg.content}
                                    isGenerating={msg.isGenerating}
                                  />
                                </div>
                              ) : msg.isVideoGeneration ? (
                                <div className="w-full max-w-md">
                                  <p className="mb-3">{msg.content}</p>
                                  <GeneratedMediaCard
                                    src={msg.generatedUrl || ""}
                                    type="video"
                                    prompt={msg.content}
                                    isGenerating={msg.isGenerating}
                                  />
                                </div>
                              ) : msg.isTableGeneration && msg.tableData ? (
                                <div className="w-full max-w-lg overflow-hidden rounded-lg border border-white/10 bg-black/20">
                                  <p className="mb-2">{msg.content}</p>
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="border-white/10 hover:bg-white/5">
                                        {Object.keys(msg.tableData[0]).map(key => (
                                          <TableHead key={key} className="text-gray-300 capitalize">{key}</TableHead>
                                        ))}
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {msg.tableData.map((row, i) => (
                                        <TableRow key={i} className="border-white/10 hover:bg-white/5">
                                          {Object.values(row).map((val, j) => (
                                            <TableCell key={j} className="text-gray-200">{typeof val === "object" && val !== null ? JSON.stringify(val) : String(val)}</TableCell>
                                          ))}
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              ) : msg.content.includes('```') ? (
                                <div className="w-full">
                                  {msg.content.split(/(```[\s\S]*?```)/g).map((part, i) => {
                                    if (part.startsWith('```')) {
                                      const match = part.match(/```(\w+)?\n([\s\S]*?)```/);
                                      if (match) {
                                        return (
                                          <CodeBlock
                                            key={i}
                                            language={match[1] || 'text'}
                                            filename=""
                                            code={match[2].trim()}
                                          />
                                        );
                                      }
                                    }
                                    return part.trim() ? <p key={i} className="whitespace-pre-wrap mb-2 sm:mb-3 text-base sm:text-lg">{part}</p> : null;
                                  })}
                                </div>
                              ) : (
                                <TextGenerateEffect
                                  words={msg.content}
                                  className="text-base sm:text-lg leading-relaxed"
                                  duration={0.4}
                                  filter={false}
                                />
                              )
                            ) : (
                              // Clean user message by removing mode prefixes
                              <div className="text-base sm:text-lg leading-relaxed">
                                {msg.content
                                  .replace(/^\[Search\+Think\]\s*/i, '')
                                  .replace(/^\[Think\+Search\]\s*/i, '')
                                  .replace(/^\[Search\]\s*/i, '')
                                  .replace(/^\[Think\]\s*/i, '')}
                              </div>
                            )
                          )}
                          {((msg.files && msg.files.length > 0) || (msg.attachments && msg.attachments.length > 0)) && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {(msg.files?.map(file => file.name) || msg.attachments?.map(file => file.name) || []).map((name, i) => (
                                <div key={`${name}-${i}`} className="flex items-center gap-2 bg-black/20 rounded p-2 text-xs">
                                  <span>📎</span>
                                  <span>{name}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </ChatBubbleMessage>

                        {msg.role === 'assistant' && !msg.isLoading && (
                          <ChatBubbleActionWrapper>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleCopyMessage(msg.content)}
                                className="p-1.5 hover:bg-white/10 rounded-md transition-colors text-gray-400 hover:text-white"
                                title="Copy"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleRegenerateResponse(idx)}
                                className="p-1.5 hover:bg-white/10 rounded-md transition-colors text-gray-400 hover:text-white"
                                title="Regenerate"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                            </div>
                          </ChatBubbleActionWrapper>
                        )}
                      </div>
                    </ChatBubble>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Prompt Input Box - Fixed at Bottom */}
          <div className="sticky bottom-0 left-0 right-0 z-50 border-t border-gray-200/10 dark:border-neutral-700/30 bg-neutral-900/80 backdrop-blur-xl p-4 md:p-6 shadow-2xl">
            <div className="max-w-4xl mx-auto">
              <PromptInputBox
                onSend={handleSendMessage}
                placeholder="Message Vanta..."
              />
            </div>
          </div>
        </div>
      </div>

      {/* Settings Panel */}
      <SettingsPanel isOpen={showSettings} onClose={() => setShowSettings(false)} />

      {/* Thinking Panel - Slides in from right when Think Mode is active */}
      <ThinkingPanel />
    </div>
  );
}
