---
issue: 47
stream: Voice Commands (EXPERIMENTAL)
agent: general-purpose
started: 2026-02-15T13:51:13Z
status: completed
---

# Stream H: Voice Commands

## Scope
- Web Speech API integration
- Basic commands (bump, ready, recall)
- Text-to-speech feedback
- Noise filtering

## Progress
- ✅ Created voice-commands.ts library with Web Speech API integration
- ✅ Implemented VoiceControl component with microphone button
- ✅ Added command parser with regex patterns
- ✅ Integrated text-to-speech feedback
- ✅ Added noise filtering with confidence threshold
- ✅ Integrated into KDS display page
- ✅ Added browser compatibility detection
- ✅ Implemented graceful degradation for unsupported browsers

## Deliverables

### 1. Voice Commands Library
**Created:** `app/lib/voice-commands.ts`
- VoiceCommandsManager class
- Web Speech API initialization
- Command patterns: bump order, bump item, mark ready, recall, help
- Confidence threshold filtering (0.7 default)
- Error handling and auto-restart on network errors
- Text-to-speech integration

### 2. Voice Control Component
**Created:** `app/components/kds/VoiceControl.tsx`
- Microphone toggle button with pulsing animation
- Visual feedback for listening state
- Command and error display
- Help panel with available commands
- Browser compatibility detection
- Auto-start/stop based on enabled prop

### 3. Integration
**Updated:** `app/kds-display/page.tsx`
- Added VoiceControl widget
- Connected voice commands to KDS actions
- Implemented handleVoiceCommand callback
- Graceful degradation (hides if not supported)

## Implementation Notes
- Uses SpeechRecognition API (Chrome, Edge, Safari)
- Continuous listening mode with auto-restart
- Confidence threshold: 0.7 (filters noise)
- Text-to-speech rate: 1.1x (faster for kitchen)
- Commands case-insensitive
- Feature is opt-in (toggle required)
