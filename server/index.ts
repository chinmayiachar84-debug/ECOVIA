import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { repository } from './db/repository.js';
import { apiRouter } from './routes/api.js';
import { initializeGeminiClient, testGeminiConnection } from './agents/geminiClient.js';

const projectEnvPath = path.resolve(process.cwd(), '.env');
const serverEnvPath = path.resolve(process.cwd(), 'server/.env');

dotenv.config({ path: serverEnvPath });
dotenv.config({ path: projectEnvPath });

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api', apiRouter);

// Serve built Vite client in production
const clientDistPath = path.resolve(process.cwd(), 'dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(path.join(clientDistPath, 'index.html'))) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

async function bootstrap() {
  await repository.ensureSeeded();
  const gemini = initializeGeminiClient();
  if (gemini.configured) {
    const check = await testGeminiConnection();
    if (check.ok) {
      console.log(`[Gemini] Live connection verified with ${check.model} in ${check.latencyMs}ms.`);
    } else {
      console.warn(`[Gemini] ${check.message}`);
    }
  } else {
    console.warn('[Gemini] GEMINI_API_KEY is missing. Live Gemini calls are disabled.');
  }
  app.listen(PORT, () => {
    console.log(`[BODYVERSE AI] Server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[BODYVERSE AI] Fatal startup error:', err);
  process.exit(1);
});
