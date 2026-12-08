"use client";

import { Download, X } from "lucide-react";
import { Evolucao } from "@/types/evolucao";

interface MonthPreviewModalProps {
  aberto: boolean;
  onFechar: () => void;
  pacienteNome: string;
  mesReferencia: string;
  evolucoes: Evolucao[];
  exportando: boolean;
  onExportarDocx: () => void;
}

function formatarDataBr(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function MonthPreviewModal({
  aberto,
  onFechar,
  pacienteNome,
  mesReferencia,
  evolucoes,
  exportando,
  onExportarDocx,
}: MonthPreviewModalProps) {
  if (!aberto) return null;

  const ordenadas = [...evolucoes].sort((a, b) =>
    a.data_referencia.localeCompare(b.data_referencia)
  );

  const paginas: Evolucao[][] = [];
  for (let i = 0; i < ordenadas.length; i += 4) {
    paginas.push(ordenadas.slice(i, i + 4));
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-100 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Barra do Modal */}
        <div className="bg-white px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-equitar-navy">
              Pré-visualização da Ficha Mensal ({ordenadas.length}{" "}
              {ordenadas.length === 1 ? "evolução" : "evoluções"})
            </h2>
            <p className="text-xs text-slate-500">
              Agrupamento automático em 4 evoluções por página · Mês {mesReferencia}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={exportando || ordenadas.length === 0}
              onClick={onExportarDocx}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium bg-equitar-teal text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {exportando ? "Gerando .docx..." : "Baixar .docx"}
            </button>
            <button
              type="button"
              onClick={onFechar}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
              aria-label="Fechar pré-visualização"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Folhas simuladas */}
        <div className="overflow-y-auto p-6 space-y-8">
          {paginas.length === 0 ? (
            <div className="bg-white rounded-xl p-10 text-center text-slate-500 border border-slate-200">
              Nenhuma evolução selecionada para o mês {mesReferencia}.
            </div>
          ) : (
            paginas.map((grupo, idx) => (
              <div
                key={idx}
                className="bg-white mx-auto max-w-[740px] shadow-md border border-slate-200 px-10 py-9 flex flex-col justify-between min-h-[840px]"
              >
                <div>
                  {/* Cabeçalho com logo */}
                  <div className="flex flex-col items-center mb-6">
                    <img
                      src="/logo-equitar.png"
                      alt="Equitar Therapies"
                      className="h-24 w-auto object-contain mb-4"
                    />
                    <h3 className="text-lg font-bold text-equitar-navy underline underline-offset-4">
                      Evolução de Hipoterapia
                    </h3>
                  </div>

                  {/* Paciente */}
                  <div className="border-b border-slate-700 pb-1.5 mb-7 text-sm">
                    <span className="font-bold text-slate-900">Paciente: </span>
                    <span className="text-slate-900">{pacienteNome}</span>
                  </div>

                  {/* Até 4 blocos de evolução */}
                  <div className="space-y-6">
                    {grupo.map((ev) => (
                      <div
                        key={ev.id}
                        className="border-b border-slate-200 pb-4 last:border-b-slate-300"
                      >
                        <p className="text-sm font-semibold text-equitar-navy mb-1.5">
                          Data: {formatarDataBr(ev.data_referencia)}
                          {ev.status === "rascunho" && (
                            <span className="ml-2 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Rascunho
                            </span>
                          )}
                        </p>
                        <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-line">
                          {ev.conteudo_final || "(Sem conteúdo)"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rodapé idêntico ao print enviado */}
                <footer className="mt-10 pt-4 border-t-2 border-dashed border-equitar-teal">
                  <div className="grid grid-cols-3 gap-4 text-xs text-slate-700">
                    <div className="space-y-0.5">
                      <p>(21) 3204-9876</p>
                      <p>contato@equitar-br.com.br</p>
                      <p>equitartherapies.com</p>
                    </div>
                    <div className="space-y-0.5">
                      <p>Equitar Therapies</p>
                      <p>@equitartherapies</p>
                    </div>
                    <div className="space-y-0.5">
                      <p>Unidades:</p>
                      <p>. Lagoa &nbsp;&nbsp;&nbsp; . Barra da Tijuca</p>
                      <p>. Gávea</p>
                    </div>
                  </div>
                </footer>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
