"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Search, MessageSquare, Mic, Sparkles, FolderKanban, History,
    Settings, ChevronDown, ChevronUp, Plus, ChevronLeft, ChevronRight,
    X, Menu, Trash2, ImageIcon
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatHistoryStore, groupSessionsByDate, ChatSession } from "@/lib/useChatHistoryStore";
import { useImageGalleryStore, GeneratedImage } from "@/lib/useImageGalleryStore";
import Link from "next/link";
import Image from "next/image";

interface AppSidebarProps {
    onNewChat: () => void;
    onSelectSession: (sessionId: string) => void;
    onOpenSettings: () => void;
    currentSessionId: string | null;
}

export function AppSidebar({ onNewChat, onSelectSession, onOpenSettings, currentSessionId }: AppSidebarProps) {
    const [isOpen, setIsOpen] = useState(true);
    const [isPinned, setIsPinned] = useState(true);
    const [isHistoryExpanded, setIsHistoryExpanded] = useState(true);
    const [isImagineExpanded, setIsImagineExpanded] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    const { sessions, deleteSession } = useChatHistoryStore();
    const { images, removeImage } = useImageGalleryStore();

    const groupedSessions = groupSessionsByDate(sessions);

    // Filter sessions by search
    const filteredGroups = searchQuery
        ? groupedSessions.map(group => ({
            ...group,
            sessions: group.sessions.filter(s =>
                s.title.toLowerCase().includes(searchQuery.toLowerCase())
            )
        })).filter(g => g.sessions.length > 0)
        : groupedSessions;

    const isExpanded = isOpen || isPinned;

    const navItems = [
        { id: "chat", label: "Chat", icon: MessageSquare, href: "#", onClick: onNewChat, active: true },
        { id: "voice", label: "Voice", icon: Mic, href: "/voice" },
        { id: "imagine", label: "Imagine", icon: Sparkles, href: "#", onClick: () => setIsImagineExpanded(!isImagineExpanded), badge: images.length > 0 },
        { id: "projects", label: "Projects", icon: FolderKanban, href: "#" },
    ];

    return (
        <>
            {/* Desktop Sidebar */}
            <motion.div
                className="hidden md:flex md:flex-col h-full bg-[#171717] border-r border-white/5 flex-shrink-0 relative z-40"
                initial={false}
                animate={{ width: isExpanded ? 280 : 72 }}
                transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
                onMouseEnter={() => !isPinned && setIsOpen(true)}
                onMouseLeave={() => !isPinned && setIsOpen(false)}
            >
                {/* Pin Button */}
                <motion.button
                    onClick={() => {
                        setIsPinned(!isPinned);
                        if (!isPinned) setIsOpen(true);
                    }}
                    className={cn(
                        "absolute -right-3 top-6 z-50 h-6 w-6 rounded-full",
                        "bg-neutral-800 border border-white/10 shadow-lg",
                        "flex items-center justify-center",
                        "text-neutral-400 hover:text-white hover:bg-neutral-700",
                        "transition-colors duration-200"
                    )}
                    initial={false}
                    animate={{ opacity: 1 }}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.95 }}
                >
                    {isPinned ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </motion.button>

                <div className="flex flex-col h-full p-3 overflow-hidden">
                    {/* Logo */}
                    <div className="flex items-center gap-3 px-2 py-3 mb-2">
                        <Image
                            src="/logo.jpg"
                            alt="Vanta"
                            width={32}
                            height={32}
                            className="rounded-full flex-shrink-0"
                        />
                        <AnimatePresence>
                            {isExpanded && (
                                <motion.span
                                    initial={{ opacity: 0, width: 0 }}
                                    animate={{ opacity: 1, width: "auto" }}
                                    exit={{ opacity: 0, width: 0 }}
                                    className="text-white font-semibold text-lg whitespace-nowrap overflow-hidden"
                                >
                                    Vanta
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Search Bar */}
                    <AnimatePresence>
                        {isExpanded && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mb-4"
                            >
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search"
                                        className="w-full pl-9 pr-12 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/20"
                                    />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/20 font-mono">Ctrl+K</span>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Navigation Items */}
                    <div className="space-y-1 mb-4">
                        {navItems.map((item) => (
                            <NavItem
                                key={item.id}
                                icon={item.icon}
                                label={item.label}
                                href={item.href}
                                onClick={item.onClick}
                                isExpanded={isExpanded}
                                isActive={item.active}
                                hasBadge={item.badge}
                            />
                        ))}
                    </div>

                    {/* Imagine Gallery Section */}
                    <AnimatePresence>
                        {isImagineExpanded && isExpanded && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mb-4 px-2"
                            >
                                <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                                    <div className="flex items-center gap-2 mb-3">
                                        <ImageIcon className="w-4 h-4 text-purple-400" />
                                        <span className="text-sm font-medium text-white">Generated Images</span>
                                        <span className="text-xs text-white/40 ml-auto">{images.length}</span>
                                    </div>

                                    {images.length === 0 ? (
                                        <p className="text-xs text-white/30 text-center py-4">
                                            No images generated yet.<br />
                                            Ask Vanta to create an image!
                                        </p>
                                    ) : (
                                        <div className="grid grid-cols-3 gap-2">
                                            {images.slice(0, 9).map((img) => (
                                                <div
                                                    key={img.id}
                                                    className="relative aspect-square rounded-lg overflow-hidden group cursor-pointer"
                                                >
                                                    <Image
                                                        src={img.url}
                                                        alt={img.prompt}
                                                        fill
                                                        className="object-cover"
                                                        unoptimized={img.url.startsWith('data:')}
                                                    />
                                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeImage(img.id);
                                                            }}
                                                            className="p-1.5 rounded-full bg-red-500/80 hover:bg-red-500"
                                                        >
                                                            <Trash2 className="w-3 h-3 text-white" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {images.length > 9 && (
                                        <p className="text-xs text-purple-400 text-center mt-2">
                                            +{images.length - 9} more images
                                        </p>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* History Section */}
                    <div className="flex-1 overflow-hidden flex flex-col">
                        <button
                            onClick={() => {
                                if (!isExpanded) {
                                    setIsPinned(true);
                                    setIsOpen(true);
                                }
                                setIsHistoryExpanded(!isHistoryExpanded);
                            }}
                            className="flex items-center gap-2 px-3 py-2 text-white/50 hover:text-white transition-colors"
                        >
                            <History className="w-4 h-4" />
                            <AnimatePresence>
                                {isExpanded && (
                                    <motion.div
                                        initial={{ opacity: 0, width: 0 }}
                                        animate={{ opacity: 1, width: "auto" }}
                                        exit={{ opacity: 0, width: 0 }}
                                        className="flex items-center gap-2 flex-1 whitespace-nowrap overflow-hidden"
                                    >
                                        <span className="text-sm font-medium">History</span>
                                        {isHistoryExpanded ? <ChevronUp className="w-3 h-3 ml-auto" /> : <ChevronDown className="w-3 h-3 ml-auto" />}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </button>

                        <AnimatePresence>
                            {isHistoryExpanded && isExpanded && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="flex-1 overflow-y-auto px-1 space-y-4"
                                >
                                    {filteredGroups.map((group) => (
                                        <div key={group.title}>
                                            <p className="px-2 text-[10px] font-medium text-white/30 uppercase tracking-wider mb-1">
                                                {group.title}
                                            </p>
                                            <div className="space-y-0.5">
                                                {group.sessions.slice(0, 10).map((session) => (
                                                    <SessionItem
                                                        key={session.id}
                                                        session={session}
                                                        isActive={session.id === currentSessionId}
                                                        onSelect={() => onSelectSession(session.id)}
                                                        onDelete={() => deleteSession(session.id)}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    ))}

                                    {sessions.length > 0 && (
                                        <button className="w-full text-left px-2 py-1 text-xs text-purple-400 hover:text-purple-300 transition-colors">
                                            See all
                                        </button>
                                    )}

                                    {sessions.length === 0 && (
                                        <p className="px-2 text-xs text-white/30">No chat history yet</p>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Bottom Actions */}
                    <div className="mt-auto pt-4 border-t border-white/5 space-y-1">
                        <NavItem
                            icon={Settings}
                            label="Settings"
                            onClick={onOpenSettings}
                            isExpanded={isExpanded}
                        />

                        {/* User Avatar */}
                        <div className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer">
                            <div className="w-8 h-8 rounded-full bg-teal-600 flex items-center justify-center flex-shrink-0">
                                <span className="text-white text-sm font-medium">A</span>
                            </div>
                            <AnimatePresence>
                                {isExpanded && (
                                    <motion.div
                                        initial={{ opacity: 0, width: 0 }}
                                        animate={{ opacity: 1, width: "auto" }}
                                        exit={{ opacity: 0, width: 0 }}
                                        className="flex items-center gap-2 whitespace-nowrap overflow-hidden"
                                    >
                                        <ChevronLeft className="w-3 h-3 text-white/30" />
                                        <ChevronLeft className="w-3 h-3 text-white/30 -ml-2" />
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Mobile Header */}
            <div className="h-14 px-4 flex flex-row md:hidden items-center justify-between bg-[#171717] border-b border-white/5 w-full z-50">
                <div className="flex items-center gap-3">
                    <Image
                        src="/logo.jpg"
                        alt="Vanta"
                        width={32}
                        height={32}
                        className="rounded-full"
                    />
                    <span className="text-white font-semibold">Vanta</span>
                </div>
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="p-2 rounded-lg hover:bg-white/5 transition-colors"
                >
                    <Menu className="h-5 w-5 text-neutral-200" />
                </button>
            </div>

            {/* Mobile Sidebar Overlay */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99] md:hidden"
                            onClick={() => setIsOpen(false)}
                        />
                        <motion.div
                            initial={{ x: "-100%" }}
                            animate={{ x: 0 }}
                            exit={{ x: "-100%" }}
                            transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
                            className="fixed left-0 top-0 h-full w-[280px] z-[100] md:hidden bg-[#171717] border-r border-white/5"
                        >
                            {/* Mobile sidebar content - same as desktop */}
                            <div className="flex items-center justify-between px-4 py-4 border-b border-white/5">
                                <div className="flex items-center gap-3">
                                    <Image
                                        src="/logo.jpg"
                                        alt="Vanta"
                                        width={32}
                                        height={32}
                                        className="rounded-full"
                                    />
                                    <span className="text-white font-semibold">Vanta</span>
                                </div>
                                <button
                                    onClick={() => setIsOpen(false)}
                                    className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                                >
                                    <X className="h-5 w-5 text-neutral-200" />
                                </button>
                            </div>
                            {/* Add mobile content here if needed */}
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    );
}

// Navigation Item Component
function NavItem({
    icon: Icon,
    label,
    href = "#",
    onClick,
    isExpanded,
    isActive,
    hasBadge
}: {
    icon: React.ElementType;
    label: string;
    href?: string;
    onClick?: () => void;
    isExpanded: boolean;
    isActive?: boolean;
    hasBadge?: boolean;
}) {
    const content = (
        <>
            <Icon className={cn("w-5 h-5 flex-shrink-0", isActive ? "text-white" : "text-white/50")} />
            <AnimatePresence>
                {isExpanded && (
                    <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: "auto" }}
                        exit={{ opacity: 0, width: 0 }}
                        className={cn(
                            "text-sm font-medium whitespace-nowrap overflow-hidden",
                            isActive ? "text-white" : "text-white/70"
                        )}
                    >
                        {label}
                    </motion.span>
                )}
            </AnimatePresence>
            {hasBadge && isExpanded && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="w-2 h-2 rounded-full bg-blue-500 ml-auto"
                />
            )}
        </>
    );

    const className = cn(
        "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all",
        !isExpanded && "justify-center px-0",
        isActive ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/5"
    );

    if (onClick) {
        return (
            <button onClick={onClick} className={cn(className, "w-full")}>
                {content}
            </button>
        );
    }

    return (
        <Link href={href} className={className}>
            {content}
        </Link>
    );
}

// Session Item Component
function SessionItem({
    session,
    isActive,
    onSelect,
    onDelete,
}: {
    session: ChatSession;
    isActive: boolean;
    onSelect: () => void;
    onDelete: () => void;
}) {
    const [showDelete, setShowDelete] = useState(false);

    return (
        <button
            onClick={onSelect}
            onMouseEnter={() => setShowDelete(true)}
            onMouseLeave={() => setShowDelete(false)}
            className={cn(
                "w-full text-left px-2 py-1.5 rounded-lg text-sm transition-colors group relative",
                isActive ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/5"
            )}
        >
            <span className="block truncate pr-6">{session.title}</span>
            <AnimatePresence>
                {showDelete && (
                    <motion.button
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete();
                        }}
                        className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-red-500/20 text-white/30 hover:text-red-400"
                    >
                        <Trash2 className="w-3 h-3" />
                    </motion.button>
                )}
            </AnimatePresence>
        </button>
    );
}
