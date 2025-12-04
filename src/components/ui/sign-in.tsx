"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Eye, EyeOff, KeyRound, Mail, Sparkles } from "lucide-react"
import { useTheme } from "next-themes"
import { motion, AnimatePresence } from "framer-motion"

// Simple SVG components for brand icons
const GoogleIcon = (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img src="https://svgl.app/library/google.svg" alt="Google" {...props} />
)

const MicrosoftIcon = (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img src="https://svgl.app/library/microsoft.svg" alt="Microsoft" {...props} />
)

const AppleIcon = (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
    const { theme } = useTheme()
    return (
        <img
            src={`https://svgl.app/library/apple${theme === 'dark' ? '_dark' : ''}.svg`}
            alt="Apple"
            {...props}
        />
    )
}

interface AuthFormProps extends React.HTMLAttributes<HTMLDivElement> {
    onEmailSubmit?: (data: { email: string; password?: string }) => void
    onSocialSignIn?: (provider: 'google' | 'microsoft' | 'apple' | 'sso') => void
    onEmailLink?: () => void
    onSuccess?: () => void
}

const AuthForm = React.forwardRef<HTMLDivElement, AuthFormProps>(
    ({ className, onEmailSubmit, onSocialSignIn, onEmailLink, onSuccess, ...props }, ref) => {
        const [showPassword, setShowPassword] = React.useState(false)
        const [isLoading, setIsLoading] = React.useState(false)
        const [error, setError] = React.useState<string | null>(null)

        const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            setIsLoading(true)
            setError(null)

            const formData = new FormData(event.currentTarget)
            const email = formData.get("email") as string
            const password = formData.get("password") as string

            try {
                onEmailSubmit?.({ email, password })
                // Store user name from email for greeting
                const userName = email.split('@')[0]
                localStorage.setItem('vanta_user_name', userName)
                localStorage.setItem('vanta_user_email', email)
                onSuccess?.()
            } catch (err) {
                setError('Sign in failed. Please try again.')
            } finally {
                setIsLoading(false)
            }
        }

        return (
            <div
                ref={ref}
                className={cn(
                    "w-full max-w-md mx-auto rounded-2xl border border-white/10 bg-black/40 backdrop-blur-xl shadow-2xl",
                    className
                )}
                {...props}
            >
                {/* Header */}
                <div className="p-6 text-left border-b border-white/10">
                    <h2 className="text-2xl font-bold text-white">Welcome to Vanta</h2>
                    <p className="text-gray-400 mt-1">
                        Sign in to access your AI assistant
                    </p>
                </div>

                {/* Content */}
                <div className="p-6 space-y-4">
                    {/* Social Sign-in */}
                    <div className="space-y-2">
                        <label className="text-xs text-gray-400">Sign in with</label>
                        <div className="grid grid-cols-4 gap-2">
                            <button
                                type="button"
                                onClick={() => onSocialSignIn?.('google')}
                                className="flex items-center justify-center h-10 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
                            >
                                <GoogleIcon className="w-5 h-5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => onSocialSignIn?.('microsoft')}
                                className="flex items-center justify-center h-10 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
                            >
                                <MicrosoftIcon className="w-5 h-5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => onSocialSignIn?.('apple')}
                                className="flex items-center justify-center h-10 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors"
                            >
                                <AppleIcon className="w-5 h-5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => onSocialSignIn?.('sso')}
                                className="flex items-center justify-center gap-1.5 h-10 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-gray-300 text-sm"
                            >
                                <KeyRound className="h-4 w-4" />
                                SSO
                            </button>
                        </div>
                    </div>

                    {/* Divider */}
                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t border-white/10" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-black/40 px-2 text-gray-500">or</span>
                        </div>
                    </div>

                    {/* Error Message */}
                    <AnimatePresence>
                        {error && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
                            >
                                {error}
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Email Form */}
                    <form onSubmit={handleFormSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <label htmlFor="email" className="text-sm text-gray-300">Email</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="you@example.com"
                                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-white/10 bg-white/5 text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label htmlFor="password" className="text-sm text-gray-300">Password</label>
                                <a href="#" className="text-sm text-purple-400 hover:underline">Forgot password?</a>
                            </div>
                            <div className="relative">
                                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                                <input
                                    id="password"
                                    name="password"
                                    type={showPassword ? "text" : "password"}
                                    className="w-full h-10 pl-9 pr-10 rounded-lg border border-white/10 bg-white/5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-gray-300"
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full h-10 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoading ? 'Signing in...' : 'Sign In'}
                        </button>
                    </form>
                </div>

                {/* Footer */}
                <div className="p-6 pt-0 space-y-4">
                    <button
                        type="button"
                        onClick={() => onEmailLink?.()}
                        className="w-full h-10 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-gray-400 transition-colors flex items-center justify-center gap-2"
                    >
                        <Sparkles className="h-4 w-4" />
                        Or email me a magic link
                    </button>

                    <p className="text-xs text-gray-500 text-center">
                        By signing in, you agree to our{' '}
                        <a href="#" className="underline hover:text-gray-300">Terms of Service</a>
                        {' '}&{' '}
                        <a href="#" className="underline hover:text-gray-300">Privacy Policy</a>
                    </p>
                </div>
            </div>
        )
    }
)
AuthForm.displayName = "AuthForm"

export { AuthForm }
