import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(ROOT, '../data/processed')
// File giả mà src/api/client.js đọc ở chế độ VITE_USE_MOCK=true
const MOCK_FILES = new Set(['provinces.geojson', 'wards_danang.geojson', 'pois.geojson', 'companies_danang.geojson'])

// Phục vụ /mock/<file>.geojson thẳng từ data/processed/ (dữ liệu của TV1) khi chạy `npm run dev`,
// để không phải chép ~9 MB vào public/mock/ và luôn khớp bản dữ liệu mới nhất.
// File cùng tên đặt trong public/mock/ vẫn được ưu tiên nếu có.
function mockFromProcessedData() {
  return {
    name: 'marlens-mock-from-processed-data',
    configureServer(server) {
      server.middlewares.use('/mock', (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0].replace(/^\/+/, ''))
        if (!MOCK_FILES.has(name)) return next()
        if (fs.existsSync(path.join(ROOT, 'public/mock', name))) return next()
        const file = path.join(DATA_DIR, name)
        if (!fs.existsSync(file)) return next()
        res.setHeader('Content-Type', 'application/geo+json; charset=utf-8')
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), mockFromProcessedData()],
})
