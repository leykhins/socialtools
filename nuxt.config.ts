import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: true },
  modules: ['@nuxtjs/supabase', '@vueuse/nuxt', 'shadcn-nuxt', 'motion-v/nuxt'],
  css: ['~/assets/css/main.css'],
  // Components are named by file, not folder (components/slide/CropMarks.vue is <CropMarks>).
  // shadcn-nuxt registers components/ui itself.
  components: ['app', 'slide', 'brand', 'builder', 'analytics'].map(dir => ({ path: `~/components/${dir}`, pathPrefix: false })),
  vite: { plugins: [tailwindcss()] },

  shadcn: { prefix: '', componentDir: '@/components/ui' },

  supabase: {
    types: '~~/shared/types/database.ts',
    redirectOptions: {
      login: '/login',
      callback: '/auth/confirm',
      exclude: ['/login', '/signup', '/auth/*'],
    },
  },

  runtimeConfig: {
    // Server-only. Phase 2 reads NUXT_AI_ANTHROPIC_API_KEY.
    ai: { provider: 'anthropic', anthropicApiKey: '' },
    // Phase 3. NUXT_SECRET_KEY encrypts saved tokens; the app credentials connect client accounts.
    secretKey: '',
    meta: { appId: '', appSecret: '', apiVersion: 'v25.0' },
    linkedin: { clientId: '', clientSecret: '', apiVersion: '202611', scopes: 'r_organization_social rw_organization_admin' },
  },

  // Daily account sync at 06:00 server time (Nitro task: server/tasks/analytics/sync.ts).
  nitro: {
    experimental: { tasks: true },
    scheduledTasks: { '0 6 * * *': ['analytics:sync'] },
  },

  app: {
    head: {
      title: 'socialtools',
      htmlAttrs: { lang: 'en-CA' },
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:ital,wght@0,400..900;1,400..900&display=swap',
        },
      ],
    },
  },
})
