"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ArrowDown, Code2, Lightbulb, Menu, PanelLeftOpen, PenLine, SquarePen, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatHistoryStore } from "@/lib/useChatHistoryStore";
import { useModelStore } from "@/lib/useModelStore";
import { useImageGalleryStore } from "@/lib/useImageGalleryStore";
import { useChat } from "@/hooks/use-chat";
import { SidebarContent } from "@/components/chat/sidebar";
import { Message } from "@/components/chat/message";
import { Composer, type ComposerHandle } from "@/components/chat/composer";
import { ModelPicker } from "@/components/chat/model-picker";
import { SettingsDialog } from "@/components/chat/settings-dialog";
import { GalleryDialog } from "@/components/chat/gallery-dialog";

const SUGGESTIONS = [
  { icon: Lightbulb, label: "Explain a concept", prompt: "Explain how the internet works in simple terms." },
  { icon: Code2, label: "Write code", prompt: "Write a Python function that checks whether a string is a palindrome, with tests." },
  { icon: PenLine, label: "Help me write", prompt: "Help me write a polite email asking my manager for a day off next Friday." },
  { icon: GraduationCap, label: "Quiz me", prompt: "Quiz me with 5 multiple-choice questions about world geography, one at a time." },
];

const subscribeNoop = () => () => undefined;

function greeting(name: string) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name}` : `${part}`;
}

export default function Home() {
  // Chat data lives in localStorage, so render it only on the client.
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const { sessions, currentSessionId, setCurrentSession, newChat, settings } = useChatHistoryStore();
  const imageGeneration = useModelStore(s => s.imageGeneration);
  const modelsMissing = useModelStore(s => s.loaded && !s.configured);
  const imageCount = useImageGalleryStore(s => s.images.length);
  const { pending, isBusy, send, stop, regenerate, editMessage } = useChat();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [atBottom, setAtBottom] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ComposerHandle>(null);

  const session = sessions.find(s => s.id === currentSessionId);
  const messages = useMemo(() => session?.messages ?? [], [session]);
  const hasMessages = messages.length > 0 || pending !== null;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  // Follow the conversation while the user is at the bottom.
  useEffect(() => {
    if (atBottom) scrollToBottom("auto");
  }, [messages.length, pending?.content, pending?.status, atBottom, scrollToBottom]);

  // Jump to the end when switching chats (the scroll handler then updates atBottom).
  useEffect(() => {
    requestAnimationFrame(() => scrollToBottom("auto"));
  }, [currentSessionId, scrollToBottom]);

  // Keyboard shortcut: Ctrl/Cmd+Shift+O starts a new chat.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        if (!isBusy) { newChat(); composerRef.current?.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isBusy, newChat]);

  const handleNewChat = () => {
    if (isBusy) stop();
    newChat();
    setMobileOpen(false);
    composerRef.current?.focus();
  };

  const handleSelect = (id: string) => {
    if (isBusy) stop();
    setCurrentSession(id);
    setMobileOpen(false);
  };

  const sidebarProps = {
    onNewChat: handleNewChat,
    onSelect: handleSelect,
    onOpenSettings: () => { setSettingsOpen(true); setMobileOpen(false); },
    onOpenGallery: () => { setGalleryOpen(true); setMobileOpen(false); },
    imageCount,
  };

  if (!mounted) {
    return <div className="h-dvh bg-neutral-950" />;
  }

  const lastAssistantIndex = messages.map(m => m.role).lastIndexOf("assistant");

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-neutral-950 text-neutral-100">
      {/* Desktop sidebar */}
      <aside className={cn("hidden shrink-0 border-r border-white/5 bg-[#111111] transition-[width] duration-200 md:block", sidebarOpen ? "w-[272px]" : "w-0 overflow-hidden border-r-0")}>
        <div className="h-full w-[272px]">
          <SidebarContent {...sidebarProps} onClose={() => setSidebarOpen(false)} />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[90] md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[85%] max-w-[300px] bg-[#111111] shadow-2xl">
            <SidebarContent {...sidebarProps} onClose={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <main className="relative flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center gap-1 px-2 sm:px-3">
          <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white md:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          {!sidebarOpen && (
            <>
              <button type="button" onClick={() => setSidebarOpen(true)} className="hidden rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white md:block" aria-label="Open sidebar" title="Open sidebar">
                <PanelLeftOpen className="h-[18px] w-[18px]" />
              </button>
              <button type="button" onClick={handleNewChat} className="hidden rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white md:block" aria-label="New chat" title="New chat">
                <SquarePen className="h-[18px] w-[18px]" />
              </button>
            </>
          )}
          <ModelPicker />
          <button type="button" onClick={handleNewChat} className="ml-auto rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white md:hidden" aria-label="New chat">
            <SquarePen className="h-5 w-5" />
          </button>
        </header>

        {/* Messages */}
        <div
          ref={scrollRef}
          onScroll={e => {
            const el = e.currentTarget;
            setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
          }}
          className="flex-1 overflow-y-auto"
        >
          {hasMessages ? (
            <div className="mx-auto w-full max-w-3xl space-y-8 px-4 pb-10 pt-4 sm:px-6" aria-live="polite">
              {messages.map((message, index) => (
                <Message
                  key={message.id}
                  message={message}
                  isLast={!pending && index === lastAssistantIndex && index === messages.length - 1}
                  busy={isBusy}
                  onRegenerate={regenerate}
                  onEdit={editMessage}
                />
              ))}
              {pending && <Message message={pending} isLast isStreaming busy onRegenerate={regenerate} onEdit={editMessage} />}
            </div>
          ) : (
            <div className="mx-auto flex h-full w-full max-w-3xl flex-col items-center justify-center px-4 pb-24 text-center">
              <Image src="/logo.jpg" alt="Vanta" width={56} height={56} className="mb-5 rounded-full ring-1 ring-white/10" priority />
              <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{greeting(settings.nickname.trim())}</h1>
              <p className="mt-2 text-neutral-400">How can I help you today?</p>
              {modelsMissing && (
                <div role="alert" className="mt-6 max-w-xl rounded-2xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-left text-sm leading-relaxed text-amber-100">
                  <p className="font-medium">No AI model is connected yet</p>
                  <p className="mt-1 text-amber-100/80">
                    Add a free <code className="rounded bg-black/30 px-1">OPENROUTER_API_KEY</code> (openrouter.ai/keys) or{" "}
                    <code className="rounded bg-black/30 px-1">GOOGLE_AI_API_KEY</code> (aistudio.google.com/apikey) to{" "}
                    <code className="rounded bg-black/30 px-1">.env.local</code>, then restart the server.
                  </p>
                </div>
              )}
              <div className="mt-8 grid w-full max-w-xl grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map(s => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => composerRef.current?.setText(s.prompt)}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-left text-sm text-neutral-300 transition-colors hover:bg-white/[0.06]"
                  >
                    <s.icon className="h-4 w-4 shrink-0 text-violet-300" />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="relative shrink-0 px-3 pb-3 sm:px-6 sm:pb-5">
          {!atBottom && hasMessages && (
            <button
              type="button"
              onClick={() => scrollToBottom()}
              className="absolute -top-12 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-neutral-900 p-2 text-neutral-300 shadow-lg hover:bg-neutral-800"
              aria-label="Scroll to bottom"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}
          <div className="mx-auto w-full max-w-3xl">
            <Composer ref={composerRef} busy={isBusy} imageAvailable={imageGeneration} onSend={send} onStop={stop} />
            <p className="mt-2 text-center text-[11px] text-neutral-500">Vanta uses free AI models and can make mistakes. Check important info.</p>
          </div>
        </div>
      </main>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <GalleryDialog open={galleryOpen} onClose={() => setGalleryOpen(false)} />
    </div>
  );
}
