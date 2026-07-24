import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import redirectPlugin from 'vite-plugin-redirect';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(),
    // redirectPlugin({
    //   // 重定向规则
    //   // 可以添加更多规则
    // })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8003',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      }
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets'
  },
  css: {
    preprocessorOptions: {
      less: {
        javascriptEnabled: true,
        modifyVars: {
          '@primary-color': '#1890ff',
        },
      },
    },
  },
})


