// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Điều hướng bằng History API

import { useCallback, useEffect, useState } from 'react'
import { parseRoute, routePath } from '../lib/routes'
import type { Route } from '../lib/routes'

export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location))

  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location))
    window.addEventListener('popstate', update)
    return () => window.removeEventListener('popstate', update)
  }, [])

  // replace: cập nhật địa chỉ mà không thêm mục vào lịch sử trình duyệt.
  const go = useCallback((next: Route, replace = false) => {
    const path = routePath(next)
    if (path !== window.location.pathname + window.location.search) {
      window.history[replace ? 'replaceState' : 'pushState'](null, '', path)
    }
    setRoute(next)
  }, [])

  return [route, go] as const
}
