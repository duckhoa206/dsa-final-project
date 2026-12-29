/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Đổi giữa hai bộ đệm video khi khung đầu đã sẵn sàng, lấy poster nếu thiếu clip.
*/
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { cues, type ClipId } from '../slides/plan'
import type { Deck } from '../deck/useDeck'

type Clip = { id: ClipId; src: string; poster: string }
const manifest: Promise<Clip[]> = fetch('/clips/clips.json').then(r => r.json())
  .then(data => data.clips).catch(() => [])

function prepare(video: HTMLVideoElement, clip: Clip) {
  if (video.getAttribute('src') === clip.src && !video.error) return
  video.src = clip.src
  video.load()
}

export function useScreen({ cue, state, stopped, entering }: Deck, screen: RefObject<HTMLVideoElement | null>, held: boolean) {
  const [clips, setClips] = useState<Clip[]>([])
  const [front, setFront] = useState<HTMLVideoElement>()
  const [poster, setPoster] = useState<string>()
  const videos = useRef<HTMLVideoElement[]>([])
  const clip = clips.find(c => c.id === cue.clip)
  const next = clips.find(c => c.id === cues[cues.indexOf(cue) + 1]?.clip)
  const still = state.reduced && !state.playMedia

  useLayoutEffect(() => { manifest.then(setClips) }, [])
  useLayoutEffect(() => {
    if (!clip) return
    const video = videos.current.find(item => item !== screen.current)!
    function fallback() {
      screen.current = null
      setFront(undefined)
      setPoster(clip?.poster)
    }
    if (still) { fallback(); return }
    prepare(video, clip)
    if (video.currentTime !== 0) video.currentTime = 0
    const ready = () => {
      if (video.readyState < 2 || video.currentSrc !== video.src || video.seeking) return
      video.onloadeddata = video.onseeked = null
      screen.current = video
      setFront(video)
      setPoster(undefined)
      if (next) prepare(videos.current.find(item => item !== video)!, next)
    }
    video.onloadeddata = video.onseeked = ready
    video.onerror = fallback
    ready()
    return () => {
      video.onloadeddata = video.onseeked = video.onerror = null
      video.pause()
    }
  }, [clip, next, still, screen])

  useLayoutEffect(() => {
    if (!front || front.getAttribute('src') !== clip?.src || stopped || held ||
        (entering && !state.playMedia) || front.ended) return
    front.play().catch(error => {
      if (error.name !== 'AbortError') front.onerror?.(new Event('error'))
    })
    return () => front.pause()
  }, [front, clip, stopped, held, entering, state.playMedia])
  return { videos, front, poster }
}
