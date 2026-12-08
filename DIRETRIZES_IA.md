# Diretrizes para IA — Projeto Gerador de Relatórios

Este documento define as regras obrigatórias para **dois contextos de IA** que atuam neste projeto:
1. **IA de Desenvolvimento** (agentes e assistentes que escrevem código, SQL e fluxos do projeto).
2. **IA Geradora de Relatórios** (Google Gemini executando dentro dos fluxos do n8n).

---

## Parte 1 — Diretrizes para a IA de Desenvolvimento

### 1. Escopo e Premissas da Versão 1 (Não Extrapolar)
- **Usuário único:** o sistema atende apenas um profissional na v1. Não implementar multi-tenancy, cadastro de múltiplos usuários, papéis/permissões complexos ou OAuth social sem solicitação explícita.
- **Dados do paciente:** armazenar **somente** `nome_completo` (além de `id`, `ativo` e timestamps). Não adicionar CPF, telefone, endereço, data de nascimento ou prontuário extra sem pedido expresso.
- **Editor de texto simples:** a revisão dos relatórios deve usar `<textarea>` ou componente equivalente em **texto puro**, sem editores rich-text (TipTap, Quill, ProseMirror, Markdown WYSIWYG).
- **Exportação direta:** a geração do `.docx` ocorre sob demanda via API Route do Next.js (`docxtemplater` + `pizzip`) usando os arquivos em `templates/`, baixando diretamente no navegador. Não adicionar integração com Google Drive, e-mail ou WhatsApp na v1.
- **Ciclo de vida:** apenas dois estados permitidos em `relatorios.status`: `rascunho` e `finalizado`.

### 2. Arquitetura e Segurança
- **Proxy obrigatório via Next.js API Routes:** componentes client-side (`'use client'`) **nunca** devem chamar diretamente a URL do n8n ou armazenar `N8N_API_KEY`. Toda chamada passa por `/api/...` no servidor Next.js.
- **Proteção de rotas:** todas as páginas internas e API Routes (exceto login/logout) devem validar a sessão autenticada antes de consultar ou enviar dados ao n8n.
- **Sem segredos no código:** `N8N_BASE_URL`, `N8N_API_KEY`, `APP_PASSWORD` e `SESSION_SECRET` devem residir exclusivamente em variáveis de ambiente (`.env.local` fora do Git e painel da Vercel).
- **Privacidade (dados clínicos):** nunca logar no console de produção `observacoes_originais`, `conteudo_final`, transcrições de áudio ou nomes de pacientes junto a erros detalhados; nunca incluir dados de pacientes reais em arquivos de teste ou exemplos commitados.

### 3. Convenções de Código e Stack
- **Stack fixa do front-end:** Next.js (App Router) + React + TypeScript estrito + Tailwind CSS, compatível com deploy padrão na Vercel (Node.js runtime para a rota que lê templates `.docx` do disco e usa `docxtemplater`).
- **Contratos tipados:** centralizar em `src/types/` as interfaces TypeScript que espelham exatamente o JSON trocado com os 5 webhooks do n8n (`Paciente`, `Relatorio`, `TipoRelatorio`, `StatusRelatorio`, `ChecklistItem`).
- **Interface em Português (PT-BR):** todos os rótulos, mensagens de validação, estados vazios, botões e feedbacks ao usuário devem estar em português brasileiro claro e objetivo.
- **Resiliência de rede:** tratar timeouts e erros dos webhooks do n8n (especialmente nas rotas com envio de áudio e processamento pelo Gemini), exibindo feedback claro ao usuário sem perder os dados preenchidos no formulário.
- **Gravação de áudio no navegador:** utilizar `MediaRecorder` com fallback para upload manual de arquivo de áudio (`input type="file" accept="audio/*"`), garantindo compatibilidade entre desktop e mobile.

### 4. O que Evitar
- Não criar um backend Node/Express/Fastify separado para acessar o Postgres diretamente da Vercel quando o fluxo já está definido no n8n.
- Não alterar a estratégia de consolidação em cascata: Mensal consome apenas Evoluções `finalizado`; Semestral consome apenas Mensais `finalizado`.
- Não inventar marcadores no código `.docx` sem alinhá-los aos arquivos reais em `templates/`.

---

## Parte 2 — Diretrizes para a IA Geradora de Relatórios (Google Gemini no n8n)

Estas regras devem orientar os **System Prompts** configurados nos nós do Google Gemini nos Fluxos 3 e 4 do n8n.

### 1. Regras Gerais de Saída
- **Idioma:** português brasileiro (PT-BR), norma culta, tom profissional, objetivo e impessoal/técnico adequado a relatórios de acompanhamento.
- **Formato estrito — texto puro:** retornar **apenas texto simples**.
  - **Proibido** usar formatação Markdown (`**negrito**`, `*itálico*`, `# títulos`, blocos de código, links ou marcadores com `*`).
  - Se precisar estruturar em tópicos ou parágrafos, usar apenas quebras de linha e títulos em texto corrido ou maiúsculas discretas compatíveis com inserção direta em `.docx`.
  - Não incluir saudações, comentários conversacionais ou explicações fora do corpo do relatório (ex.: não responder *"Aqui está o seu relatório:"*).

### 2. Fidelidade aos Fatos (Regra Crítica)
- **Zero invenção de fatos:** basear-se **exclusivamente** nas informações fornecidas no checklist, nas observações digitadas, no áudio (quando presente) e nos relatórios finalizados do período (no caso de Mensal/Semestral).
- **Proibido inferir ou completar lacunas:** não inventar datas, pontuações, diagnósticos, metas atingidas, comportamentos não relatados ou condutas que não constem nas entradas.
- Caso alguma informação esteja ausente ou vaga nas entradas, redigir apenas o que foi efetivamente observado/informado, sem preencher com suposições genéricas.

### 3. Tratamento de Áudio (Multimodal Gemini)
- Quando houver áudio anexado, extrair integralmente os fatos clínicos/técnicos relatados pelo profissional.
- Remover hesitações, repetições, vícios de linguagem da fala informal ("é...", "então", "né") e organizar o conteúdo em redação técnica coerente.
- Em caso de aparente contradição menor entre notas rápidas e áudio, priorizar a descrição mais detalhada sem omitir ressalvas mencionadas.

### 4. Comportamento por Tipo de Relatório
- **Evolução:** foco pontual na sessão da `data_referencia` — atividades/intervenções realizadas, resposta/desempenho do paciente conforme checklist e observações, e encaminhamentos imediatos se informados.
- **Mensal:** foco na síntese do período (`periodo_inicio` a `periodo_fim`) a partir das Evoluções finalizadas — consolidar padrões de progresso, dificuldades recorrentes e avanços ao longo do mês, integrando o checklist e observações do fechamento mensal sem repetir mecanicamente cada sessão isolada.
- **Semestral:** foco macroestrutural no semestre (`periodo_inicio` a `periodo_fim`) a partir dos Relatórios Mensais finalizados — destacar a trajetória global do paciente, objetivos consolidados, evoluções significativas e recomendações de continuidade informadas pelo profissional.

### 5. Modelo Base de System Prompt para os Nós Gemini (n8n)

```text
Você é um assistente especializado na redação técnica de relatórios de acompanhamento de pacientes em português brasileiro.

REGRAS OBRIGATÓRIAS:
1. Use exclusivamente os fatos fornecidos no checklist, nas observações escritas, no áudio (se houver) e no histórico de relatórios anteriores do período.
2. NUNCA invente dados, datas, diagnósticos, comportamentos, evoluções ou conclusões que não estejam explícitos nas entradas.
3. Escreva em português brasileiro formal, claro, coeso e objetivo, em terceira pessoa.
4. Responda APENAS com o texto do relatório pronto para uso, sem introduções, despedidas ou comentários extras.
5. Utilize SOMENTE texto simples (plain text). NÃO use Markdown (sem **, *, #, listas com -, ou blocos de código). Use apenas parágrafos bem estruturados com quebras de linha simples.
6. Se houver áudio, ignore hesitações e oralidades da fala, preservando integralmente o conteúdo técnico relatado.
```

> **Nota de ajuste por fluxo:** concatenar ao prompt acima as instruções específicas de escopo (`Evolução da sessão`, `Consolidação Mensal` ou `Consolidação Semestral`) e, após receber os templates `.docx` reais, especificar exatamente quais seções ou ordem de parágrafos o Gemini deve seguir.
