"use client";
import { useEffect } from "react";
import { motion, stagger, useAnimate } from "framer-motion";
import { cn } from "@/lib/utils";

export const TextGenerateEffect = ({
    words,
    className,
    filter = false, // Disabled blur by default for faster visibility
    duration = 0.15, // Much faster default duration
}: {
    words: string;
    className?: string;
    filter?: boolean;
    duration?: number;
}) => {
    const [scope, animate] = useAnimate();
    const wordsArray = words.split(" ");

    useEffect(() => {
        animate(
            "span",
            {
                opacity: 1,
                filter: filter ? ["blur(10px)", "none"] : "none",
            },
            {
                duration: duration,
                delay: stagger(0.005), // Ultra fast - almost instant
            }
        );
    }, [animate, duration, filter]);

    const renderWords = () => {
        return (
            <motion.div ref={scope}>
                {wordsArray.map((word, idx) => {
                    return (
                        <motion.span
                            key={word + idx}
                            className="dark:text-white text-black"
                            style={{
                                opacity: 0.7, // Start more visible
                            }}
                        >
                            {word}{" "}
                        </motion.span>
                    );
                })}
            </motion.div>
        );
    };

    return (
        <div className={cn("font-normal", className)}>
            <div className="dark:text-white text-black leading-snug tracking-wide">
                {renderWords()}
            </div>
        </div>
    );
};
