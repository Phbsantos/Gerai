"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowRight,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  UserPlus,
} from "lucide-react";
import { Evolucao, Paciente, StatusRelatorio } from "@/types/evolucao";
import {
  archivePaciente,
  deleteEvolucao,
  loadEvolucoes,
  loadPacientes,
  resetDemoData,
  saveEvolucao,
  saveMultipleEvolucoes,
  savePaciente,
  updatePaciente,
} from "@/lib/local-store";
import { VoiceInputButton } from "@/components/VoiceInputButton";
import { MonthPreviewModal } from "@/components/MonthPreviewModal";
import { MultiDateModal } from "@/components/MultiDateModal";

function getMesAtual(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}

function getHojeIso(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function formatarDataBr(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function EvolucoesWorkspace() {
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [evolucoes, setEvolucoes] = useState<Evolucao[]>([]);
  const [carregado, setCarregado] = useState(false);

  const [pacienteSelecionadoId, setPacienteSelecionadoId] = useState<string>("");
  const [buscaPaciente, setBuscaPaciente] = useState("");
  const [novoPacienteNome, setNovoPacienteNome] = useState("");
  const [editandoPacienteId, setEditandoPacienteId] = useState<string | null>(null);
  const [editandoPacienteNome, setEditandoPacienteNome] = useState("");

  const [mesSelecionado, setMesSelecionado] = useState<string>(getMesAtual);
  const [incluirRascunhosExport, setIncluirRascunhosExport] = useState(false);

  // Estado do editor de evolução
  const [evolucaoEditandoId, setEvolucaoEditandoId] = useState<string | null>(null);
  const [dataSessao, setDataSessao] = useState<string>(getHojeIso);
  const [textoEvolucao, setTextoEvolucao] = useState<string>("");
  const [textoAntesIA, setTextoAntesIA] = useState<string | null>(null);
  const [modoIA, setModoIA] = useState<"n8n-gemini" | "simulacao-local" | null>(
    null
  );
  const [processandoIA, setProcessandoIA] = useState(false);

  // Feedback, pré-visualização, múltiplas datas e exportação
  const [mensagemFeedback, setMensagemFeedback] = useState<string | null>(null);
  const [erroExportacao, setErroExportacao] = useState<string | null>(null);
  const [previewAberto, setPreviewAberto] = useState(false);
  const [multiDateAberto, setMultiDateAberto] = useState(false);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    const listaPacientes = loadPacientes();
    const listaEvolucoes = loadEvolucoes();
    setPacientes(listaPacientes);
    setEvolucoes(listaEvolucoes);
    const primeiroAtivo = listaPacientes.find((p) => p.ativo);
    if (primeiroAtivo) {
      setPacienteSelecionadoId(primeiroAtivo.id);
    }
    setCarregado(true);
  }, []);

  function mostrarAviso(msg: string) {
    setMensagemFeedback(msg);
    setTimeout(() => {
      setMensagemFeedback((atual) => (atual === msg ? null : atual));
    }, 3500);
  }

  const pacientesAtivos = useMemo(() => {
    const termo = buscaPaciente.trim().toLowerCase();
    return pacientes
      .filter((p) => p.ativo)
      .filter((p) =>
        termo ? p.nome_completo.toLowerCase().includes(termo) : true
      )
      .sort((a, b) => a.nome_completo.localeCompare(b.nome_completo, "pt-BR"));
  }, [pacientes, buscaPaciente]);

  const pacienteAtual = useMemo(
    () => pacientes.find((p) => p.id === pacienteSelecionadoId) || null,
    [pacientes, pacienteSelecionadoId]
  );

  const evolucoesDoMes = useMemo(() => {
    if (!pacienteAtual) return [];
    return evolucoes
      .filter(
        (ev) =>
          ev.paciente_id === pacienteAtual.id &&
          ev.data_referencia.startsWith(mesSelecionado)
      )
      .sort((a, b) => a.data_referencia.localeCompare(b.data_referencia));
  }, [evolucoes, pacienteAtual, mesSelecionado]);

  const evolucoesParaExportar = useMemo(() => {
    return evolucoesDoMes.filter((ev) =>
      incluirRascunhosExport ? true : ev.status === "finalizado"
    );
  }, [evolucoesDoMes, incluirRascunhosExport]);

  const datasExistentesDoPaciente = useMemo(() => {
    if (!pacienteAtual) return [];
    return evolucoes
      .filter((ev) => ev.paciente_id === pacienteAtual.id)
      .map((ev) => ev.data_referencia);
  }, [evolucoes, pacienteAtual]);

  const proximoRascunho = useMemo(() => {
    return (
      evolucoesDoMes.find(
        (ev) => ev.status === "rascunho" && ev.id !== evolucaoEditandoId
      ) || null
    );
  }, [evolucoesDoMes, evolucaoEditandoId]);

  function contarEvolucoesMes(pacienteId: string): number {
    return evolucoes.filter(
      (ev) =>
        ev.paciente_id === pacienteId &&
        ev.data_referencia.startsWith(mesSelecionado)
    ).length;
  }

  function handleAdicionarPaciente(e: FormEvent) {
    e.preventDefault();
    const nome = novoPacienteNome.trim();
    if (!nome) return;
    const novo = savePaciente(nome);
    setPacientes((prev) => [...prev, novo]);
    setPacienteSelecionadoId(novo.id);
    setNovoPacienteNome("");
    limparEditor();
    mostrarAviso(`Paciente "${novo.nome_completo}" cadastrado.`);
  }

  function handleSalvarEdicaoPaciente(id: string) {
    if (!editandoPacienteNome.trim()) return;
    const atualizados = updatePaciente(id, editandoPacienteNome);
    setPacientes(atualizados);
    setEditandoPacienteId(null);
    mostrarAviso("Nome do paciente atualizado.");
  }

  function handleArquivarPaciente(id: string, nome: string) {
    const atualizados = archivePaciente(id);
    setPacientes(atualizados);
    if (pacienteSelecionadoId === id) {
      const proximo = atualizados.find((p) => p.ativo);
      setPacienteSelecionadoId(proximo ? proximo.id : "");
      limparEditor();
    }
    mostrarAviso(`Paciente "${nome}" arquivado.`);
  }

  function limparEditor() {
    setEvolucaoEditandoId(null);
    setDataSessao(getHojeIso());
    setTextoEvolucao("");
    setTextoAntesIA(null);
    setModoIA(null);
  }

  function handleAnexarVoz(trecho: string) {
    setTextoEvolucao((prev) => {
      const base = prev.trimEnd();
      return base ? `${base} ${trecho}` : trecho;
    });
  }

  async function handleSimularIA() {
    if (!pacienteAtual || !textoEvolucao.trim()) return;
    setProcessandoIA(true);
    setErroExportacao(null);
    const textoOriginal = textoEvolucao;

    try {
      const response = await fetch("/api/refinar-evolucao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pacienteNome: pacienteAtual.nome_completo,
          dataReferencia: dataSessao,
          textoBruto: textoOriginal,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        textoRefinado?: string;
        modo?: "n8n-gemini" | "simulacao-local";
        error?: string;
      };

      if (!response.ok || !data.textoRefinado) {
        throw new Error(
          data.error || "Não foi possível refinar o texto no momento."
        );
      }

      setTextoAntesIA(textoOriginal);
      setTextoEvolucao(data.textoRefinado);
      setModoIA(data.modo ?? "simulacao-local");
      mostrarAviso(
        data.modo === "n8n-gemini"
          ? "Texto refinado pelo Gemini (n8n). Revise antes de finalizar."
          : "Texto refinado pela simulação local. Revise antes de finalizar."
      );
    } catch (error) {
      setErroExportacao(
        error instanceof Error
          ? error.message
          : "Erro ao comunicar com o serviço de IA. Seu texto original foi mantido."
      );
    } finally {
      setProcessandoIA(false);
    }
  }

  function handleDesfazerIA() {
    if (textoAntesIA === null) return;
    setTextoEvolucao(textoAntesIA);
    setTextoAntesIA(null);
    setModoIA(null);
  }

  function handleCriarMultiplasDatas(datas: string[]) {
    if (!pacienteAtual || datas.length === 0) return;
    const { evolucoes: atualizadas, criadas, ignoradas } =
      saveMultipleEvolucoes(pacienteAtual.id, datas);

    setEvolucoes(atualizadas);

    if (criadas.length > 0) {
      const primeira = criadas[0];
      setEvolucaoEditandoId(primeira.id);
      setDataSessao(primeira.data_referencia);
      setTextoEvolucao(primeira.conteudo_final);
      setTextoAntesIA(null);
      setModoIA(null);
    }

    const resumoIgnoradas =
      ignoradas > 0 ? ` (${ignoradas} já existente(s) ignorada(s))` : "";
    mostrarAviso(
      `${criadas.length} ${
        criadas.length === 1 ? "data criada" : "datas criadas"
      } no mês${resumoIgnoradas}. Preencha a primeira abaixo.`
    );
  }

  function handleSalvarEvolucao(
    status: StatusRelatorio,
    abrirProximoRascunho = false
  ) {
    if (!pacienteAtual) return;
    if (!textoEvolucao.trim()) {
      mostrarAviso("Digite ou dite o texto da evolução antes de salvar.");
      return;
    }

    const { evolucoes: atualizadas } = saveEvolucao({
      id: evolucaoEditandoId ?? undefined,
      paciente_id: pacienteAtual.id,
      data_referencia: dataSessao,
      conteudo_final: textoEvolucao,
      status,
    });

    setEvolucoes(atualizadas);

    if (abrirProximoRascunho) {
      const proximo = atualizadas
        .filter(
          (ev) =>
            ev.paciente_id === pacienteAtual.id &&
            ev.data_referencia.startsWith(mesSelecionado) &&
            ev.status === "rascunho" &&
            ev.id !== evolucaoEditandoId
        )
        .sort((a, b) => a.data_referencia.localeCompare(b.data_referencia))[0];

      if (proximo) {
        setEvolucaoEditandoId(proximo.id);
        setDataSessao(proximo.data_referencia);
        setTextoEvolucao(proximo.conteudo_final);
        setTextoAntesIA(null);
        setModoIA(null);
        mostrarAviso(
          `Evolução finalizada. Próxima data aberta: ${formatarDataBr(
            proximo.data_referencia
          )}.`
        );
        return;
      }
    }

    limparEditor();
    mostrarAviso(
      status === "finalizado"
        ? "Evolução finalizada e pronta para exportação."
        : "Rascunho salvo."
    );
  }

  function handleEditarEvolucao(ev: Evolucao) {
    setEvolucaoEditandoId(ev.id);
    setDataSessao(ev.data_referencia);
    setTextoEvolucao(ev.conteudo_final);
    setTextoAntesIA(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleAlternarStatus(ev: Evolucao) {
    const novoStatus: StatusRelatorio =
      ev.status === "finalizado" ? "rascunho" : "finalizado";
    const { evolucoes: atualizadas } = saveEvolucao({
      id: ev.id,
      paciente_id: ev.paciente_id,
      data_referencia: ev.data_referencia,
      conteudo_final: ev.conteudo_final,
      status: novoStatus,
    });
    setEvolucoes(atualizadas);
    mostrarAviso(
      novoStatus === "finalizado"
        ? "Evolução marcada como finalizada."
        : "Evolução reaberta como rascunho."
    );
  }

  function handleExcluirEvolucao(id: string) {
    const atualizadas = deleteEvolucao(id);
    setEvolucoes(atualizadas);
    if (evolucaoEditandoId === id) {
      limparEditor();
    }
    mostrarAviso("Evolução removida.");
  }

  function handleRestaurarDemo() {
    const seed = resetDemoData();
    setPacientes(seed.pacientes);
    setEvolucoes(seed.evolucoes);
    setPacienteSelecionadoId(seed.pacientes[0]?.id ?? "");
    setMesSelecionado(getMesAtual());
    limparEditor();
    mostrarAviso("Dados de exemplo restaurados.");
  }

  async function handleExportarDocx() {
    if (!pacienteAtual || evolucoesParaExportar.length === 0) return;
    setExportando(true);
    setErroExportacao(null);

    try {
      const response = await fetch("/api/export-docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pacienteNome: pacienteAtual.nome_completo,
          mesReferencia: mesSelecionado,
          evolucoes: evolucoesParaExportar.map((ev) => ({
            data_referencia: ev.data_referencia,
            conteudo_final: ev.conteudo_final,
          })),
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error || "Falha ao exportar .docx");
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") || "";
      const matchNome = /filename="([^"]+)"/.exec(disposition);
      const nomeArquivo =
        matchNome?.[1] || `Evolucao_${mesSelecionado}.docx`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = nomeArquivo;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      mostrarAviso(`Arquivo ${nomeArquivo} baixado com sucesso.`);
    } catch (error) {
      setErroExportacao(
        error instanceof Error
          ? error.message
          : "Erro inesperado ao exportar documento."
      );
    } finally {
      setExportando(false);
    }
  }

  const linhasEstimadas = Math.max(
    1,
    Math.ceil(textoEvolucao.trim().length / 88)
  );

  if (!carregado) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Carregando ambiente de simulação...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Sidebar — Pacientes */}
      <aside className="w-full lg:w-80 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo-equitar.png"
              alt="Equitar Therapies"
              className="h-11 w-auto object-contain"
            />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-equitar-teal">
                Simulação Local
              </p>
              <h1 className="text-sm font-bold text-equitar-navy">
                Evoluções de Hipoterapia
              </h1>
            </div>
          </div>
        </div>

        {/* Novo Paciente */}
        <form
          onSubmit={handleAdicionarPaciente}
          className="p-4 border-b border-slate-100 space-y-2"
        >
          <label className="block text-xs font-medium text-slate-600">
            Novo Paciente (somente nome completo)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={novoPacienteNome}
              onChange={(e) => setNovoPacienteNome(e.target.value)}
              placeholder="Nome completo do paciente"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-equitar-teal focus:border-transparent"
            />
            <button
              type="submit"
              disabled={!novoPacienteNome.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-equitar-navy text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-40"
              title="Adicionar paciente"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Busca */}
        <div className="px-4 pt-3 pb-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={buscaPaciente}
              onChange={(e) => setBuscaPaciente(e.target.value)}
              placeholder="Buscar paciente..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-equitar-teal focus:bg-white"
            />
          </div>
        </div>

        {/* Lista de pacientes */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
          {pacientesAtivos.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              Nenhum paciente encontrado.
            </p>
          ) : (
            pacientesAtivos.map((p) => {
              const selecionado = p.id === pacienteSelecionadoId;
              const qtdMes = contarEvolucoesMes(p.id);
              const estaEditando = editandoPacienteId === p.id;

              return (
                <div
                  key={p.id}
                  className={`group rounded-xl border p-2.5 transition-colors ${
                    selecionado
                      ? "bg-teal-50/70 border-equitar-teal"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {estaEditando ? (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={editandoPacienteNome}
                        onChange={(e) => setEditandoPacienteNome(e.target.value)}
                        className="flex-1 text-sm border border-slate-300 rounded px-2 py-1"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSalvarEdicaoPaciente(p.id)}
                        className="text-xs px-2 py-1 rounded bg-equitar-teal text-white"
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPacienteSelecionadoId(p.id);
                          limparEditor();
                        }}
                        className="flex-1 text-left"
                      >
                        <p
                          className={`text-sm font-medium ${
                            selecionado
                              ? "text-equitar-navy font-semibold"
                              : "text-slate-800"
                          }`}
                        >
                          {p.nome_completo}
                        </p>
                        <p className="text-xs text-slate-500">
                          {qtdMes}{" "}
                          {qtdMes === 1 ? "evolução no mês" : "evoluções no mês"}
                        </p>
                      </button>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => {
                            setEditandoPacienteId(p.id);
                            setEditandoPacienteNome(p.nome_completo);
                          }}
                          className="p-1 text-slate-400 hover:text-equitar-navy"
                          title="Editar nome"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleArquivarPaciente(p.id, p.nome_completo)
                          }
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Arquivar paciente"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé da sidebar */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-2">
          <p className="text-[11px] text-slate-500 leading-snug">
            Os dados desta versão local ficam salvos no seu navegador para você
            validar o fluxo antes de conectar ao n8n + Postgres.
          </p>
          <button
            type="button"
            onClick={handleRestaurarDemo}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-equitar-navy font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar dados de exemplo
          </button>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 p-5 sm:p-8 max-w-5xl w-full mx-auto space-y-6">
        {!pacienteAtual ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
            Cadastre ou selecione um paciente na barra lateral para iniciar.
          </div>
        ) : (
          <>
            {/* Cabeçalho do Paciente + Exportação Mensal */}
            <header className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-equitar-teal uppercase tracking-wide">
                  Paciente selecionado
                </p>
                <h2 className="text-xl font-bold text-equitar-navy">
                  {pacienteAtual.nome_completo}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
                  <Calendar className="w-4 h-4 text-equitar-teal" />
                  <input
                    type="month"
                    value={mesSelecionado}
                    onChange={(e) => setMesSelecionado(e.target.value)}
                    className="bg-transparent text-sm font-medium text-slate-800 focus:outline-none"
                    aria-label="Mês de referência"
                  />
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={incluirRascunhosExport}
                    onChange={(e) =>
                      setIncluirRascunhosExport(e.target.checked)
                    }
                    className="rounded border-slate-300 text-equitar-teal focus:ring-equitar-teal"
                  />
                  Incluir rascunhos
                </label>

                <button
                  type="button"
                  onClick={() => setPreviewAberto(true)}
                  disabled={evolucoesParaExportar.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:border-equitar-navy hover:text-equitar-navy disabled:opacity-40"
                >
                  <Eye className="w-4 h-4" />
                  Pré-visualizar Mês
                </button>

                <button
                  type="button"
                  onClick={handleExportarDocx}
                  disabled={exportando || evolucoesParaExportar.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-equitar-teal text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-40 shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  {exportando
                    ? "Gerando..."
                    : `Exportar .docx (${evolucoesParaExportar.length})`}
                </button>
              </div>
            </header>

            {/* Avisos */}
            {mensagemFeedback && (
              <div className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-2.5 text-sm text-teal-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-equitar-teal shrink-0" />
                <span>{mensagemFeedback}</span>
              </div>
            )}
            {erroExportacao && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-800">
                {erroExportacao}
              </div>
            )}

            {/* Editor de Evolução (Plain Text + Voz + IA Simulada) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-equitar-teal" />
                  <h3 className="text-base font-semibold text-equitar-navy">
                    {evolucaoEditandoId
                      ? "Editar Evolução"
                      : "Nova Evolução de Sessão"}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="data-sessao"
                      className="text-xs font-medium text-slate-600"
                    >
                      Data:
                    </label>
                    <input
                      id="data-sessao"
                      type="date"
                      value={dataSessao}
                      onChange={(e) => setDataSessao(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-equitar-teal"
                    />
                  </div>

                  <VoiceInputButton
                    onAppendText={handleAnexarVoz}
                    disabled={processandoIA}
                  />

                  <button
                    type="button"
                    onClick={() => setMultiDateAberto(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 bg-white text-equitar-navy hover:border-equitar-teal hover:text-equitar-teal"
                  >
                    <CalendarPlus className="w-4 h-4 text-equitar-teal" />
                    + Múltiplas datas
                  </button>
                </div>
              </div>

              <div>
                <textarea
                  rows={6}
                  value={textoEvolucao}
                  onChange={(e) => setTextoEvolucao(e.target.value)}
                  placeholder="Digite ou clique em 'Ditar por voz' para registrar a evolução da sessão em texto simples..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm leading-relaxed text-slate-800 focus:outline-none focus:ring-2 focus:ring-equitar-teal focus:border-transparent resize-y"
                />
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Formato: texto simples (sem formatação) ·{" "}
                    {textoEvolucao.length} caracteres (~{linhasEstimadas}{" "}
                    {linhasEstimadas === 1 ? "linha" : "linhas"} na ficha;
                    recomendado até 5 linhas)
                  </span>
                  {linhasEstimadas > 5 && (
                    <span className="text-amber-700 font-medium">
                      Texto acima de ~5 linhas: pode ocupar mais espaço na folha
                    </span>
                  )}
                </div>
              </div>

              {/* Ações do Editor */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!textoEvolucao.trim() || processandoIA}
                    onClick={handleSimularIA}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-indigo-50 text-equitar-navy border border-indigo-200 text-sm font-medium hover:bg-indigo-100 disabled:opacity-40"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    {processandoIA
                      ? "Refinando texto..."
                      : "Refinar com IA"}
                  </button>

                  {modoIA && (
                    <span
                      className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                        modoIA === "n8n-gemini"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {modoIA === "n8n-gemini"
                        ? "Gemini (n8n)"
                        : "Simulação local"}
                    </span>
                  )}

                  {textoAntesIA !== null && (
                    <button
                      type="button"
                      onClick={handleDesfazerIA}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 border border-slate-200"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Voltar ao texto anterior
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {evolucaoEditandoId && (
                    <button
                      type="button"
                      onClick={limparEditor}
                      className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Cancelar edição
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSalvarEvolucao("rascunho")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Save className="w-4 h-4" />
                    Salvar Rascunho
                  </button>

                  {evolucaoEditandoId && proximoRascunho && (
                    <button
                      type="button"
                      onClick={() => handleSalvarEvolucao("finalizado", true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-equitar-teal text-white text-sm font-semibold hover:bg-teal-700"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Finalizar e próxima
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSalvarEvolucao("finalizado")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-equitar-navy text-white text-sm font-semibold hover:bg-slate-800"
                  >
                    <CheckCircle2 className="w-4 h-4 text-equitar-teal" />
                    Finalizar Evolução
                  </button>
                </div>
              </div>
            </section>

            {/* Lista de Evoluções do Mês */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-equitar-navy">
                  Evoluções de {mesSelecionado} ({evolucoesDoMes.length})
                </h3>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setMultiDateAberto(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-equitar-teal hover:underline"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    + Múltiplas datas
                  </button>
                  {evolucaoEditandoId && (
                    <button
                      type="button"
                      onClick={limparEditor}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Nova evolução
                    </button>
                  )}
                </div>
              </div>

              {evolucoesDoMes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  Nenhuma evolução registrada para este paciente em{" "}
                  <strong>{mesSelecionado}</strong>.
                </div>
              ) : (
                <div className="space-y-3">
                  {evolucoesDoMes.map((ev) => {
                    const estaEditando = ev.id === evolucaoEditandoId;
                    return (
                      <article
                        key={ev.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          estaEditando
                            ? "border-equitar-teal bg-teal-50/40"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <span className="text-sm font-bold text-equitar-navy">
                              Data: {formatarDataBr(ev.data_referencia)}
                            </span>
                            <span
                              className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                                ev.status === "finalizado"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {ev.status === "finalizado"
                                ? "Finalizado"
                                : "Rascunho"}
                            </span>
                            {!ev.conteudo_final.trim() && (
                              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                Aguardando preenchimento
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleEditarEvolucao(ev)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-equitar-navy px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAlternarStatus(ev)}
                              className="text-xs font-medium text-equitar-teal hover:underline px-2 py-1"
                            >
                              {ev.status === "finalizado"
                                ? "Reabrir rascunho"
                                : "Finalizar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExcluirEvolucao(ev.id)}
                              className="p-1 text-slate-400 hover:text-red-600"
                              title="Excluir evolução"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {ev.conteudo_final.trim()
                            ? ev.conteudo_final
                            : "Data agendada sem texto preenchido. Clique em Editar para ditar ou digitar a evolução."}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <MonthPreviewModal
        aberto={previewAberto}
        onFechar={() => setPreviewAberto(false)}
        pacienteNome={pacienteAtual?.nome_completo || ""}
        mesReferencia={mesSelecionado}
        evolucoes={evolucoesParaExportar}
        exportando={exportando}
        onExportarDocx={handleExportarDocx}
      />

      <MultiDateModal
        aberto={multiDateAberto}
        onFechar={() => setMultiDateAberto(false)}
        mesReferencia={mesSelecionado}
        datasExistentes={datasExistentesDoPaciente}
        onConfirm={handleCriarMultiplasDatas}
      />
    </div>
  );
}
