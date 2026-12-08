"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface VoiceInputButtonProps {
  onAppendText: (textoReconhecido: string) => void;
  disabled?: boolean;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function VoiceInputButton({
  onAppendText,
  disabled = false,
}: VoiceInputButtonProps) {
  const [suportado, setSuportado] = useState<boolean>(true);
  const [gravando, setGravando] = useState<boolean>(false);
  const [parcial, setParcial] = useState<string>("");
  const [erro, setErro] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const gravandoManualRef = useRef<boolean>(false);
  const onAppendTextRef = useRef(onAppendText);

  useEffect(() => {
    onAppendTextRef.current = onAppendText;
  }, [onAppendText]);

  useEffect(() => {
    setSuportado(getSpeechRecognitionConstructor() !== null);
    return () => {
      gravandoManualRef.current = false;
      recognitionRef.current?.stop();
    };
  }, []);

  function iniciarDitado() {
    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setSuportado(false);
      return;
    }

    setErro(null);
    const recognition = new SpeechRec();
    recognition.lang = "pt-BR";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let textoFinal = "";
      let textoParcial = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) {
          textoFinal += `${transcript} `;
        } else {
          textoParcial += transcript;
        }
      }

      setParcial(textoParcial.trim());
      if (textoFinal.trim()) {
        onAppendTextRef.current(textoFinal.trim());
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setErro("Permissão do microfone negada no navegador.");
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        setErro(`Erro no reconhecimento de voz: ${event.error}`);
      }
      gravandoManualRef.current = false;
      setGravando(false);
      setParcial("");
    };

    recognition.onend = () => {
      setParcial("");
      if (gravandoManualRef.current) {
        try {
          recognition.start();
        } catch {
          gravandoManualRef.current = false;
          setGravando(false);
        }
      } else {
        setGravando(false);
      }
    };

    recognitionRef.current = recognition;
    gravandoManualRef.current = true;
    setGravando(true);
    recognition.start();
  }

  function pararDitado() {
    gravandoManualRef.current = false;
    setGravando(false);
    setParcial("");
    recognitionRef.current?.stop();
  }

  if (!suportado) {
    return (
      <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
        Ditado por voz não suportado neste navegador (use Chrome ou Edge).
      </span>
    );
  }

  return (
    <div className="flex flex-col items-start sm:items-end gap-1">
      <button
        type="button"
        disabled={disabled}
        onClick={gravando ? pararDitado : iniciarDitado}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border ${
          gravando
            ? "bg-red-600 text-white border-red-700 hover:bg-red-700"
            : "bg-white text-equitar-navy border-slate-300 hover:border-equitar-teal hover:text-equitar-teal"
        } disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {gravando ? (
          <>
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
            </span>
            <Square className="w-3.5 h-3.5 fill-current" />
            Parar ditado
          </>
        ) : (
          <>
            <Mic className="w-4 h-4 text-equitar-teal" />
            Ditar por voz
          </>
        )}
      </button>

      {gravando && (
        <p className="text-xs text-slate-600 max-w-xs truncate">
          {parcial ? `Ouvindo: "${parcial}"` : "Ouvindo em português (pt-BR)..."}
        </p>
      )}
      {erro && <p className="text-xs text-red-600">{erro}</p>}
    </div>
  );
}
