import type { Plugin } from 'vite';

/** Answers /api/ai during `npm run dev`, as Vercel does in production. */
export function localAi(env: Record<string, string>): Plugin {
  return {
    name: 'local-ai',
    apply: 'serve',
    configureServer(server) {
      for (const [name, value] of Object.entries(env)) {
        if (/GEMINI|FIREBASE_PROJECT_ID/.test(name)) process.env[name] ??= value;
      }
      server.middlewares.use('/api/ai', async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const { default: ai } = await server.ssrLoadModule('/api/ai.ts');
        const answer: Response = await ai.fetch(
          new Request('http://localhost/api/ai', {
            method: req.method,
            headers: { authorization: req.headers.authorization ?? '' },
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          })
        );
        res.statusCode = answer.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(await answer.text());
      });
    },
  };
}
