// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Chuyển tiếp /api về FastAPI, để điện thoại chỉ cần thấy cổng của Expo

const http = require('node:http')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const backend = new URL(process.env.BACKEND_URL || 'http://127.0.0.1:8000')

function forward(request, response) {
  const upstream = http.request({
    hostname: backend.hostname,
    port: backend.port,
    path: request.originalUrl ?? request.url,
    method: request.method,
    headers: { ...request.headers, host: backend.host },
  }, reply => {
    response.writeHead(reply.statusCode, reply.headers)
    reply.pipe(response)
  })
  upstream.on('error', () => {
    if (response.headersSent) return response.destroy()
    response.writeHead(503, { 'Content-Type': 'application/json' })
    response.end('{"ok":false,"code":"BACKEND_UNAVAILABLE","value":null}')
  })
  response.on('close', () => upstream.destroy())
  request.pipe(upstream)
}

config.server.enhanceMiddleware = middleware => (request, response, next) =>
  request.url.startsWith('/api/') ? forward(request, response) : middleware(request, response, next)

module.exports = config
