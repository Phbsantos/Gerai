import { Evolucao, Paciente, StatusRelatorio } from "@/types/evolucao";

const PACIENTES_KEY = "equitar_pacientes_v1";
const EVOLUCOES_KEY = "equitar_evolucoes_v1";

function gerarId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getMesAtualPrefix(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  return `${ano}-${mes}`;
}

function criarDadosIniciais(): { pacientes: Paciente[]; evolucoes: Evolucao[] } {
  const agora = new Date().toISOString();
  const mesAtual = getMesAtualPrefix();

  const p1Id = "11111111-1111-4111-8111-111111111111";
  const p2Id = "22222222-2222-4222-8222-222222222222";

  const pacientes: Paciente[] = [
    {
      id: p1Id,
      nome_completo: "Lucas Mendes Ferreira",
      ativo: true,
      created_at: agora,
      updated_at: agora,
    },
    {
      id: p2Id,
      nome_completo: "Sofia Almeida Costa",
      ativo: true,
      created_at: agora,
      updated_at: agora,
    },
  ];

  const evolucoes: Evolucao[] = [
    {
      id: "aaaa1111-1111-4111-8111-111111111111",
      paciente_id: p1Id,
      tipo: "evolucao",
      status: "finalizado",
      data_referencia: `${mesAtual}-02`,
      conteudo_final:
        "Paciente compareceu à sessão de hipoterapia com boa disposição e aceitação inicial ao contato com o cavalo. Manteve alinhamento postural adequado ao passo em pista reta, realizando ajustes ativos de tronco durante mudanças de direção com mínimo apoio verbal. Demonstrou atenção sustentada nas atividades lúdicas propostas sobre o dorso, encerrando o atendimento de forma tranquila.",
      created_at: agora,
      updated_at: agora,
      finalized_at: agora,
    },
    {
      id: "aaaa2222-2222-4222-8222-222222222222",
      paciente_id: p1Id,
      tipo: "evolucao",
      status: "finalizado",
      data_referencia: `${mesAtual}-09`,
      conteudo_final:
        "Atendimento realizado em pista com foco em equilíbrio dinâmico e dissociação de cinturas. Paciente apresentou maior estabilidade pélvica durante percurso em zigue-zague ao passo e respondeu positivamente aos estímulos motores e cognitivos de alcance bilateral. Manteve boa interação com a equipe durante toda a sessão.",
      created_at: agora,
      updated_at: agora,
      finalized_at: agora,
    },
    {
      id: "aaaa3333-3333-4333-8333-333333333333",
      paciente_id: p1Id,
      tipo: "evolucao",
      status: "finalizado",
      data_referencia: `${mesAtual}-16`,
      conteudo_final:
        "Durante a sessão, trabalhou-se controle cervical, sustentação de tronco e coordenação visomotora com uso de argolas ao passo constante. O paciente executou os comandos com menor latência em relação aos atendimentos anteriores e demonstrou evolução na autorregulação após variações de ritmo.",
      created_at: agora,
      updated_at: agora,
      finalized_at: agora,
    },
    {
      id: "aaaa4444-4444-4444-8444-444444444444",
      paciente_id: p1Id,
      tipo: "evolucao",
      status: "rascunho",
      data_referencia: `${mesAtual}-23`,
      conteudo_final:
        "Paciente iniciou a sessão um pouco agitado, mas acalmou após os primeiros minutos ao passo. Conseguiu manter o tronco firme nas curvas e participou da atividade com bola.",
      created_at: agora,
      updated_at: agora,
      finalized_at: null,
    },
  ];

  return { pacientes, evolucoes };
}

function garantirSeed(): { pacientes: Paciente[]; evolucoes: Evolucao[] } {
  if (typeof window === "undefined") {
    return { pacientes: [], evolucoes: [] };
  }

  const rawPacientes = window.localStorage.getItem(PACIENTES_KEY);
  const rawEvolucoes = window.localStorage.getItem(EVOLUCOES_KEY);

  if (!rawPacientes || !rawEvolucoes) {
    const seed = criarDadosIniciais();
    window.localStorage.setItem(PACIENTES_KEY, JSON.stringify(seed.pacientes));
    window.localStorage.setItem(EVOLUCOES_KEY, JSON.stringify(seed.evolucoes));
    return seed;
  }

  try {
    return {
      pacientes: JSON.parse(rawPacientes) as Paciente[],
      evolucoes: JSON.parse(rawEvolucoes) as Evolucao[],
    };
  } catch {
    const seed = criarDadosIniciais();
    window.localStorage.setItem(PACIENTES_KEY, JSON.stringify(seed.pacientes));
    window.localStorage.setItem(EVOLUCOES_KEY, JSON.stringify(seed.evolucoes));
    return seed;
  }
}

export function loadPacientes(): Paciente[] {
  return garantirSeed().pacientes;
}

export function savePaciente(nomeCompleto: string): Paciente {
  const { pacientes } = garantirSeed();
  const agora = new Date().toISOString();
  const novo: Paciente = {
    id: gerarId(),
    nome_completo: nomeCompleto.trim(),
    ativo: true,
    created_at: agora,
    updated_at: agora,
  };
  const atualizados = [...pacientes, novo];
  window.localStorage.setItem(PACIENTES_KEY, JSON.stringify(atualizados));
  return novo;
}

export function updatePaciente(id: string, nomeCompleto: string): Paciente[] {
  const { pacientes } = garantirSeed();
  const agora = new Date().toISOString();
  const atualizados = pacientes.map((p) =>
    p.id === id
      ? { ...p, nome_completo: nomeCompleto.trim(), updated_at: agora }
      : p
  );
  window.localStorage.setItem(PACIENTES_KEY, JSON.stringify(atualizados));
  return atualizados;
}

export function archivePaciente(id: string): Paciente[] {
  const { pacientes } = garantirSeed();
  const agora = new Date().toISOString();
  const atualizados = pacientes.map((p) =>
    p.id === id ? { ...p, ativo: false, updated_at: agora } : p
  );
  window.localStorage.setItem(PACIENTES_KEY, JSON.stringify(atualizados));
  return atualizados;
}

export function loadEvolucoes(): Evolucao[] {
  return garantirSeed().evolucoes;
}

export function saveEvolucao(input: {
  id?: string;
  paciente_id: string;
  data_referencia: string;
  conteudo_final: string;
  status: StatusRelatorio;
}): { evolucoes: Evolucao[]; saved: Evolucao } {
  const { evolucoes } = garantirSeed();
  const agora = new Date().toISOString();

  if (input.id) {
    let updatedItem: Evolucao | null = null;
    const atualizadas = evolucoes.map((ev) => {
      if (ev.id !== input.id) return ev;
      updatedItem = {
        ...ev,
        data_referencia: input.data_referencia,
        conteudo_final: input.conteudo_final.trim(),
        status: input.status,
        updated_at: agora,
        finalized_at:
          input.status === "finalizado" ? ev.finalized_at ?? agora : null,
      };
      return updatedItem;
    });

    if (updatedItem) {
      window.localStorage.setItem(EVOLUCOES_KEY, JSON.stringify(atualizadas));
      return { evolucoes: atualizadas, saved: updatedItem };
    }
  }

  const nova: Evolucao = {
    id: gerarId(),
    paciente_id: input.paciente_id,
    tipo: "evolucao",
    status: input.status,
    data_referencia: input.data_referencia,
    conteudo_final: input.conteudo_final.trim(),
    created_at: agora,
    updated_at: agora,
    finalized_at: input.status === "finalizado" ? agora : null,
  };

  const atualizadas = [...evolucoes, nova];
  window.localStorage.setItem(EVOLUCOES_KEY, JSON.stringify(atualizadas));
  return { evolucoes: atualizadas, saved: nova };
}

export function saveMultipleEvolucoes(
  pacienteId: string,
  datasIso: string[]
): { evolucoes: Evolucao[]; criadas: Evolucao[]; ignoradas: number } {
  const { evolucoes } = garantirSeed();
  const agora = new Date().toISOString();

  const datasUnicasOrdenadas = Array.from(
    new Set(datasIso.map((d) => d.trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const datasExistentes = new Set(
    evolucoes
      .filter((ev) => ev.paciente_id === pacienteId)
      .map((ev) => ev.data_referencia)
  );

  const criadas: Evolucao[] = [];
  let ignoradas = 0;

  for (const data of datasUnicasOrdenadas) {
    if (datasExistentes.has(data)) {
      ignoradas += 1;
      continue;
    }

    datasExistentes.add(data);
    criadas.push({
      id: gerarId(),
      paciente_id: pacienteId,
      tipo: "evolucao",
      status: "rascunho",
      data_referencia: data,
      conteudo_final: "",
      created_at: agora,
      updated_at: agora,
      finalized_at: null,
    });
  }

  const atualizadas = [...evolucoes, ...criadas];
  window.localStorage.setItem(EVOLUCOES_KEY, JSON.stringify(atualizadas));
  return { evolucoes: atualizadas, criadas, ignoradas };
}

export function deleteEvolucao(id: string): Evolucao[] {
  const { evolucoes } = garantirSeed();
  const atualizadas = evolucoes.filter((ev) => ev.id !== id);
  window.localStorage.setItem(EVOLUCOES_KEY, JSON.stringify(atualizadas));
  return atualizadas;
}

export function resetDemoData(): {
  pacientes: Paciente[];
  evolucoes: Evolucao[];
} {
  const seed = criarDadosIniciais();
  window.localStorage.setItem(PACIENTES_KEY, JSON.stringify(seed.pacientes));
  window.localStorage.setItem(EVOLUCOES_KEY, JSON.stringify(seed.evolucoes));
  return seed;
}
