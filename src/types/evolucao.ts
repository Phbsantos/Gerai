export type StatusRelatorio = "rascunho" | "finalizado";

export interface Paciente {
  id: string;
  nome_completo: string;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Evolucao {
  id: string;
  paciente_id: string;
  tipo: "evolucao";
  status: StatusRelatorio;
  data_referencia: string; // YYYY-MM-DD
  conteudo_final: string;
  created_at: string;
  updated_at: string;
  finalized_at: string | null;
}

export interface ExportDocxPayload {
  pacienteNome: string;
  mesReferencia: string; // YYYY-MM
  evolucoes: Array<{
    data_referencia: string;
    conteudo_final: string;
  }>;
}
