// Supabase Client Configuration
// This file sets up the Supabase client for authentication and database operations

import { createClient } from '@supabase/supabase-js';

// ============================================================================
// SUPABASE CONFIGURATION
// ============================================================================
// 
// To use Supabase, you need to:
// 
// 1. Create a Supabase project at https://supabase.com
// 2. Get your project URL and anon key from Settings > API
// 3. Add them to your .env.local file:
//    NEXT_PUBLIC_SUPABASE_URL=your-project-url
//    NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
//
// ============================================================================

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Check if Supabase is configured
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Create Supabase client (only if configured)
export const supabase = isSupabaseConfigured
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

// ============================================================================
// DATABASE SCHEMA (Create these tables in Supabase SQL Editor)
// ============================================================================
/*

-- Users table (automatically created by Supabase Auth, but we extend it)
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    email TEXT,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own profile
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

-- Policy: Users can update their own profile  
CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name)
    VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Search history table
CREATE TABLE public.search_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    query TEXT NOT NULL,
    mode TEXT DEFAULT 'chat', -- 'chat', 'search', 'think', 'search+think'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own search history
CREATE POLICY "Users can view own search history" ON public.search_history
    FOR SELECT USING (auth.uid() = user_id);

-- Policy: Users can insert their own search history
CREATE POLICY "Users can insert own search history" ON public.search_history
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Model usage tracking table
CREATE TABLE public.model_usage (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    model_id TEXT NOT NULL,
    model_name TEXT,
    provider TEXT,
    type TEXT DEFAULT 'text', -- 'text', 'image', 'video'
    tokens_used INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.model_usage ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own model usage
CREATE POLICY "Users can view own model usage" ON public.model_usage
    FOR SELECT USING (auth.uid() = user_id);

-- Policy: Users can insert their own model usage
CREATE POLICY "Users can insert own model usage" ON public.model_usage
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Chat history table (optional - for persistent chat)
CREATE TABLE public.chat_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    conversation_id UUID DEFAULT gen_random_uuid(),
    role TEXT NOT NULL, -- 'user' or 'assistant'
    content TEXT NOT NULL,
    model_used TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own chat history
CREATE POLICY "Users can view own chat history" ON public.chat_history
    FOR SELECT USING (auth.uid() = user_id);

-- Policy: Users can insert their own chat history
CREATE POLICY "Users can insert own chat history" ON public.chat_history
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- User preferences table
CREATE TABLE public.user_preferences (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    default_model TEXT DEFAULT 'vanta-best',
    theme TEXT DEFAULT 'dark',
    voice_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own preferences
CREATE POLICY "Users can view own preferences" ON public.user_preferences
    FOR SELECT USING (auth.uid() = id);

-- Policy: Users can update their own preferences
CREATE POLICY "Users can update own preferences" ON public.user_preferences
    FOR UPDATE USING (auth.uid() = id);

-- Policy: Users can insert their own preferences
CREATE POLICY "Users can insert own preferences" ON public.user_preferences
    FOR INSERT WITH CHECK (auth.uid() = id);

*/

// ============================================================================
// TYPES
// ============================================================================

export interface UserProfile {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
    created_at: string;
    updated_at: string;
}

export interface SearchHistoryEntry {
    id: string;
    user_id: string;
    query: string;
    mode: 'chat' | 'search' | 'think' | 'search+think';
    created_at: string;
}

export interface ModelUsage {
    id: string;
    user_id: string;
    model_id: string;
    model_name: string;
    provider: string;
    type: 'text' | 'image' | 'video';
    tokens_used: number;
    created_at: string;
}

export interface UserPreferences {
    id: string;
    default_model: string;
    theme: 'light' | 'dark';
    voice_enabled: boolean;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

// Get current user
export async function getCurrentUser() {
    if (!supabase) return null;
    const { data: { user } } = await supabase.auth.getUser();
    return user;
}

// Get user profile
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
    if (!supabase) return null;

    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

    if (error) {
        console.error('Error fetching profile:', error);
        return null;
    }

    return data;
}

// Save search to history
export async function saveSearchHistory(query: string, mode: string) {
    if (!supabase) return null;

    const user = await getCurrentUser();
    if (!user) return null;

    const { data, error } = await supabase
        .from('search_history')
        .insert({
            user_id: user.id,
            query,
            mode,
        });

    if (error) {
        console.error('Error saving search history:', error);
        return null;
    }

    return data;
}

// Track model usage
export async function trackModelUsage(
    modelId: string,
    modelName: string,
    provider: string,
    type: 'text' | 'image' | 'video',
    tokensUsed: number = 0
) {
    if (!supabase) return null;

    const user = await getCurrentUser();
    if (!user) return null;

    const { data, error } = await supabase
        .from('model_usage')
        .insert({
            user_id: user.id,
            model_id: modelId,
            model_name: modelName,
            provider,
            type,
            tokens_used: tokensUsed,
        });

    if (error) {
        console.error('Error tracking model usage:', error);
        return null;
    }

    return data;
}

// Get user's recent searches
export async function getRecentSearches(limit: number = 10): Promise<SearchHistoryEntry[]> {
    if (!supabase) return [];

    const user = await getCurrentUser();
    if (!user) return [];

    const { data, error } = await supabase
        .from('search_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(limit);

    if (error) {
        console.error('Error fetching search history:', error);
        return [];
    }

    return data || [];
}

// Get user's model usage stats
export async function getModelUsageStats() {
    if (!supabase) return null;

    const user = await getCurrentUser();
    if (!user) return null;

    const { data, error } = await supabase
        .from('model_usage')
        .select('model_id, model_name, provider, type')
        .eq('user_id', user.id);

    if (error) {
        console.error('Error fetching model usage:', error);
        return null;
    }

    // Aggregate usage by model
    const stats: Record<string, { count: number; model_name: string; provider: string }> = {};
    for (const usage of data || []) {
        if (!stats[usage.model_id]) {
            stats[usage.model_id] = {
                count: 0,
                model_name: usage.model_name,
                provider: usage.provider,
            };
        }
        stats[usage.model_id].count++;
    }

    return stats;
}
