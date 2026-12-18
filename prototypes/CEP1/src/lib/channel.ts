import { useCallback, useEffect, useRef } from 'react'
import type { Answers } from '../questionnaire'
import type { Results } from './results'

/**
 * The wizard and student windows talk through a small WebSocket relay (server.js),
 * which forwards every message to every other connected window. Like a
 * BroadcastChannel, a window never receives its own messages.
 */
const RELAY_PATH = '/relay'
const RECONNECT_DELAY = 1000

export type StudentScreen = 'waiting' | 'exam' | 'questionnaire' | 'results'

export type StudentState = {
  sessionId: string | null
  screen: StudentScreen
  fieldName: string
  sessionNumber: 1 | 2
  showCaptions: boolean
  /** Sent once the questionnaire is in, so the form is answered before the participant sees them. */
  results: Results | null
}

export type ToStudent =
  | { type: 'state'; state: StudentState }
  | { type: 'say'; lineId: string; text: string; voiceURI: string | null; rate: number }
  | { type: 'stop' }

export type ToWizard =
  | { type: 'presence'; ready: boolean }
  | { type: 'speech'; lineId: string; phase: 'start' | 'end' }
  | { type: 'questionnaire'; sessionId: string; answers: Answers }

/**
 * Subscribes to the other window's messages and returns a stable `post`.
 * Messages posted while the socket is down are dropped, not queued: a stale
 * spoken line replayed after a reconnect would be worse than a missing one.
 */
export function useChannel<In, Out>(onMessage: (message: In) => void): (message: Out) => void {
  const socket = useRef<WebSocket | null>(null)
  const handler = useRef(onMessage)
  handler.current = onMessage

  useEffect(() => {
    let closed = false
    let timer: number | undefined

    const connect = () => {
      const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
      const ws = new WebSocket(`${scheme}://${window.location.host}${RELAY_PATH}`)
      ws.onmessage = (event: MessageEvent<string>) => handler.current(JSON.parse(event.data) as In)
      ws.onclose = () => {
        if (socket.current === ws) socket.current = null
        if (!closed) timer = window.setTimeout(connect, RECONNECT_DELAY)
      }
      socket.current = ws
    }

    connect()
    return () => {
      closed = true
      window.clearTimeout(timer)
      socket.current?.close()
      socket.current = null
    }
  }, [])

  return useCallback((message: Out) => {
    const ws = socket.current
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message))
  }, [])
}