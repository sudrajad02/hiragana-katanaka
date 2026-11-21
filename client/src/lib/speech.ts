/**
 * Lightweight Web Speech API helper for Japanese kana pronunciation.
 */

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeech(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore errors in restricted environments
  }
}

export function speakKana(character: string): boolean {
  if (!isSpeechSupported()) return false;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(character);
    utterance.lang = "ja-JP";
    utterance.rate = 0.85;

    const voices = synth.getVoices();
    const jaVoice =
      voices.find((v) => v.lang.toLowerCase() === "ja-jp") ??
      voices.find((v) => v.lang.toLowerCase().startsWith("ja"));
    if (jaVoice) {
      utterance.voice = jaVoice;
    }

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export const speakJapanese = speakKana;
