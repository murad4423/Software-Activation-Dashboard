import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Developer-only: the dashboard with a fake signed-in admin, fake Firestore rows and fake admin answers, to check the
// layout (phone and PC) without the real login. Run: npx vite --config vite.mock.config.js
// Never used by `npm run build` (Netlify), which reads vite.config.js.
const mock = (f) => fileURLToPath(new URL(`./devmock/${f}`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^firebase\/app$/, replacement: mock('firebase-app.js') },
      { find: /^firebase\/auth$/, replacement: mock('firebase-auth.js') },
      { find: /^firebase\/firestore$/, replacement: mock('firebase-firestore.js') },
    ],
  },
  server: { port: 5175, strictPort: true },
});
