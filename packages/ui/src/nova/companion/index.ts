/** Nova's companion (S2.2.3): the roaming orb with subtitles, its state, the voice switch and page briefings. */
export * from './store';
export * from './usePageBriefing';
export * from './useVoiceShortcut';
export { NovaCompanion } from './NovaCompanion';
export { OrbStill } from './OrbStill';
export { hush, setVoiceEndpoint, speak, speakAll, voiceSupported } from './voice';
export { forSpeech, sentences, spokenParts, spokenSummary, SPOKEN_MAX } from './speech';
