let cachedFrenchVoice = null;
let speakSeq = 0;

function pickBestFrenchVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return cachedFrenchVoice;

  const frVoices = voices.filter((v) => /^fr\b/i.test(v.lang));
  if (frVoices.length === 0) return null;

  // Prefer natural local fr-FR voices (Thomas, Audrey, Amelie, Google français, etc.)
  const preferredNames = ['Audrey', 'Thomas', 'Amélie', 'Amelie', 'Aurélie', 'Google français'];
  for (const name of preferredNames) {
    const match = frVoices.find(
      (v) => v.lang.toLowerCase() === 'fr-fr' && v.name.toLowerCase().includes(name.toLowerCase())
    );
    if (match) {
      cachedFrenchVoice = match;
      return match;
    }
  }

  const localFrFr = frVoices.find((v) => v.lang.toLowerCase() === 'fr-fr' && v.localService);
  if (localFrFr) {
    cachedFrenchVoice = localFrFr;
    return localFrFr;
  }

  const anyFrFr = frVoices.find((v) => v.lang.toLowerCase() === 'fr-fr');
  cachedFrenchVoice = anyFrFr || frVoices[0];
  return cachedFrenchVoice;
}

export function initSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  pickBestFrenchVoice();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      pickBestFrenchVoice();
    });
  }
  return true;
}

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeech() {
  speakSeq += 1;
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors on some mobile browsers
  }
}

export function speakDictation(
  entry,
  { rate = 0.92, includeSentence = true, onSpeakingChange = null } = {}
) {
  if (!isSpeechSupported() || !entry) return false;
  stopSpeech();
  const seq = speakSeq;
  const voice = pickBestFrenchVoice();

  const phrases = includeSentence && entry.sentence
    ? [entry.word, entry.sentence, entry.word]
    : [entry.word];

  const notify = (speaking) => {
    if (seq === speakSeq && typeof onSpeakingChange === 'function') {
      onSpeakingChange(speaking);
    }
  };

  notify(true);

  phrases.forEach((text, index) => {
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = voice?.lang || 'fr-FR';
    if (voice) utt.voice = voice;
    utt.rate = Math.min(1.3, Math.max(0.5, Number(rate) || 0.92));
    utt.pitch = 1.0;

    if (index === phrases.length - 1) {
      utt.onend = () => notify(false);
      utt.onerror = () => notify(false);
    }
    window.speechSynthesis.speak(utt);
  });

  return true;
}
