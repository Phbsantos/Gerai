# Equitar Therapies — Gerador de Evoluções de Hipoterapia

Aplicação web em **Next.js (App Router + TypeScript + Tailwind CSS)** para registro rápido de evoluções de hipoterapia com:

- Cadastro local de pacientes (somente nome completo, armazenado no `localStorage` nesta primeira fase).
- Digitação por voz contínua em português (`pt-BR`) e edição em texto simples.
- Seleção de múltiplas datas no mês (com atalhos por dia da semana e preenchimento em sequência).
- Refinamento de texto via **n8n + Google Gemini** (com fallback automático para simulação local quando a variável de webhook não está definida).
- Pré-visualização mensal (4 evoluções por página no papel timbrado da Equitar) e exportação em `.docx`.

## Rodar localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.

## Variáveis de ambiente (Local e Netlify)

Configure as variáveis abaixo no arquivo `.env.local` (localmente) e em **Site configuration → Environment variables** no projeto da **Netlify**:

| Variável | Descrição | Obrigatória |
| :--- | :--- | :--- |
| `N8N_REFINAR_EVOLUCAO_URL` | URL do webhook do n8n (`https://38-72-132-152.sslip.io/webhook/relatorios/refinar-evolucao`) | Sim (para usar Gemini no n8n) |
| `N8N_API_KEY` | Token enviado no cabeçalho `x-api-key`, caso o Webhook do n8n exija `Header Auth` | Opcional |

## Fluxo do n8n

O arquivo importável do fluxo para o Google Gemini está em `n8n/fluxo-refinar-evolucao-gemini.json`.
