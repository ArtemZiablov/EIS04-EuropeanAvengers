import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocket, WebSocketServer } from 'ws'

const PORT = Number(process.env.PORT ?? 8787)
const DIST = fileURLToPath(new URL('./dist/', import.meta.url))

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost')
    const relative = decodeURIComponent(pathname)
    const target = join(DIST, relative.endsWith('/') ? `${relative}index.html` : relative)
    if (!target.startsWith(DIST)) {
      res.writeHead(403).end('Forbidden')
      return
    }
    const body = await readFile(target)
    res.writeHead(200, { 'Content-Type': TYPES[extname(target)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('Not found')
  }
})

const relay = new WebSocketServer({ server, path: '/relay' })

relay.on('connection', (socket) => {
  socket.on('message', (data, isBinary) => {
    for (const client of relay.clients) {
      if (client !== socket && client.readyState === WebSocket.OPEN) {
        client.send(data, { binary: isBinary })
      }
    }
  })
})

server.listen(PORT, () => console.log(`http://localhost:${PORT}`))