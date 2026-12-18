import { useEffect, useState } from 'react'

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Voices load asynchronously in Chrome, so the list arrives after `voiceschanged`. */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    canSpeak ? window.speechSynthesis.getVoices() : [],
  )

  useEffect(() => {
    if (!canSpeak) return
    const update = () => setVoices(window.speechSynthesis.getVoices())
    update()
    window.speechSynthesis.addEventListener('voiceschanged', update)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])

  return voices
}

type SpeakOptions = {
  voiceURI: string | null
  rate: number
  onStart: () => void
  onEnd: () => void
}

/**
 * Speaks one line, sentence by sentence: Chrome silently stops a single utterance
 * after roughly fifteen seconds, and the introduction is close to that.
 */
export function speakLine(text: string, { voiceURI, rate, onStart, onEnd }: SpeakOptions) {
  const synth = window.speechSynthesis
  const voice = synth.getVoices().find((v) => v.voiceURI === voiceURI) ?? null
  const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text]

  sentences.forEach((sentence, i) => {
    const utterance = new SpeechSynthesisUtterance(sentence)
    if (voice) utterance.voice = voice
    utterance.rate = rate
    if (i === 0) utterance.onstart = onStart
    if (i === sentences.length - 1) {
      utterance.onend = onEnd
      utterance.onerror = onEnd
    }
    synth.speak(utterance)
  })
}
