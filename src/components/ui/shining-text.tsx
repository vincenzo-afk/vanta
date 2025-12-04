"use client"

import * as React from "react"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"

interface ShiningTextProps {
    text: string
    className?: string
}

export function ShiningText({ text, className }: ShiningTextProps) {
    return (
        <motion.span
            className={cn(
                "bg-[linear-gradient(110deg,#404040,35%,#fff,50%,#404040,75%,#404040)] bg-[length:200%_100%] bg-clip-text text-base font-regular text-transparent",
                "dark:bg-[linear-gradient(110deg,#666,35%,#fff,50%,#666,75%,#666)]",
                className
            )}
            initial={{ backgroundPosition: "200% 0" }}
            animate={{ backgroundPosition: "-200% 0" }}
            transition={{
                repeat: Infinity,
                duration: 2,
                ease: "linear",
            }}
        >
            {text}
        </motion.span>
    )
}

export default ShiningText
