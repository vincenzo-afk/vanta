"use client"

import React, { useState } from "react"
import { Facebook, Link as LinkIcon, Linkedin, Twitter, Share2, X, MessageCircle, Mail } from "lucide-react"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"

interface ShareLink {
    icon: React.ElementType
    onClick?: () => void
    label: string
    color?: string
}

interface ShareButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    shareUrl?: string
    shareText?: string
    className?: string
}

export function ShareButton({ shareUrl, shareText = "Check out Vanta AI!", className, ...props }: ShareButtonProps) {
    const [isOpen, setIsOpen] = useState(false)
    const url = shareUrl || (typeof window !== 'undefined' ? window.location.href : '')

    const shareLinks: ShareLink[] = [
        {
            icon: Twitter,
            onClick: () => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`, "_blank"),
            label: "Twitter",
            color: "hover:bg-blue-400",
        },
        {
            icon: Facebook,
            onClick: () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "_blank"),
            label: "Facebook",
            color: "hover:bg-blue-600",
        },
        {
            icon: Linkedin,
            onClick: () => window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, "_blank"),
            label: "LinkedIn",
            color: "hover:bg-blue-700",
        },
        {
            icon: MessageCircle,
            onClick: () => window.open(`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + url)}`, "_blank"),
            label: "WhatsApp",
            color: "hover:bg-green-500",
        },
        {
            icon: Mail,
            onClick: () => window.open(`mailto:?subject=${encodeURIComponent(shareText)}&body=${encodeURIComponent(url)}`, "_blank"),
            label: "Email",
            color: "hover:bg-gray-600",
        },
        {
            icon: LinkIcon,
            onClick: async () => {
                await navigator.clipboard.writeText(url)
                alert("Link copied to clipboard!")
            },
            label: "Copy Link",
            color: "hover:bg-purple-500",
        },
    ]

    // Native share if available
    const handleNativeShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'Vanta AI',
                    text: shareText,
                    url: url,
                })
            } catch (err) {
                // User cancelled or error - fallback to modal
                setIsOpen(true)
            }
        } else {
            setIsOpen(true)
        }
    }

    return (
        <>
            {/* Share Button */}
            <button
                onClick={handleNativeShare}
                className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-full",
                    "bg-white/10 hover:bg-white/20 text-white",
                    "border border-white/10 transition-all duration-200",
                    className
                )}
                {...props}
            >
                <Share2 className="h-4 w-4" />
                <span className="text-sm font-medium">Share</span>
            </button>

            {/* Share Modal */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsOpen(false)}
                            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
                        />

                        {/* Modal */}
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-sm"
                        >
                            <div className="bg-neutral-900 border border-white/10 rounded-2xl p-6 shadow-2xl">
                                {/* Header */}
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-lg font-semibold text-white">Share Vanta</h3>
                                    <button
                                        onClick={() => setIsOpen(false)}
                                        className="p-1 rounded-full hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                {/* Share Links Grid */}
                                <div className="grid grid-cols-3 gap-4">
                                    {shareLinks.map((link, index) => {
                                        const Icon = link.icon
                                        return (
                                            <motion.button
                                                key={index}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: index * 0.05 }}
                                                onClick={() => {
                                                    link.onClick?.()
                                                    setIsOpen(false)
                                                }}
                                                className={cn(
                                                    "flex flex-col items-center gap-2 p-4 rounded-xl",
                                                    "bg-white/5 hover:bg-white/10 border border-white/5",
                                                    "text-gray-300 hover:text-white transition-all duration-200",
                                                    link.color
                                                )}
                                            >
                                                <Icon className="h-6 w-6" />
                                                <span className="text-xs font-medium">{link.label}</span>
                                            </motion.button>
                                        )
                                    })}
                                </div>

                                {/* URL Preview */}
                                <div className="mt-6 p-3 rounded-lg bg-white/5 border border-white/10">
                                    <p className="text-xs text-gray-400 truncate">{url}</p>
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </>
    )
}

export default ShareButton
