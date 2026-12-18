// Server-side credentials. Keep all values in environment variables.
// An empty value disables that provider.
export const API_KEYS = {
    /** OpenRouter: used only for its free (":free", $0) models. */
    OPENROUTER: process.env.OPENROUTER_API_KEY ?? "",
    /** Google AI Studio: Gemini Flash models on the free tier. */
    GOOGLE_AI: process.env.GOOGLE_AI_API_KEY ?? "",
    /** Hugging Face: free-tier image generation. */
    HUGGINGFACE: process.env.HF_TOKEN ?? process.env.HUGGINGFACE_API_KEY ?? "",
};
