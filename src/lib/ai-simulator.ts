/**
 * Simulador local do refinamento de texto feito pelo Google Gemini no n8n.
 * Segue as regras de DIRETRIZES_IA.md:
 * - Texto simples (sem Markdown)
 * - Remoção de oralidades/hesitações comuns de ditado por voz
 * - Fidelidade estrita aos fatos informados (sem inventar dados clínicos)
 * - Concisão compatível com ~5 linhas da ficha Evolução de Hipoterapia
 */
export function simularRefinamentoIA(
  textoBruto: string,
  nomePaciente: string
): string {
  const limpoInicial = textoBruto
    // Remove marcadores markdown eventualmente inseridos
    .replace(/[*_`#>]/g, "")
    .replace(/\r\n/g, "\n")
    .trim();

  if (!limpoInicial) return "";

  // Remove vícios de fala comuns de ditado por voz sem alterar fatos
  let texto = limpoInicial
    .replace(
      /\b(é+|ehm|hum+|então|tipo assim|tipo|né|tá|bom,|olha,|assim,)\b/gi,
      " "
    )
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;!?])/g, "$1")
    .trim();

  // Separa em frases, capitaliza início e garante pontuação
  const partes = texto
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((frase) => {
      const semPontoFinal = frase.replace(/[,;:\s]+$/, "");
      if (!semPontoFinal) return "";
      const primeira = semPontoFinal.charAt(0).toUpperCase();
      const resto = semPontoFinal.slice(1);
      const comPonto = /[.!?]$/.test(semPontoFinal)
        ? `${primeira}${resto}`
        : `${primeira}${resto}.`;
      return comPonto;
    })
    .filter(Boolean);

  if (partes.length === 0) return "";

  let consolidado = partes.join(" ");

  // Se o texto falado começar muito solto sem sujeito explícito (ex.: "fez...", "manteve..."),
  // ajusta de forma conservadora usando apenas referência ao paciente em 3ª pessoa.
  const primeiroNome = nomePaciente.trim().split(/\s+/)[0] || "O paciente";
  const iniciaComVerboSolto =
    /^(Fez|Manteve|Apresentou|Realizou|Participou|Chegou|Teve|Demonstrou|Conseguiu)\b/i.test(
      consolidado
    );

  if (iniciaComVerboSolto) {
    const primeiraLower =
      consolidado.charAt(0).toLowerCase() + consolidado.slice(1);
    consolidado = `${primeiroNome} ${primeiraLower}`;
  }

  return consolidado;
}
