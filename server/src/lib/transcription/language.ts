/**
 * Providers report the detected language differently: OpenAI's Whisper API
 * says "dutch", others say "nl". We store ISO 639-1 codes in
 * recordings.detected_language.
 */
const LANGUAGE_NAMES: Record<string, string> = {
  dutch: "nl",
  flemish: "nl",
  nederlands: "nl",
  english: "en",
  french: "fr",
  francais: "fr",
  français: "fr",
};

/** "Dutch" → "nl", "nl-BE" → "nl", "fr" → "fr". Unknown names are kept as given (lowercase). */
export function toLanguageCode(language: string | undefined): string | undefined {
  const value = language?.trim().toLowerCase();
  if (!value) return undefined;
  if (LANGUAGE_NAMES[value]) return LANGUAGE_NAMES[value];
  const code = /^([a-z]{2})(?:[-_][a-z]{2})?$/.exec(value);
  return code ? code[1] : value;
}
