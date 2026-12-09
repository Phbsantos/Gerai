# Especificação do Sistema — Gerador de Relatórios de Pacientes

## 1. Visão Geral e Objetivo

Sistema web para criação, geração assistida por IA, revisão e exportação de relatórios de acompanhamento de pacientes em três modalidades:

- **Evolução:** registro individual por atendimento/sessão.
- **Mensal:** consolidação das evoluções finalizadas no mês + insumos adicionais do profissional.
- **Semestral:** consolidação dos relatórios mensais finalizados no semestre + insumos adicionais do profissional.

Os relatórios são preenchidos de forma individual, porém **se alimentam em cascata** (Evolução → Mensal → Semestral), permitindo reduzir trabalho repetitivo enquanto mantém controle total de revisão manual antes da exportação em `.docx`.

---

## 2. Stack Tecnológica e Infraestrutura

| Camada | Tecnologia | Hospedagem / Local |
| :--- | :--- | :--- |
| **Front-end + BFF (Proxy)** | Next.js (App Router), React, TypeScript, Tailwind CSS | Netlify |
| **Orquestração e Backend** | n8n (Webhooks + fluxos) | VPS (Docker já existente) |
| **Banco de Dados** | PostgreSQL | VPS (instância já existente) |
| **Inteligência Artificial** | Google Gemini (multimodal: texto + áudio nativo) | Integrado via n8n |
| **Exportação `.docx`** | `docxtemplater` + `pizzip` (API Route Next.js) | Netlify (download no navegador) |

---

## 3. Arquitetura e Fluxo de Dados

```text
[Navegador do Usuário]
        │  (HTTPS + Sessão autenticada)
        ▼
[Next.js App Router + API Routes (Netlify)]
        │  - Autenticação do usuário único
        │  - Proxy seguro para o n8n (injeta x-api-key no servidor, evita CORS)
        │  - Preenchimento dos templates .docx e entrega para download
        ▼  (HTTPS + Header x-api-key)
[n8n (Docker na VPS)]
        ├──► [PostgreSQL (VPS)]  (CRUD de pacientes, histórico e rascunhos)
        └──► [Google Gemini API] (processamento de áudio + texto + histórico)
```

### Decisões arquiteturais principais
- O navegador **nunca** chama webhooks do n8n diretamente. Toda comunicação passa pelas *API Routes* do Next.js na Netlify.
- O n8n centraliza as regras de acesso ao PostgreSQL e a orquestração de prompts/áudio com o Google Gemini.
- A exportação `.docx` ocorre sob demanda via API Route do Next.js, preenchendo os templates locais armazenados no repositório (`templates/`) e devolvendo o arquivo binário diretamente para download no navegador.

---

## 4. Requisitos Funcionais

### RF01 — Autenticação (v1 — Usuário Único)
- Acesso restrito a um único profissional nessa primeira versão.
- Tela de login simples no front-end protegida por senha/sessão configurada via variáveis de ambiente na Netlify (cookie `HttpOnly`, `Secure`).

### RF02 — Gestão de Pacientes
- Cadastrar paciente informando apenas `nome_completo`.
- Listar e buscar pacientes ativos.
- Editar `nome_completo` ou arquivar (`ativo = false`).

### RF03 — Criação e Entrada de Dados dos Relatórios
- Seleção de paciente e tipo de relatório (`evolucao`, `mensal` ou `semestral`).
- Definição de `data_referencia` (sessão ou mês/semestre de referência) e, para Mensal/Semestral, `periodo_inicio` e `periodo_fim`.
- Formulário de entrada composto por:
  - **Checklist:** marcação estruturada de itens configurados por tipo de relatório.
  - **Observações:** campo de texto livre com notas do profissional.
  - **Áudio (opcional):** gravação direta no navegador ou upload de arquivo de áudio.
- Envio dos insumos ao n8n para geração do rascunho inicial via Google Gemini.

### RF04 — Consolidação em Cascata com IA
- **Evolução:** Gemini recebe checklist + observações + áudio (se enviado) e gera um rascunho em texto simples.
- **Mensal:** n8n consulta todas as **Evoluções com status `finalizado`** do paciente no intervalo (`periodo_inicio` a `periodo_fim`), combina com checklist/observações/áudio enviados e solicita ao Gemini o rascunho consolidado.
- **Semestral:** n8n consulta todos os **Mensais com status `finalizado`** do paciente no intervalo (`periodo_inicio` a `periodo_fim`), combina com checklist/observações/áudio enviados e solicita ao Gemini o rascunho consolidado.

### RF05 — Revisão, Ajustes e Ciclo de Vida
- O texto retornado pela IA é salvo inicialmente com status `rascunho`.
- Tela de revisão com editor em **texto simples** (sem formatação rica / rich-text).
- O usuário pode editar livremente o conteúdo, salvar alterações mantendo como `rascunho`, ou marcar como `finalizado` (registrando `finalized_at`).
- Apenas relatórios `finalizado` entram automaticamente como base na consolidação de nível superior (Mensal / Semestral), salvo ajuste futuro explícito.

### RF06 — Exportação em `.docx`
- Uso de **2 arquivos de template padrão**:
  - `templates/evolucao.docx` (para relatórios do tipo `evolucao`)
  - `templates/mensal_semestral.docx` (compartilhado para `mensal` e `semestral`)
- Preenchimento dos marcadores preservando 100% da formatação original do documento Word e download direto no navegador.

---

## 5. Requisitos Não Funcionais e Segurança (LGPD)

- **Tráfego criptografado:** VPS com n8n acessível exclusivamente via HTTPS (reverse proxy com TLS válido).
- **Autenticação entre serviços:** todos os webhooks do n8n validam o cabeçalho `x-api-key` com segredo forte compartilhado apenas entre Netlify (server-side) e n8n.
- **Proteção de dados sensíveis:** dados de saúde de pacientes não devem ser expostos em logs públicos, URLs (query strings com dados clínicos) ou repositório Git.
- **Descarte de áudio:** arquivos de áudio enviados servem apenas para processamento imediato pelo Gemini no fluxo do n8n, não sendo armazenados permanentemente no banco ou disco após a resposta.
- **Minimização de dados:** cadastro de paciente armazena apenas o `nome_completo` na v1.

---

## 6. Modelagem do Banco de Dados (PostgreSQL)

As tabelas serão criadas do zero no PostgreSQL da VPS.

```sql
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Tabela de pacientes (v1: apenas nome completo)
CREATE TABLE pacientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_completo TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabela principal de relatórios
CREATE TABLE relatorios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
  tipo TEXT NOT NULL CHECK (tipo IN ('evolucao', 'mensal', 'semestral')),
  status TEXT NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho', 'finalizado')),
  data_referencia DATE NOT NULL,
  periodo_inicio DATE,
  periodo_fim DATE,
  checklist_respostas JSONB NOT NULL DEFAULT '{}'::jsonb,
  observacoes_originais TEXT,
  conteudo_final TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalized_at TIMESTAMPTZ
);

-- Tabela opcional/recomendada para gerenciar itens do checklist sem alterar código
CREATE TABLE checklist_itens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_relatorio TEXT NOT NULL CHECK (tipo_relatorio IN ('evolucao', 'mensal', 'semestral')),
  label TEXT NOT NULL,
  ordem INT NOT NULL DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para consultas por paciente, tipo, status e intervalo
CREATE INDEX idx_pacientes_ativo_nome ON pacientes (ativo, nome_completo);
CREATE INDEX idx_relatorios_paciente_tipo_status_data
  ON relatorios (paciente_id, tipo, status, data_referencia DESC);
CREATE INDEX idx_relatorios_periodo
  ON relatorios (paciente_id, tipo, periodo_inicio, periodo_fim);
CREATE INDEX idx_checklist_tipo_ordem
  ON checklist_itens (tipo_relatorio, ativo, ordem);
```

> **Observação sobre `conteudo_final`:** definido inicialmente como `TEXT` para atender relatórios em texto simples com bloco principal único. Caso algum dos templates `.docx` possua múltiplas seções independentes a serem preenchidas separadamente, este campo pode ser migrado para `JSONB` (mantendo um objeto `{ secao: texto }`).

---

## 7. Especificação dos 5 Fluxos do n8n

Todos os fluxos iniciam com um nó **Webhook** configurado com autenticação **Header Auth (`x-api-key`)** e retornam via **Respond to Webhook**.

### Fluxo 1 — Pacientes (CRUD)
- **Endpoints:** `GET /pacientes`, `POST /pacientes`, `PATCH /pacientes`
- **Entradas:**
  - `GET`: query opcional `busca` e `ativo` (`true`/`false`).
  - `POST`: `{ "nome_completo": "..." }`.
  - `PATCH`: `{ "id": "uuid", "nome_completo": "...", "ativo": true|false }`.
- **Nós no n8n:** `Webhook` → `Switch (método HTTP)` → `Postgres (SELECT / INSERT / UPDATE)` → `Respond to Webhook`.
- **Retorno esperado (JSON):** objeto ou lista de pacientes (`id`, `nome_completo`, `ativo`, `created_at`, `updated_at`).

### Fluxo 2 — Consultar Relatórios
- **Endpoint:** `GET /relatorios`
- **Entradas (query):** `id` (opcional, para abrir 1 relatório específico), `paciente_id`, `tipo`, `status`.
- **Nós no n8n:** `Webhook` → `Postgres (SELECT com JOIN em pacientes para trazer nome_completo)` → `Respond to Webhook`.
- **Retorno esperado (JSON):** lista de relatórios ou registro único com todos os campos de `relatorios` + `nome_completo` do paciente.

### Fluxo 3 — Gerar Rascunho de Evolução (com Google Gemini)
- **Endpoint:** `POST /relatorios/gerar-evolucao` (`multipart/form-data`)
- **Entradas:**
  - `paciente_id` (UUID)
  - `data_referencia` (`YYYY-MM-DD`)
  - `checklist` (string JSON)
  - `observacoes` (texto)
  - `audio` (arquivo binário opcional, ex.: `.webm`, `.mp3`, `.wav`, `.m4a`)
- **Nós no n8n:**
  1. `Webhook` (habilitado para receber dados binários).
  2. `Postgres`: busca `nome_completo` em `pacientes` pelo `paciente_id`.
  3. `IF`: verifica se existe arquivo binário no campo `audio`.
     - **True:** envia áudio binário + checklist + observações + system prompt de Evolução para o nó **Google Gemini**.
     - **False:** envia checklist + observações + system prompt de Evolução para o nó **Google Gemini**.
  4. `Postgres (INSERT)`: grava em `relatorios` com `tipo = 'evolucao'`, `status = 'rascunho'` e `conteudo_final` = texto gerado pelo Gemini.
  5. `Respond to Webhook`: retorna o registro recém-criado em JSON (`201`).

### Fluxo 4 — Gerar Rascunho Mensal / Semestral (com Google Gemini + Histórico)
- **Endpoint:** `POST /relatorios/gerar-consolidado` (`multipart/form-data`)
- **Entradas:**
  - `paciente_id` (UUID)
  - `tipo` (`'mensal'` ou `'semestral'`)
  - `data_referencia` (`YYYY-MM-DD`)
  - `periodo_inicio` (`YYYY-MM-DD`)
  - `periodo_fim` (`YYYY-MM-DD`)
  - `checklist` (string JSON)
  - `observacoes` (texto)
  - `audio` (arquivo binário opcional)
- **Nós no n8n:**
  1. `Webhook` (habilitado para dados binários).
  2. `Postgres`: busca `nome_completo` do paciente.
  3. `Postgres`: busca relatórios de base **finalizados** no intervalo `[periodo_inicio, periodo_fim]`:
     - Se `tipo = 'mensal'` → `SELECT ... WHERE paciente_id = $1 AND tipo = 'evolucao' AND status = 'finalizado' AND data_referencia BETWEEN $2 AND $3 ORDER BY data_referencia ASC`.
     - Se `tipo = 'semestral'` → `SELECT ... WHERE paciente_id = $1 AND tipo = 'mensal' AND status = 'finalizado' AND data_referencia BETWEEN $2 AND $3 ORDER BY data_referencia ASC`.
  4. `Code` (JavaScript): formata a lista de relatórios anteriores em um bloco cronológico legível e sinaliza caso não haja registros prévios no período.
  5. `IF (tem áudio?)` → envia contexto histórico + checklist + observações + (áudio opcional) + system prompt específico (`mensal` ou `semestral`) ao **Google Gemini**.
  6. `Postgres (INSERT)`: salva em `relatorios` com `status = 'rascunho'` e `conteudo_final` = texto gerado.
  7. `Respond to Webhook`: retorna o rascunho criado em JSON (`201`).

### Fluxo 5 — Salvar Ajustes / Finalizar Relatório
- **Endpoint:** `PATCH /relatorios/atualizar` (`application/json`)
- **Entradas:**
  - `id` (UUID do relatório)
  - `conteudo_final` (texto simples revisado)
  - `status` (`'rascunho'` ou `'finalizado'`)
- **Nós no n8n:**
  1. `Webhook`
  2. `Postgres (UPDATE)`: atualiza `conteudo_final`, `status`, `updated_at = NOW()` e define `finalized_at = CASE WHEN $3 = 'finalizado' THEN COALESCE(finalized_at, NOW()) ELSE NULL END`.
  3. `Respond to Webhook`: retorna o relatório atualizado em JSON (`200`).

---

## 8. Templates `.docx` e Variáveis de Ambiente

### Estrutura dos templates no projeto Next.js
```text
templates/
├── evolucao.docx
└── mensal_semestral.docx
```
Os documentos Word devem conter marcadores simples compatíveis com `docxtemplater`, por exemplo:
- `{nome_paciente}`
- `{data_referencia}`
- `{periodo}` (usado no Mensal/Semestral)
- `{conteudo}`

*(Os nomes exatos dos marcadores serão confirmados após inspeção dos arquivos `.docx` originais.)*

### Variáveis de Ambiente esperadas (Netlify — Server-side)
- `N8N_BASE_URL` — URL HTTPS base dos webhooks do n8n na VPS.
- `N8N_API_KEY` — Segredo enviado no cabeçalho `x-api-key`.
- `APP_PASSWORD` — Senha de acesso do usuário único na v1.
- `SESSION_SECRET` — Chave para assinatura do cookie de sessão no Next.js.

---

## 9. Pendências para a Próxima Etapa (Implementação)

Antes de codificar o front-end e importar os fluxos no n8n, falta apenas definir:
1. **Modelos `.docx` reais:** disponibilizar `evolucao.docx` e `mensal_semestral.docx` (ou listar seus campos/cabeçalhos) para mapear todos os marcadores exatos e validar se `conteudo_final` será texto único ou múltiplas seções.
2. **Itens de Checklist:** listar os itens padrão de checklist para cada um dos 3 tipos de relatório (Evolução, Mensal e Semestral).
