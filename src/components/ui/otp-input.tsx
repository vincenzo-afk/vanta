"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence, useAnimationControls } from "framer-motion"
import { Check } from "lucide-react"

interface OTPInputProps {
    length?: number
    onComplete?: (code: string) => void
    onVerify?: (code: string) => Promise<boolean>
    email?: string
}

const OTPSuccess = () => (
    <div className="flex items-center justify-center gap-4 w-full">
        <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 500, damping: 30 }}
            className="w-16 h-16 bg-green-500 ring-4 ring-green-500/20 text-white flex items-center justify-center rounded-full"
        >
            <Check size={32} strokeWidth={3} />
        </motion.div>
        <motion.p
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4, duration: 0.4 }}
            className="text-green-400 font-semibold text-lg"
        >
            Verified Successfully!
        </motion.p>
    </div>
)

const OTPError = () => (
    <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.2 }}
        className="text-center text-red-400 font-medium mt-2 absolute -bottom-8 w-full"
    >
        Invalid code. Please try again.
    </motion.div>
)

interface OTPInputBoxProps {
    index: number
    length: number
    verifyOTP: () => void
    state: 'idle' | 'error' | 'success'
}

const OTPInputBox = ({ index, length, verifyOTP, state }: OTPInputBoxProps) => {
    const animationControls = useAnimationControls()

    useEffect(() => {
        animationControls.start({
            opacity: 1,
            y: 0,
            transition: { type: "spring", stiffness: 700, damping: 20, delay: index * 0.05 },
        })
    }, [animationControls, index])

    useEffect(() => {
        if (state === "success") {
            animationControls.start({
                scale: [1, 1.1, 1],
                transition: { duration: 0.3, delay: index * 0.05 },
            })
        }
    }, [state, index, animationControls])

    const onFocus = () => {
        animationControls.start({ y: -3, transition: { type: "spring", stiffness: 700, damping: 20 } })
    }

    const onBlur = () => {
        animationControls.start({ y: 0, transition: { type: "spring", stiffness: 700, damping: 20 } })
    }

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        const target = e.target as HTMLInputElement
        if (e.key === "Backspace" && !target.value && index > 0) {
            document.getElementById(`otp-input-${index - 1}`)?.focus()
        } else if (e.key === "ArrowLeft" && index > 0) {
            document.getElementById(`otp-input-${index - 1}`)?.focus()
        } else if (e.key === "ArrowRight" && index < length - 1) {
            document.getElementById(`otp-input-${index + 1}`)?.focus()
        }
    }

    const onInput = (e: React.FormEvent<HTMLInputElement>) => {
        const target = e.target as HTMLInputElement
        if (target.value.match(/^[0-9]$/)) {
            if (index < length - 1) {
                document.getElementById(`otp-input-${index + 1}`)?.focus()
            }
        } else {
            target.value = ""
        }
        verifyOTP()
    }

    const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault()
        const pastedData = e.clipboardData.getData("text").trim().slice(0, length);
        const digits = pastedData.split("").filter((char) => /^[0-9]$/.test(char))

        digits.forEach((digit, i) => {
            const targetIndex = index + i
            if (targetIndex < length) {
                const input = document.getElementById(`otp-input-${targetIndex}`) as HTMLInputElement
                if (input) input.value = digit
            }
        })

        const nextFocusIndex = Math.min(index + digits.length, length - 1)
        document.getElementById(`otp-input-${nextFocusIndex}`)?.focus()
        setTimeout(verifyOTP, 0)
    }

    return (
        <motion.div
            className={`w-12 h-14 rounded-lg ring-2 ring-transparent overflow-hidden transition-all duration-300 ${state === "error"
                    ? "ring-red-500"
                    : state === "success"
                        ? "ring-green-500"
                        : "ring-white/10 focus-within:ring-purple-500"
                }`}
            initial={{ opacity: 0, y: 10 }}
            animate={animationControls}
        >
            <input
                id={`otp-input-${index}`}
                type="text"
                inputMode="numeric"
                maxLength={1}
                onInput={onInput}
                onKeyDown={onKeyDown}
                onPaste={onPaste}
                onFocus={onFocus}
                onBlur={onBlur}
                className="w-full h-full text-center text-2xl font-bold outline-none caret-purple-400 bg-white/5 text-white disabled:opacity-50"
                disabled={state === "success"}
            />
        </motion.div>
    )
}

export function OTPVerification({ length = 6, onComplete, onVerify, email = "your@email.com" }: OTPInputProps) {
    const [state, setState] = useState<'idle' | 'error' | 'success'>('idle')
    const [countdown, setCountdown] = useState(60)
    const [isResendDisabled, setIsResendDisabled] = useState(true)
    const animationControls = useAnimationControls()

    useEffect(() => {
        let timer: NodeJS.Timeout
        if (isResendDisabled && countdown > 0) {
            timer = setInterval(() => {
                setCountdown((prev) => {
                    if (prev <= 1) {
                        setIsResendDisabled(false)
                        return 0
                    }
                    return prev - 1
                })
            }, 1000)
        }
        return () => clearInterval(timer)
    }, [isResendDisabled, countdown])

    const getCode = useCallback(() => {
        let code = ""
        for (let i = 0; i < length; i++) {
            const input = document.getElementById(`otp-input-${i}`) as HTMLInputElement
            if (input) code += input.value
        }
        return code
    }, [length])

    const errorAnimation = useCallback(async () => {
        setState("error")
        await animationControls.start({
            x: [0, 5, -5, 5, -5, 0],
            transition: { duration: 0.3 },
        })
        setTimeout(() => {
            if (getCode().length < length) setState("idle")
        }, 500)
    }, [animationControls, getCode, length])

    const verifyOTP = useCallback(async () => {
        const code = getCode()
        if (code.length < length) {
            setState("idle")
            return
        }

        if (onVerify) {
            const isValid = await onVerify(code)
            if (isValid) {
                setState("success")
                onComplete?.(code)
            } else {
                await errorAnimation()
            }
        } else {
            // Demo mode uses a deterministic six-digit sample code.
            if (code === "123456" && length === 6) {
                setState("success")
                onComplete?.(code)
            } else {
                await errorAnimation()
            }
        }
    }, [errorAnimation, getCode, length, onVerify, onComplete])

    const handleResend = () => {
        console.log("Resending code...")
        setCountdown(60)
        setIsResendDisabled(true)
        // Clear all inputs
        for (let i = 0; i < length; i++) {
            const input = document.getElementById(`otp-input-${i}`) as HTMLInputElement
            if (input) input.value = ""
        }
        setState("idle")
        document.getElementById("otp-input-0")?.focus()
    }

    return (
        <div className="rounded-2xl p-8 w-full max-w-sm bg-neutral-900/90 border border-white/10 shadow-2xl backdrop-blur-xl">
            {/* Logo */}
            <div className="flex justify-center mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center shadow-lg shadow-purple-500/25">
                    <span className="text-2xl font-bold text-white">V</span>
                </div>
            </div>

            {/* Title */}
            <h1 className="text-xl font-semibold text-center text-white mb-2">
                {state === "success" ? "Verification Successful!" : "Enter Verification Code"}
            </h1>

            <AnimatePresence mode="wait">
                {state === "success" ? (
                    <motion.div
                        key="success"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="flex items-center justify-center py-12"
                    >
                        <OTPSuccess />
                    </motion.div>
                ) : (
                    <motion.div
                        key="form"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <p className="text-center text-gray-400 text-sm mt-2 mb-6">
                            We&apos;ve sent a {length}-digit code to
                            <br />
                            <span className="font-medium text-gray-200">{email}</span>
                        </p>

                        {/* OTP Inputs */}
                        <div className="flex flex-col items-center gap-2 mb-8 relative">
                            <motion.div animate={animationControls} className="flex items-center justify-center gap-3">
                                {Array.from({ length }).map((_, index) => (
                                    <OTPInputBox
                                        key={`input-${index}`}
                                        index={index}
                                        length={length}
                                        verifyOTP={verifyOTP}
                                        state={state}
                                    />
                                ))}
                            </motion.div>
                            <AnimatePresence>{state === "error" && <OTPError />}</AnimatePresence>
                        </div>

                        {/* Resend */}
                        <div className="text-center text-sm">
                            <span className="text-gray-400">Didn&apos;t receive the code? </span>
                            {isResendDisabled ? (
                                <span className="text-gray-500">Resend in {countdown}s</span>
                            ) : (
                                <button
                                    onClick={handleResend}
                                    className="font-medium text-purple-400 hover:text-purple-300 hover:underline focus:outline-none"
                                >
                                    Click to resend
                                </button>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default OTPVerification
