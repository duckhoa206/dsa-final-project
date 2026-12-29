/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Đọc trace và phục hồi sơ đồ khi đổi bước giữa lúc đang chạy.
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'

export function useTrace<T>(name: string) {
  const [frames, setFrames] = useState<T[]>()
  useEffect(() => {
    const request = new AbortController()
    fetch(`/trace/${name}.json`, { signal: request.signal })
      .then(response => response.json())
      .then(data => setFrames(data.frames))
      .catch(() => { if (!request.signal.aborted) setFrames([]) })
    return () => request.abort()
  }, [name])
  return frames
}

// Mỗi bước dựng từ khung riêng. GSAP hoàn tác cả transform lẫn opacity khi lùi.
export function useReplay(reduced: boolean, draw: (tl: gsap.core.Timeline) => void) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const context = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power1.inOut', duration: 0.45 } })
      draw(tl)
      if (reduced) tl.progress(1)
    }, root)
    return () => context.revert()
  }, [reduced, draw])
  return root
}
