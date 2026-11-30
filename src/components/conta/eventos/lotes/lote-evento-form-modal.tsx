"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthField, AuthInput, fieldA11y } from "@/components/auth/auth-field";
import { DateTimePicker } from "@/components/date-time-picker";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api/errors";
import { toDateTimeLocal } from "@/lib/validations/event.schema";
import type { LoteEvento, LoteEventoPayload, ModoLotes } from "@/types/lote-ingresso";
import {
  botaoPrimarioClassName,
  botaoSecundarioClassName,
  hintClassName,
  inputClassName,
  labelClassName,
} from "../editor/estilos";

interface LoteEventoFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lote: LoteEvento | null;
  nomeSugerido: string;
  modo: ModoLotes;
  onSubmit: (payload: LoteEventoPayload) => Promise<void>;
}

const NOME_MAX = 100;

export function validarLoteEvento(nome: string, inicio: string, fim: string): Partial<Record<"nome" | "fim", string>> {
  const erros: Partial<Record<"nome" | "fim", string>> = {};
  if (!nome.trim()) erros.nome = "O nome do lote é obrigatório.";
  else if (nome.trim().length > NOME_MAX) erros.nome = `O nome deve ter no máximo ${NOME_MAX} caracteres.`;
  if (inicio && fim && new Date(fim).getTime() <= new Date(inicio).getTime()) {
    erros.fim = "O fim das vendas deve ser depois do início.";
  }
  return erros;
}

export function LoteEventoFormModal(props: LoteEventoFormModalProps) {
  if (!props.open) return null;
  return <LoteEventoForm key={props.lote?.id ?? "novo"} {...props} />;
}

function LoteEventoForm({ open, onOpenChange, lote, nomeSugerido, modo, onSubmit }: LoteEventoFormModalProps) {
  const formId = useId();
  const [nome, setNome] = useState(lote?.name ?? nomeSugerido);
  const [inicio, setInicio] = useState(toDateTimeLocal(lote?.salesStartDate ?? null));
  const [fim, setFim] = useState(toDateTimeLocal(lote?.salesEndDate ?? null));
  const [erros, setErros] = useState<Partial<Record<"nome" | "fim" | "geral", string>>>({});
  const [salvando, setSalvando] = useState(false);
  const porData = modo === "dated";
  const fechado = lote?.closedAt !== null && lote?.closedAt !== undefined;

  async function enviar(event: React.FormEvent) {
    event.preventDefault();
    const validacao = validarLoteEvento(nome, inicio, fim);
    setErros(validacao);
    if (Object.keys(validacao).length > 0) return;
    setSalvando(true);
    try {
      await onSubmit({
        name: nome.trim(),
        salesStartDate: inicio ? new Date(inicio).toISOString() : null,
        salesEndDate: fim ? new Date(fim).toISOString() : null,
      });
    } catch (error) {
      setErros({ geral: getApiErrorMessage(error, "Não foi possível salvar o lote. Tente novamente.") });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      dismissible={!salvando}
      title={lote ? "Editar lote" : "Novo lote"}
      description={
        lote
          ? undefined
          : "O lote entra no fim da fila. Depois de criar, adicione as categorias (inteira, meia…) com preço e quantidade."
      }
      className="max-w-lg"
      footer={
        <>
          <Button type="button" disabled={salvando} onClick={() => onOpenChange(false)} className={botaoSecundarioClassName}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={salvando} aria-busy={salvando} className={botaoPrimarioClassName}>
            {salvando && <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
            {lote ? "Salvar lote" : "Criar lote"}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={enviar} className="flex flex-col gap-4">
        {erros.geral && (
          <p role="alert" className="rounded-lg border border-red-600/60 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-400/60 dark:bg-red-950/50 dark:text-red-300">
            {erros.geral}
          </p>
        )}
        <AuthField id="lote-evento-nome" label="Nome do lote *" labelClassName={labelClassName} error={erros.nome}>
          <AuthInput
            {...fieldA11y("lote-evento-nome", erros.nome)}
            value={nome}
            maxLength={NOME_MAX}
            onChange={(event) => setNome(event.target.value)}
            placeholder="Ex.: 1º Lote"
            className={inputClassName}
          />
        </AuthField>

        {porData ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <AuthField id="lote-evento-inicio" label="Início das vendas" labelClassName={labelClassName}>
              <DateTimePicker
                {...fieldA11y("lote-evento-inicio", undefined)}
                clearable
                value={inicio}
                onChange={setInicio}
                disabled={salvando || fechado}
              />
            </AuthField>
            <AuthField id="lote-evento-fim" label="Fim das vendas" labelClassName={labelClassName} error={erros.fim}>
              <DateTimePicker
                {...fieldA11y("lote-evento-fim", erros.fim)}
                clearable
                mesInicial={inicio}
                value={fim}
                onChange={setFim}
                disabled={salvando || fechado}
              />
            </AuthField>
            <p className={`${hintClassName} sm:col-span-2`}>
              {fechado
                ? "Este lote já foi encerrado, então as datas não mudam mais."
                : "Sem início, o lote abre assim que for a vez dele. Sem fim, ele só vira quando todas as categorias esgotarem."}
            </p>
          </div>
        ) : (
          <p className={hintClassName}>
            No controle manual, o lote vende até você encerrá-lo ou até todas as categorias esgotarem. Para usar datas, troque o modo para “Por data”.
          </p>
        )}
      </form>
    </Modal>
  );
}
