"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Check, X } from "lucide-react";

interface MultiDateModalProps {
  aberto: boolean;
  onFechar: () => void;
  mesReferencia: string; // YYYY-MM
  datasExistentes: string[]; // YYYY-MM-DD
  onConfirm: (datasSelecionadas: string[]) => void;
}

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function formatarDiaMes(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}`;
}

export function MultiDateModal({
  aberto,
  onFechar,
  mesReferencia,
  datasExistentes,
  onConfirm,
}: MultiDateModalProps) {
  const [selecionadas, setSelecionadas] = useState<string[]>([]);

  useEffect(() => {
    if (aberto) {
      setSelecionadas([]);
    }
  }, [aberto, mesReferencia]);

  const { ano, mes, diasDoMes, offsetInicio, nomeMesFormatado } = useMemo(() => {
    const [anoStr, mesStr] = mesReferencia.split("-");
    const a = Number(anoStr) || new Date().getFullYear();
    const m = Number(mesStr) || new Date().getMonth() + 1;
    const totalDias = new Date(a, m, 0).getDate();
    const primeiroDiaSemana = new Date(a, m - 1, 1).getDay();

    const lista = Array.from({ length: totalDias }, (_, idx) => {
      const dia = idx + 1;
      const iso = `${String(a).padStart(4, "0")}-${String(m).padStart(
        2,
        "0"
      )}-${String(dia).padStart(2, "0")}`;
      const diaSemana = new Date(a, m - 1, dia).getDay();
      return { dia, iso, diaSemana };
    });

    const formatador = new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
    });
    const nome = formatador.format(new Date(a, m - 1, 1));

    return {
      ano: a,
      mes: m,
      diasDoMes: lista,
      offsetInicio: primeiroDiaSemana,
      nomeMesFormatado: nome.charAt(0).toUpperCase() + nome.slice(1),
    };
  }, [mesReferencia]);

  const conjuntoExistentes = useMemo(
    () => new Set(datasExistentes),
    [datasExistentes]
  );

  const conjuntoSelecionadas = useMemo(
    () => new Set(selecionadas),
    [selecionadas]
  );

  if (!aberto) return null;

  function toggleData(iso: string) {
    if (conjuntoExistentes.has(iso)) return;
    setSelecionadas((prev) =>
      prev.includes(iso)
        ? prev.filter((d) => d !== iso)
        : [...prev, iso].sort((a, b) => a.localeCompare(b))
    );
  }

  function toggleDiaSemana(diaSemanaIdx: number) {
    const disponiveisDoDia = diasDoMes
      .filter((d) => d.diaSemana === diaSemanaIdx && !conjuntoExistentes.has(d.iso))
      .map((d) => d.iso);

    if (disponiveisDoDia.length === 0) return;

    const todosJaMarcados = disponiveisDoDia.every((iso) =>
      conjuntoSelecionadas.has(iso)
    );

    if (todosJaMarcados) {
      const remover = new Set(disponiveisDoDia);
      setSelecionadas((prev) => prev.filter((d) => !remover.has(d)));
    } else {
      setSelecionadas((prev) =>
        Array.from(new Set([...prev, ...disponiveisDoDia])).sort((a, b) =>
          a.localeCompare(b)
        )
      );
    }
  }

  function handleConfirmar() {
    if (selecionadas.length === 0) return;
    onConfirm(selecionadas);
    onFechar();
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CalendarPlus className="w-5 h-5 text-equitar-teal" />
            <div>
              <h2 className="text-base font-bold text-equitar-navy">
                Adicionar Múltiplas Datas
              </h2>
              <p className="text-xs text-slate-500">
                {nomeMesFormatado} ({String(mes).padStart(2, "0")}/{ano})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Fechar seleção de datas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Atalhos por dia da semana */}
          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">
              Atalho por dia da semana (marca ou desmarca todas as ocorrências do
              mês):
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {DIAS_SEMANA.map((label, idx) => {
                const disponiveis = diasDoMes.filter(
                  (d) => d.diaSemana === idx && !conjuntoExistentes.has(d.iso)
                );
                const todosMarcados =
                  disponiveis.length > 0 &&
                  disponiveis.every((d) => conjuntoSelecionadas.has(d.iso));

                return (
                  <button
                    key={label}
                    type="button"
                    disabled={disponiveis.length === 0}
                    onClick={() => toggleDiaSemana(idx)}
                    className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      todosMarcados
                        ? "bg-equitar-teal text-white border-equitar-teal"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-equitar-teal hover:text-equitar-teal"
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mini-calendário */}
          <div>
            <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-center">
              {DIAS_SEMANA.map((label) => (
                <span
                  key={label}
                  className="text-[11px] font-semibold text-slate-400 uppercase"
                >
                  {label}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: offsetInicio }).map((_, idx) => (
                <div key={`empty-${idx}`} />
              ))}

              {diasDoMes.map(({ dia, iso }) => {
                const jaExiste = conjuntoExistentes.has(iso);
                const marcado = conjuntoSelecionadas.has(iso);

                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={jaExiste}
                    onClick={() => toggleData(iso)}
                    title={
                      jaExiste
                        ? "Já possui evolução nesta data"
                        : `Selecionar ${formatarDiaMes(iso)}`
                    }
                    className={`h-10 rounded-lg text-sm font-medium border flex flex-col items-center justify-center transition-colors ${
                      jaExiste
                        ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through"
                        : marcado
                        ? "bg-equitar-teal text-white border-equitar-teal shadow-sm font-semibold"
                        : "bg-white text-slate-700 border-slate-200 hover:border-equitar-teal hover:text-equitar-teal"
                    }`}
                  >
                    <span>{dia}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Datas riscadas já possuem evolução registrada para este paciente.
            </p>
          </div>

          {/* Resumo das selecionadas */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 min-h-[60px]">
            <p className="text-xs font-medium text-slate-600 mb-1.5">
              Selecionadas ({selecionadas.length}):
            </p>
            {selecionadas.length === 0 ? (
              <p className="text-xs text-slate-400">
                Clique nos dias do calendário ou use os atalhos acima.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selecionadas.map((iso) => (
                  <span
                    key={iso}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-100 text-equitar-navy text-xs font-medium"
                  >
                    {formatarDiaMes(iso)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Rodapé de ações */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onFechar}
            className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200/60"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={selecionadas.length === 0}
            onClick={handleConfirmar}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-equitar-navy text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-40"
          >
            <Check className="w-4 h-4 text-equitar-teal" />
            Criar {selecionadas.length}{" "}
            {selecionadas.length === 1 ? "data no mês" : "datas no mês"}
          </button>
        </div>
      </div>
    </div>
  );
}
