"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthField, AuthInput, fieldA11y } from "@/components/auth/auth-field";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  parsePrecoBRL,
  TICKET_TYPE_DESCRIPTION_MAX_LENGTH,
  TICKET_TYPE_PRICE_MAX,
  TICKET_TYPE_QUANTITY_MAX,
  toPrecoInput,
} from "@/lib/validations/ticket-type.schema";
import type { CategoriaPayload, LoteEvento, LoteIngresso, ModalidadeLote } from "@/types/lote-ingresso";
import {
  botaoPrimarioClassName,
  botaoSecundarioClassName,
  hintClassName,
  inputClassName,
  labelClassName,
  selectClassName,
} from "../editor/estilos";
import { getVendidos, MODALIDADE_LABEL, modalidadesLivres } from "./lotes.data";

interface CategoriaFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lote: LoteEvento | null;
  categoria: LoteIngresso | null;
  onSubmit: (payload: Omit<CategoriaPayload, "batchId">) => Promise<void>;
}

type Campo = "modalidade" | "preco" | "quantidade" | "descricao" | "geral";

export function validarCategoria(
  dados: { modalidade: string; preco: string; quantidade: string; descricao: string },
  vendidos = 0,
): { erros: Partial<Record<Campo, string>>; payload: Omit<CategoriaPayload, "batchId"> | null } {
  const erros: Partial<Record<Campo, string>> = {};
  if (!dados.modalidade) erros.modalidade = "Escolha a categoria.";
  const preco = dados.preco.trim() ? parsePrecoBRL(dados.preco) : null;
  if (!dados.preco.trim()) erros.preco = "O preço é obrigatório. Use 0 para gratuito.";
  else if (preco === null) erros.preco = "Informe um valor válido, com até 2 casas decimais.";
  else if (preco > TICKET_TYPE_PRICE_MAX) erros.preco = "O preço informado é alto demais.";
  const texto = dados.quantidade.trim();
  const quantidade = /^\d+$/.test(texto) ? Number(texto) : null;
  if (!texto) erros.quantidade = "A quantidade é obrigatória.";
  else if (quantidade === null) erros.quantidade = "Use um número inteiro, sem negativos.";
  else if (quantidade > TICKET_TYPE_QUANTITY_MAX) erros.quantidade = "A quantidade informada é alta demais.";
  else if (quantidade < vendidos) erros.quantidade = `Não pode ser menor que os ${vendidos} já vendidos.`;
  const descricao = dados.descricao.trim();
  if (descricao.length > TICKET_TYPE_DESCRIPTION_MAX_LENGTH) {
    erros.descricao = `A descrição deve ter no máximo ${TICKET_TYPE_DESCRIPTION_MAX_LENGTH} caracteres.`;
  }
  if (Object.keys(erros).length > 0 || preco === null || quantidade === null) return { erros, payload: null };
  return {
    erros,
    payload: {
      modality: dados.modalidade as ModalidadeLote,
      price: preco,
      quantity: quantidade,
      description: descricao || null,
    },
  };
}

export function CategoriaFormModal(props: CategoriaFormModalProps) {
  if (!props.open) return null;
  return <CategoriaForm key={`${props.lote?.id ?? ""}-${props.categoria?.id ?? "nova"}`} {...props} />;
}

function CategoriaForm({ open, onOpenChange, lote, categoria, onSubmit }: CategoriaFormModalProps) {
  const formId = useId();
  const opcoes = lote ? modalidadesLivres(lote, categoria?.modality) : [];
  const [modalidade, setModalidade] = useState<string>(categoria?.modality ?? opcoes[0] ?? "");
  const [preco, setPreco] = useState(categoria ? toPrecoInput(categoria.price) : "");
  const [quantidade, setQuantidade] = useState(categoria ? String(categoria.quantity) : "");
  const [descricao, setDescricao] = useState(categoria?.description ?? "");
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({});
  const [salvando, setSalvando] = useState(false);
  const vendidos = categoria ? getVendidos(categoria) : 0;

  async function enviar(event: React.FormEvent) {
    event.preventDefault();
    const { erros: validacao, payload } = validarCategoria({ modalidade, preco, quantidade, descricao }, vendidos);
    setErros(validacao);
    if (!payload) return;
    setSalvando(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      setErros({ geral: getApiErrorMessage(error, "Não foi possível salvar a categoria. Tente novamente.") });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      dismissible={!salvando}
      title={categoria ? "Editar categoria" : `Nova categoria no ${lote?.name ?? "lote"}`}
      description={vendidos > 0 ? `${vendidos} ${vendidos === 1 ? "ingresso já foi vendido" : "ingressos já foram vendidos"} nesta categoria.` : undefined}
      className="max-w-lg"
      footer={
        <>
          <Button type="button" disabled={salvando} onClick={() => onOpenChange(false)} className={botaoSecundarioClassName}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} disabled={salvando || opcoes.length === 0} aria-busy={salvando} className={botaoPrimarioClassName}>
            {salvando && <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
            {categoria ? "Salvar categoria" : "Adicionar categoria"}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={enviar} className="grid gap-4 sm:grid-cols-2">
        {erros.geral && (
          <p role="alert" className="rounded-lg border border-red-600/60 bg-red-50 px-3 py-2.5 text-sm text-red-700 sm:col-span-2 dark:border-red-400/60 dark:bg-red-950/50 dark:text-red-300">
            {erros.geral}
          </p>
        )}
        <div className="sm:col-span-2">
          <AuthField
            id="categoria-modalidade"
            label="Categoria *"
            labelClassName={labelClassName}
            error={erros.modalidade}
            description={<span className={hintClassName}>Cada categoria aparece uma vez por lote.</span>}
          >
            <select
              {...fieldA11y("categoria-modalidade", erros.modalidade)}
              value={modalidade}
              onChange={(event) => setModalidade(event.target.value)}
              className={selectClassName}
            >
              {opcoes.map((opcao) => (
                <option key={opcao} value={opcao}>
                  {MODALIDADE_LABEL[opcao]}
                </option>
              ))}
            </select>
          </AuthField>
        </div>
        <AuthField
          id="categoria-preco"
          label="Preço *"
          labelClassName={labelClassName}
          error={erros.preco}
          description={<span className={hintClassName}>Use 0 para gratuito.</span>}
        >
          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-hubee-neutral-300 dark:text-hubee-200">
              R$
            </span>
            <AuthInput
              {...fieldA11y("categoria-preco", erros.preco)}
              inputMode="decimal"
              placeholder="0,00"
              value={preco}
              onChange={(event) => setPreco(event.target.value)}
              className={`${inputClassName} pl-9`}
            />
          </div>
        </AuthField>
        <AuthField id="categoria-quantidade" label="Quantidade *" labelClassName={labelClassName} error={erros.quantidade}>
          <AuthInput
            {...fieldA11y("categoria-quantidade", erros.quantidade)}
            inputMode="numeric"
            placeholder="Ex.: 200"
            value={quantidade}
            onChange={(event) => setQuantidade(event.target.value)}
            className={inputClassName}
          />
        </AuthField>
        <div className="sm:col-span-2">
          <AuthField
            id="categoria-descricao"
            label="O que a categoria inclui"
            labelClassName={labelClassName}
            error={erros.descricao}
            description={
              <span className={hintClassName}>
                Opcional. Ex.: benefícios do VIP ou o documento exigido na meia. {descricao.length} / {TICKET_TYPE_DESCRIPTION_MAX_LENGTH}
              </span>
            }
          >
            <Textarea
              {...fieldA11y("categoria-descricao", erros.descricao)}
              rows={3}
              maxLength={TICKET_TYPE_DESCRIPTION_MAX_LENGTH}
              value={descricao}
              onChange={(event) => setDescricao(event.target.value)}
              className="min-h-20 rounded-lg border-hubee-neutral-50 bg-white text-hubee-800 placeholder:text-hubee-neutral-200 focus-visible:border-hubee-500 focus-visible:ring-hubee-500/30 dark:border-hubee-50/15 dark:bg-hubee-900 dark:text-hubee-50"
            />
          </AuthField>
        </div>
      </form>
    </Modal>
  );
}
