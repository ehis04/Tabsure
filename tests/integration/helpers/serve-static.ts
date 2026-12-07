import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
}

export interface ServedStatic {
  server: Server
  url: string
}

/**
 * Serves a directory with SPA fallback: real files (and only files — no
 * directory listings, no `..` traversal) are served; unknown routes get the
 * shell. Used for the fixture gate and the fixture pages.
 */
export async function serveStatic(dir: string, shell = 'index.html'): Promise<ServedStatic> {
  const root = resolve(dir)
  const shellPath = join(root, shell)
  if (!existsSync(shellPath)) {
    throw new Error(`serving target missing: ${shellPath} — run pnpm build first`)
  }
  const shellContent = readFileSync(shellPath)
  return new Promise((accept) => {
    const server = createServer((req, res) => {
      const withoutQuery = (req.url ?? '/').split('?')[0] ?? '/'
      const candidate = resolve(root, `.${decodeURIComponent(withoutQuery)}`)
      const inside =
        isAbsolute(candidate) &&
        (candidate === root || relative(root, candidate).startsWith('..') === false)
      if (inside) {
        let stat: ReturnType<typeof statSync> | undefined
        try {
          stat = statSync(candidate)
        } catch {
          stat = undefined
        }
        if (stat?.isFile() === true) {
          res.writeHead(200, {
            'content-type': MIME[extname(candidate)] ?? 'application/octet-stream',
          })
          res.end(readFileSync(candidate))
          return
        }
      }
      res.writeHead(200, { 'content-type': MIME['.html'] ?? 'text/html' })
      res.end(shellContent)
    })
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      accept({ server, url: `http://127.0.0.1:${port}` })
    })
  })
}
