import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import telegramSendHandler from './api/telegram-send.js'
import keyHealthHandler from './api/key-health.js'

function localServerlessApiPlugin() {
  const middleware = (req, res, next) => {
    if (req.url && req.url.startsWith('/api/telegram-send')) {
      telegramSendHandler(req, res)
      return
    }
    if (req.url && req.url.startsWith('/api/key-health')) {
      keyHealthHandler(req, res)
      return
    }
    next()
  }
  return {
    name: 'local-serverless-api',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    }
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  if (env.VITE_GEMINI_KEYS && !process.env.VITE_GEMINI_KEYS) {
    process.env.VITE_GEMINI_KEYS = env.VITE_GEMINI_KEYS
  }
  if (env.VITE_SUPABASE_URL && !process.env.VITE_SUPABASE_URL) {
    process.env.VITE_SUPABASE_URL = env.VITE_SUPABASE_URL
  }
  if (env.VITE_SUPABASE_ANON_KEY && !process.env.VITE_SUPABASE_ANON_KEY) {
    process.env.VITE_SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY
  }
  return {
    plugins: [react(), localServerlessApiPlugin()],
    server: {
      host: '0.0.0.0',
      port: 5173,
    },
  }
})
