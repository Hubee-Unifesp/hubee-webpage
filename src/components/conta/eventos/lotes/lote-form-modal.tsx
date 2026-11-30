"use client";

import { useEffect, useId, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { AuthField, AuthInput, fieldA11y } from "@/components/auth/auth-field";
import { DateTimePicker } from "@/components/date-time-picker";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toDateTimeLocal } from "@/lib/validations/event.schema";
import {
  buildTicketTypeSchema,
  emptyTicketTypeForm,
  TICKET_TYPE_BATCH_MAX_LENGTH,
  TICKET_TYPE_DESCRIPTION_MAX_LENGTH,
  toLotePayload,
  toPrecoInput,
  type TicketTypeFormInputs,
  type TicketTypeFormValues,
} from "@/lib/validations/ticket-type.schema";
import type { LoteSugerido } from "@/lib/lotes-sugeridos";
import type { LoteIngresso, LotePayload, ModalidadeLote } from "@/types/lote-ingresso";
import {
  botaoPrimarioClassName,
  botaoSecundarioClassName,
  hintClassName,
  inputClassName,
  labelClassName,
  selectClassName,
} from "../editor/estilos";
import { getVendidos, MODALIDADES_OPCOES } from "./lotes.data";
import { getApiErrorMessage } from "@/lib/api/errors";

interface LoteFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Com lote, o modal é de edição; sem, de criação. */
  lote: LoteIngresso | null;
  /** Lote sugerido pelo assistente: pré-preenche a criação, e o que ele não informou fica em branco. */
  sugestao?: LoteSugerido | null;
  /** Deve resolver depois de salvar. Se rejeitar, o modal continua aberto e mostra o erro. */
  onSubmit: (payload: LotePayload) => Promise<void>;
}

const DESCRICAO_DICA: Record<ModalidadeLote, string> = {
  inteira: "Opcional. Aparece para o público abaixo do preço.",
  meia: "Explique quem tem direito e qual documento levar.",
  estudante: "Explique qual comprovante de estudante será pedido.",
  vip: "Liste os benefícios: é o que o público usa para decidir.",
  cortesia: "Opcional. Explique quem pode retirar a cortesia.",
};

const DESCRICAO_EXEMPLO: Record<ModalidadeLote, string> = {
  inteira: "Ex.: Acesso à pista e a todas as atrações.",
  meia: "Ex.: Para estudantes, pessoas idosas e PcD. Leve o documento que comprova o direito.",
  estudante: "Ex.: Leve a carteira de estudante válida ou o comprovante de matrícula.",
  vip: "Ex.: Área em frente ao palco, entrada sem fila e open bar de água e refrigerante.",
  cortesia: "Ex.: Para convidados da organização.",
};

function toFormValues(lote: LoteIngresso | null, sugestao: LoteSugerido | null): TicketTypeFormInputs {
  if (!lote && sugestao) {
    return {
      ...emptyTicketTypeForm,
      batch: sugestao.batch,
      modality: sugestao.modality ?? emptyTicketTypeForm.modality,
      price: sugestao.price === null ? "" : toPrecoInput(sugestao.price),
      quantity: sugestao.quantity === null ? "" : String(sugestao.quantity),
    };
  }
  if (!lote) return emptyTicketTypeForm;
  return {
    batch: lote.batch,
    modality: lote.modality,
    description: lote.description ?? "",
    price: toPrecoInput(lote.price),
    quantity: String(lote.quantity),
    salesStartDate: toDateTimeLocal(lote.salesStartDate),
    salesEndDate: toDateTimeLocal(lote.salesEndDate),
  };
}

/** Modal com o formulário de criação e edição de lote, validado pelo schema Zod. */
export function LoteFormModal({ open, onOpenChange, lote, sugestao = null, onSubmit }: LoteFormModalProps) {
  const formId = useId();
  const edicao = lote !== null;
  const vendidos = lote ? getVendidos(lote) : 0;
  const schema = useMemo(() => buildTicketTypeSchema(vendidos), [vendidos]);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TicketTypeFormInputs, unknown, TicketTypeFormValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: toFormValues(lote, sugestao),
  });

  // Cada abertura começa com os dados do lote escolhido (ou em branco).
  useEffect(() => {
    if (!open) return;
    reset(toFormValues(lote, sugestao));
  }, [open, lote, sugestao, reset]);

  const [batch, salesStartDate, modality, description] = useWatch({
    control,
    name: ["batch", "salesStartDate", "modality", "description"],
  });

  async function enviar(values: TicketTypeFormValues) {
    try {
      await onSubmit(toLotePayload(values));
    } catch (error) {
      setError("root", { message: getApiErrorMessage(error, "Não foi possível salvar o lote. Tente novamente.") });
    }
  }

  const batchError = errors.batch?.message;
  const modalityError = errors.modality?.message;
  const descriptionError = errors.description?.message;
  const priceError = errors.price?.message;
  const quantityError = errors.quantity?.message;
  const startError = errors.salesStartDate?.message;
  const endError = errors.salesEndDate?.message;
  const rootError = errors.root?.message;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      dismissible={!isSubmitting}
      title={edicao ? "Editar lote" : "Novo lote"}
      description={
        edicao && vendidos > 0
          ? `${vendidos} ${vendidos === 1 ? "ingresso já foi vendido" : "ingressos já foram vendidos"} neste lote.`
          : undefined
      }
      className="max-w-xl"
      footer={
        <>
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
            className={botaoSecundarioClassName}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={isSubmitting || batch.trim() === ""}
            aria-busy={isSubmitting}
            className={botaoPrimarioClassName}
          >
            {isSubmitting && <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
            {isSubmitting ? "Salvando..." : edicao ? "Salvar alterações" : "Criar lote"}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        aria-busy={isSubmitting}
        onSubmit={handleSubmit(enviar)}
        className="flex flex-col gap-4"
      >
        {rootError && (
          <p
            role="alert"
            className="rounded-lg border border-red-600/60 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-400/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {rootError}
          </p>
        )}

        <fieldset disabled={isSubmitting} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="sr-only">Dados do lote</legend>

          <div className="sm:col-span-2">
            <AuthField
              id="lote-nome"
              label="Nome do lote *"
              labelClassName={labelClassName}
              error={batchError}
              description={
                <span aria-live="polite" className={hintClassName}>
                  {batch.length} / {TICKET_TYPE_BATCH_MAX_LENGTH}
                </span>
              }
            >
              <AuthInput
                {...fieldA11y("lote-nome", batchError)}
                aria-required="true"
                placeholder="Ex.: 1º Lote Inteira"
                maxLength={TICKET_TYPE_BATCH_MAX_LENGTH}
                className={inputClassName}
                {...register("batch")}
              />
            </AuthField>
          </div>

          <AuthField id="lote-modalidade" label="Modalidade *" labelClassName={labelClassName} error={modalityError}>
            <select
              {...fieldA11y("lote-modalidade", modalityError)}
              aria-required="true"
              className={selectClassName}
              {...register("modality")}
            >
              {MODALIDADES_OPCOES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </AuthField>

          <AuthField
            id="lote-preco"
            label="Preço *"
            labelClassName={labelClassName}
            error={priceError}
            description={<span className={hintClassName}>Use 0 para ingressos gratuitos.</span>}
          >
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-hubee-neutral-300 dark:text-hubee-200"
              >
                R$
              </span>
              <AuthInput
                {...fieldA11y("lote-preco", priceError)}
                aria-required="true"
                inputMode="decimal"
                placeholder="0,00"
                className={`${inputClassName} pl-9`}
                {...register("price")}
              />
            </div>
          </AuthField>

          <AuthField
            id="lote-quantidade"
            label="Quantidade total *"
            labelClassName={labelClassName}
            error={quantityError}
            description={
              edicao && vendidos > 0 ? (
                <span className={hintClassName}>Mínimo de {vendidos}, o total já vendido.</span>
              ) : undefined
            }
          >
            <AuthInput
              {...fieldA11y("lote-quantidade", quantityError)}
              aria-required="true"
              inputMode="numeric"
              placeholder="Ex.: 200"
              className={inputClassName}
              {...register("quantity")}
            />
          </AuthField>

          <div className="sm:col-span-2">
            <AuthField
              id="lote-descricao"
              label="O que o lote inclui"
              labelClassName={labelClassName}
              error={descriptionError}
              description={
                <span aria-live="polite" className={hintClassName}>
                  {DESCRICAO_DICA[modality]} {description.length} / {TICKET_TYPE_DESCRIPTION_MAX_LENGTH}
                </span>
              }
            >
              <Textarea
                {...fieldA11y("lote-descricao", descriptionError)}
                rows={3}
                maxLength={TICKET_TYPE_DESCRIPTION_MAX_LENGTH}
                placeholder={DESCRICAO_EXEMPLO[modality]}
                className="min-h-20 rounded-lg border-hubee-neutral-50 bg-white text-hubee-800 placeholder:text-hubee-neutral-200 focus-visible:border-hubee-500 focus-visible:ring-hubee-500/30 dark:border-hubee-50/15 dark:bg-hubee-900 dark:text-hubee-50"
                {...register("description")}
              />
            </AuthField>
          </div>

          <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
            <AuthField
              id="lote-inicio-vendas"
              label="Início das vendas"
              labelClassName={labelClassName}
              error={startError}
            >
              <Controller
                control={control}
                name="salesStartDate"
                render={({ field }) => (
                  <DateTimePicker
                    {...fieldA11y("lote-inicio-vendas", startError)}
                    clearable
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={isSubmitting}
                  />
                )}
              />
            </AuthField>

            <AuthField
              id="lote-fim-vendas"
              label="Fim das vendas"
              labelClassName={labelClassName}
              error={endError}
            >
              <Controller
                control={control}
                name="salesEndDate"
                render={({ field }) => (
                  <DateTimePicker
                    {...fieldA11y("lote-fim-vendas", endError)}
                    clearable
                    mesInicial={salesStartDate}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={isSubmitting}
                  />
                )}
              />
            </AuthField>
          </div>
        </fieldset>

        <p className={hintClassName}>* Campos obrigatórios. Sem datas, o lote vende enquanto o evento estiver aberto.</p>
      </form>
    </Modal>
  );
}
