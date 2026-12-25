import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({
 plugins:[react(),VitePWA({
  registerType:'autoUpdate',
  workbox:{
   // Always ask the running server for the newest HTML; only static shell HTML is cached.
   // Protected financial responses remain network-only.
   navigateFallback:null,
   globPatterns:['**/*.{js,css,png,webp,svg,woff2}'],globIgnores:['**/visual/three.module.min.js','**/visual/ribbon.js','**/visual/ribbon.png'],
   runtimeCaching:[
    {urlPattern:({request,url,sameOrigin})=>sameOrigin&&request.mode==='navigate'&&['/','/index.html','/overview','/transactions','/budgets','/loans','/goals','/investments','/simulator','/assistant','/insights','/family','/reports','/settings'].includes(url.pathname),handler:'NetworkFirst',options:{cacheName:'ww-shell-fresh-v3',networkTimeoutSeconds:3,cacheableResponse:{statuses:[200]},expiration:{maxEntries:16,maxAgeSeconds:86400}}},
    {urlPattern:({url})=>url.pathname==='/api/v1/dashboard',handler:'NetworkOnly'}
   ]
  },
  manifest:{name:'WealthWise AI',short_name:'WealthWise',theme_color:'#b5dcd8',background_color:'#f9f7e8',display:'standalone',icons:[{src:'/icon.png',sizes:'192x192',type:'image/png',purpose:'any maskable'}]}
 })],
 server:{port:5173,proxy:{'/api':'http://127.0.0.1:8080'}},
 build:{outDir:'../backend/target/generated-frontend/static',emptyOutDir:true,rollupOptions:{output:{manualChunks:{vendor:['react','react-dom','react-router-dom','@tanstack/react-query']}}}},
 test:{environment:'jsdom',include:['tests/**/*.test.tsx']}
})

