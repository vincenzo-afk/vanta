"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { MessageLoading } from "@/components/ui/message-loading";

interface ChatBubbleProps {
    variant?: "sent" | "received"
    layout?: "default" | "ai"
    className?: string
    children: React.ReactNode
}

export function ChatBubble({
    variant = "received",
    layout = "default",
    className,
    children,
}: ChatBubbleProps) {
    return (
        <div
            className={cn(
                // Base styles with responsive gaps and margins
                "flex items-start gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-5 md:mb-6",
                // Sent messages align right
                variant === "sent" && "flex-row-reverse",
                // Full width for better responsiveness
                "w-full",
                className,
            )}
        >
            {children}
        </div>
    )
}

interface ChatBubbleMessageProps {
    variant?: "sent" | "received"
    isLoading?: boolean
    className?: string
    children?: React.ReactNode
}

export function ChatBubbleMessage({
    variant = "received",
    isLoading,
    className,
    children,
}: ChatBubbleMessageProps) {
    return (
        <div
            className={cn(
                // Responsive rounded corners
                "rounded-xl sm:rounded-2xl",
                // Responsive font sizes: base on mobile, lg on tablet, lg on desktop
                "text-base sm:text-lg md:text-lg",
                // Leading for readability
                "leading-relaxed sm:leading-relaxed",
                // User messages get the purple background
                variant === "sent"
                    ? "bg-purple-600/90 text-white px-4 py-3 sm:px-5 sm:py-3.5 md:px-6 md:py-4 max-w-[85%] sm:max-w-[75%] md:max-w-[70%]"
                    : "bg-transparent text-gray-100 py-2 sm:py-3 flex-1",
                // Smooth transitions
                "transition-all duration-200",
                className
            )}
        >
            {isLoading ? (
                <div className="flex items-center space-x-2 p-2 sm:p-3">
                    <MessageLoading />
                    <span className="text-sm sm:text-base text-gray-400 ml-2">Thinking...</span>
                </div>
            ) : (
                children
            )}
        </div>
    )
}

interface ChatBubbleAvatarProps {
    src?: string
    fallback?: string
    className?: string
}

export function ChatBubbleAvatar({
    src,
    fallback = "AI",
    className,
}: ChatBubbleAvatarProps) {
    return (
        <Avatar className={cn(
            // Responsive avatar sizes: small on mobile, larger on desktop
            "h-8 w-8 sm:h-10 sm:w-10 md:h-11 md:w-11",
            // Keep it from shrinking
            "flex-shrink-0",
            // Ring for better visibility
            "ring-2 ring-white/10",
            className
        )}>
            {src && <AvatarImage src={src} className="object-cover" />}
            <AvatarFallback className="text-xs sm:text-sm bg-purple-600 text-white">
                {fallback}
            </AvatarFallback>
        </Avatar>
    )
}

interface ChatBubbleActionProps {
    icon?: React.ReactNode
    onClick?: () => void
    className?: string
}

export function ChatBubbleAction({
    icon,
    onClick,
    className,
}: ChatBubbleActionProps) {
    return (
        <Button
            variant="ghost"
            size="icon"
            className={cn(
                // Responsive action button sizes
                "h-7 w-7 sm:h-8 sm:w-8",
                "hover:bg-white/10 text-gray-400 hover:text-white",
                "transition-colors",
                className
            )}
            onClick={onClick}
        >
            {icon}
        </Button>
    )
}

export function ChatBubbleActionWrapper({
    className,
    children,
}: {
    className?: string
    children: React.ReactNode
}) {
    return (
        <div className={cn(
            // Responsive spacing
            "flex items-center gap-1 sm:gap-2 mt-2 sm:mt-3",
            // Subtle appearance
            "opacity-70 hover:opacity-100 transition-opacity",
            className
        )}>
            {children}
        </div>
    )
}
