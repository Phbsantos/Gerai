import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from "docx";
import { ExportDocxPayload } from "@/types/evolucao";

export const runtime = "nodejs";

function formatarDataBr(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function slugifyNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function lerDimensoesPng(buffer: Buffer): { width: number; height: number } {
  // Cabeçalho IHDR do PNG: bytes 16..19 = width, 20..23 = height (big-endian)
  if (buffer.length >= 24 && buffer.toString("ascii", 12, 16) === "IHDR") {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width > 0 && height > 0) {
      return { width, height };
    }
  }
  return { width: 511, height: 371 };
}

function criarCabecalho(logoBuffer: Buffer): Header {
  const { width, height } = lerDimensoesPng(logoBuffer);
  const targetWidth = 155;
  const targetHeight = Math.round((height / width) * targetWidth);

  return new Header({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [
          new ImageRun({
            data: logoBuffer,
            type: "png",
            transformation: {
              width: targetWidth,
              height: targetHeight,
            },
          }),
        ],
      }),
    ],
  });
}

function criarRodape(): Footer {
  const semBorda = {
    style: BorderStyle.NONE,
    size: 0,
    color: "FFFFFF",
  };
  const cellBorders = {
    top: semBorda,
    bottom: semBorda,
    left: semBorda,
    right: semBorda,
  };

  const corTexto = "2D2A3E";
  const fonteRodape = "Calibri";

  return new Footer({
    children: [
      new Paragraph({
        spacing: { before: 80, after: 120 },
        border: {
          top: {
            style: BorderStyle.DASHED,
            size: 8,
            color: "00A693",
            space: 6,
          },
        },
        children: [],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: semBorda,
          bottom: semBorda,
          left: semBorda,
          right: semBorda,
          insideHorizontal: semBorda,
          insideVertical: semBorda,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 36, type: WidthType.PERCENTAGE },
                borders: cellBorders,
                children: [
                  new Paragraph({
                    spacing: { after: 20 },
                    children: [
                      new TextRun({
                        text: "(21) 3204-9876",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { after: 20 },
                    children: [
                      new TextRun({
                        text: "contato@equitar-br.com.br",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "equitartherapies.com",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 30, type: WidthType.PERCENTAGE },
                borders: cellBorders,
                children: [
                  new Paragraph({
                    spacing: { after: 20 },
                    children: [
                      new TextRun({
                        text: "Equitar Therapies",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: "@equitartherapies",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 34, type: WidthType.PERCENTAGE },
                borders: cellBorders,
                children: [
                  new Paragraph({
                    spacing: { after: 20 },
                    children: [
                      new TextRun({
                        text: "Unidades:",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { after: 20 },
                    children: [
                      new TextRun({
                        text: ". Lagoa     . Barra da Tijuca",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: ". Gávea",
                        size: 18,
                        font: fonteRodape,
                        color: corTexto,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<ExportDocxPayload>;

    const pacienteNome = body.pacienteNome?.trim();
    const mesReferencia = body.mesReferencia?.trim() || "mes";
    const evolucoes = Array.isArray(body.evolucoes) ? body.evolucoes : [];

    if (!pacienteNome || evolucoes.length === 0) {
      return NextResponse.json(
        {
          error:
            "Informe o nome do paciente e ao menos uma evolução para exportar.",
        },
        { status: 400 }
      );
    }

    const logoPath = path.join(process.cwd(), "public", "logo-equitar.png");
    const logoBuffer = fs.readFileSync(logoPath);

    const ordenadas = [...evolucoes].sort((a, b) =>
      a.data_referencia.localeCompare(b.data_referencia)
    );

    // Agrupa em blocos de 4 evoluções por folha (layout do formulário Equitar)
    const paginas: Array<typeof ordenadas> = [];
    for (let i = 0; i < ordenadas.length; i += 4) {
      paginas.push(ordenadas.slice(i, i + 4));
    }

    const bodyParagraphs: Paragraph[] = [];

    paginas.forEach((grupo, pageIndex) => {
      bodyParagraphs.push(
        new Paragraph({
          pageBreakBefore: pageIndex > 0,
          alignment: AlignmentType.CENTER,
          spacing: { before: 80, after: 240 },
          children: [
            new TextRun({
              text: "Evolução de Hipoterapia",
              bold: true,
              size: 28,
              color: "1D1746",
              font: "Calibri",
              underline: {
                type: UnderlineType.SINGLE,
                color: "1D1746",
              },
            }),
          ],
        })
      );

      bodyParagraphs.push(
        new Paragraph({
          spacing: { after: 260 },
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: 6,
              color: "4B5563",
              space: 4,
            },
          },
          children: [
            new TextRun({
              text: "Paciente: ",
              bold: true,
              size: 24,
              color: "111827",
              font: "Calibri",
            }),
            new TextRun({
              text: pacienteNome,
              size: 24,
              color: "111827",
              font: "Calibri",
            }),
          ],
        })
      );

      grupo.forEach((ev, idxInPage) => {
        bodyParagraphs.push(
          new Paragraph({
            spacing: { before: 120, after: 80 },
            children: [
              new TextRun({
                text: `Data: ${formatarDataBr(ev.data_referencia)}`,
                bold: true,
                size: 22,
                color: "1D1746",
                font: "Calibri",
              }),
            ],
          })
        );

        const textoLimpo = (ev.conteudo_final || "").trim() || "(Sem conteúdo)";
        bodyParagraphs.push(
          new Paragraph({
            spacing: {
              after: idxInPage === grupo.length - 1 ? 120 : 220,
              line: 276,
            },
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: "CBD5E1",
                space: 8,
              },
            },
            children: [
              new TextRun({
                text: textoLimpo,
                size: 21,
                color: "1F2937",
                font: "Calibri",
              }),
            ],
          })
        );
      });
    });

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 1450,
                bottom: 1350,
                left: 1100,
                right: 1100,
                header: 450,
                footer: 450,
              },
            },
          },
          headers: {
            default: criarCabecalho(logoBuffer),
          },
          footers: {
            default: criarRodape(),
          },
          children: bodyParagraphs,
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const nomeArquivo = `Evolucao_${slugifyNome(pacienteNome) || "paciente"}_${mesReferencia}.docx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${nomeArquivo}"`,
      },
    });
  } catch (error) {
    console.error("Erro ao gerar arquivo .docx:", error);
    return NextResponse.json(
      { error: "Não foi possível gerar o documento .docx." },
      { status: 500 }
    );
  }
}
