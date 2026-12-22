import { readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// No `npm run dev`, /api/contato roda o mesmo código da Vercel. Sem SMTP_PASS, o e-mail só aparece no terminal.
const contatoLocal: Plugin = {
  name: 'api-contato-local',
  configureServer(server) {
    server.middlewares.use('/api/contato', async (req, res) => {
      const { processar } = await server.ssrLoadModule('/api/contato.mjs')
      let bruto = ''
      for await (const parte of req) bruto += parte
      const tipo = String(req.headers['content-type'] || '')
      const body = tipo.includes('json') ? JSON.parse(bruto || '{}') : Object.fromEntries(new URLSearchParams(bruto))
      const resposta = Object.assign(res, {
        status(codigo: number) { res.statusCode = codigo; return resposta },
        json(corpo: unknown) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(corpo)); return resposta },
      })
      const terminal = { sendMail: async (m: { text: string }) => console.log('[contato] e-mail que seria enviado:\n' + m.text) }
      await processar(Object.assign(req, { body }), resposta, process.env.SMTP_PASS ? undefined : terminal)
    })
  },
}

export default defineConfig({
  plugins: [react(), contatoLocal],
  assetsInclude: ['**/*.mp4'],
  // cada pasta em artigos/ é uma página: /artigos/<pasta>/
  build: { rollupOptions: { input: ['index.html', ...readdirSync('artigos').map((nome) => `artigos/${nome}/index.html`)] } },
})
