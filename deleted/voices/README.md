# Deleted Voice Features

This folder contains all voice-related features that were removed from the main Vanta project.

## Files Moved From Main Project

### App Routes
- `app/voice/page.tsx` - Voice assistant page
- `app/demo/page.tsx` - Demo page for SiriOrb voice visualizer

### Components
- `components/ui/voice-settings-panel.tsx` - Voice settings panel component
- `components/ui/gemini-visualizer.tsx` - Gemini AI visualizer
- `components/ui/gemini-thinking-log.tsx` - Gemini thinking log display
- `components/ui/siri-orb.tsx` - SiriOrb visual component

### Contexts
- `contexts/voice-settings-context.tsx` - Voice settings React context

### Hooks
- `hooks/use-voice-assistant.ts` - Voice assistant hook

### Library/Services
- `lib/voice-types.ts` - Voice-related TypeScript types
- `lib/geminiLiveService.ts` - Gemini Live API service
- `lib/audioUtils.ts` - Audio utility functions

## Files Copied From Voice Project (Desktop/voice)

Additional voice-related files from the separate voice project:
- `App.tsx` - Main app component
- `components/` - Voice components (ThinkingLog, Visualizer)
- `services/` - Voice services (audioUtils, geminiLiveService)
- `index.html`, `index.tsx` - Entry points
- `types.ts` - Type definitions
- `vite.config.ts` - Vite configuration
- `package.json` - Dependencies
- `tsconfig.json` - TypeScript configuration

## Restoration

To restore voice features, copy the relevant files back to the main project and:
1. Re-add the `VoiceSettingsProvider` to `src/app/layout.tsx`
2. Re-add the voice tab to `src/components/ui/settings-panel.tsx`
3. Re-add the voice assistant link to `src/app/page.tsx`
4. Re-add voice recording features to `src/components/ui/ai-prompt-box.tsx`
5. Remove `deleted` from the `exclude` array in `tsconfig.json`
