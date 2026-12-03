// import { defineConfig } from 'vite'
// import react from '@vitejs/plugin-react'
// import { VitePWA } from 'vite-plugin-pwa'

// export default defineConfig({
//   plugins: [
//     react(),
//     VitePWA({
//       registerType: 'autoUpdate',
//       devOptions: { enabled: true },
//       includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
//       manifest: {
//         name: 'Mothys Inventory',
//         short_name: 'Mothys',
//         description: 'Mothys Inventory Management',
//         start_url: '/',
//         scope: '/',
//         display: 'standalone',
//         background_color: '#ffffff',
//         theme_color: '#0f172a',
//         icons: [
//           { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
//           { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
//           { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
//         ]
//       },
//       workbox: {
//         navigateFallback: '/index.html',
//         // keep API calls out of the service worker (adjust if your API prefix differs)
//         navigateFallbackDenylist: [/^\/api/, /^\/auth/]
//       }
//     })
//   ]
// })






import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),

    VitePWA({
      registerType: 'autoUpdate',

      // Disable service worker during local development
      devOptions: {
        enabled: true
      },

      includeAssets: [
        'icons/icon-192.png',
        'icons/icon-512.png'
      ],

      manifest: {
  name: 'Mothys Application',
  short_name: 'Mothys',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: '#0f172a',

  icons: [
    {
      src: '/icons/icon-192.png',
      sizes: '192x192',
      type: 'image/png'
    },
    {
      src: '/icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png'
    },
    {
      src: '/icons/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable'
    }
  ]
},

      workbox: {
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api/, /^\/auth/]
      }
    })
  ]
})
