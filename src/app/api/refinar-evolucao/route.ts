import { NextResponse } from "next/server";
import { simularRefinamentoIA } from "@/lib/ai-simulator";

export const runtime = "nodejs";

interface RefinarEvolucaoPayload {
  pacienteNome?: string;
  dataReferencia?: string;
  textoBruto?: string;
}

function limparMarkdownResidual(texto: string): string {
  return texto
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/`+/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function extrairTextoRespostaN8n(data: unknown): string {
  if (typeof data === "string") return data;
  if (Array.isArray(data) && data.length > 0) {
    return extrairTextoRespostaN8n(data[0]);
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    const candidato =
      obj.textoRefinado ?? obj.conteudo_final ?? obj.text ?? obj.output;
    if (typeof candidato === "string") {
      return candidato;
    }
  }
  return "";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RefinarEvolucaoPayload;
    const textoBruto = body.textoBruto?.trim() || "";
    const pacienteNome = body.pacienteNome?.trim() || "Paciente";
    const dataReferencia = body.dataReferencia?.trim() || "";

    if (!textoBruto) {
      return NextResponse.json(
        { error: "Informe o texto da evolução para refinar." },
        { status: 400 }
      );
    }

    const webhookUrl = process.env.N8N_REFINAR_EVOLUCAO_URL?.trim();
    const apiKey = process.env.N8N_API_KEY?.trim();

    if (webhookUrl) {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "x-api-key": apiKey } : {}),
        },
        body: JSON.stringify({
          pacienteNome,
          dataReferencia,
          textoBruto,
        }),
        signal: AbortSignal.timeout(30000),
      });

      if (!response.ok) {
        return NextResponse.json(
          {
            error:
              "O serviço de IA (n8n/Gemini) retornou um erro ao refinar o texto. Seu texto original foi mantido.",
          },
          { status: 502 }
        );
      }

      const rawText = await response.text();
      let parsed: unknown = rawText;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        // Mantém texto puro se o webhook retornar string direta
      }

      const textoExtraido = limparMarkdownResidual(
        extrairTextoRespostaN8n(parsed)
      );

      if (!textoExtraido) {
        return NextResponse.json(
          {
            error:
              "O webhook do n8n respondeu sem texto válido. Verifique o nó Respond to Webhook.",
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        textoRefinado: textoExtraido,
        modo: "n8n-gemini",
      });
    }

    const textoSimulado = simularRefinamentoIA(textoBruto, pacienteNome);
    return NextResponse.json({
      textoRefinado: textoSimulado,
      modo: "simulacao-local",
    });
  } catch (error) {
    console.error("Erro ao refinar evolução:", error);
    return NextResponse.json(
      {
        error:
          "Não foi possível concluir o refinamento no momento. Seu texto original foi mantido.",
      },
      { status: 502 }
    );
  }
}
