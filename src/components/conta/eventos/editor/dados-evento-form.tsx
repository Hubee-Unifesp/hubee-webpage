"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Loader2, Plus } from "lucide-react";
import { AuthField, AuthInput, fieldA11y } from "@/components/auth/auth-field";
import { DateTimePicker, formatDateTimeLabel } from "@/components/date-time-picker";
import { categoryConfig } from "@/components/home/events/categories.config";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useProtecaoEvento, type ProtecaoEvento } from "@/hooks/useProtecaoEvento";
import { arquivoDoRascunho, lerRascunhoEvento, type RascunhoEvento } from "@/lib/rascunho-evento";
import {
  AGE_RATINGS,
  EVENT_CATEGORIES,
  EVENT_EDITION_MAX_LENGTH,
  EVENT_NAME_MAX_LENGTH,
  eventSchema,
  toEventFormValues,
  toEventPayload,
  type EventFormInputs,
  type EventFormValues,
} from "@/lib/validations/event.schema";
import type { EventoEditavel, EventoPayload, LocalEvento, LocalPayload } from "@/types/evento-editor";
import { CadastrarLocalModal } from "./cadastrar-local-modal";
import { CapaUpload } from "./capa-upload";
import { DESTINOS, montarPreviaCapa, type FluxoCriacao } from "./evento-editor.data";
import {
  acoesEtapaClassName,
  botaoPrimarioClassName,
  botaoSecundarioClassName,
  botaoTextoClassName,
  hintClassName,
  inputClassName,
  labelClassName,
  selectClassName,
} from "./estilos";
import { SecaoFormulario } from "./secao-formulario";

interface DadosEventoFormProps {
  evento: EventoEditavel | null;
  locais: readonly LocalEvento[];
  organizerId: string;
  organizacaoNome?: string;
  somenteLeitura: boolean;
  rascunhoId: string;
  onProtecaoChange: (protecao: ProtecaoEvento | null) => void;
  onCriarLocal: (payload: LocalPayload) => Promise<LocalEvento | null>;
  onSubmit: (payload: EventoPayload, capa: File | null, destino?: FluxoCriacao) => Promise<void>;
  onContinuar: () => void;
  destinoPrincipal?: FluxoCriacao;
}

export function DadosEventoForm({
  evento,
  locais,
  organizerId,
  organizacaoNome,
  somenteLeitura,
  rascunhoId,
  onProtecaoChange,
  onCriarLocal,
  onSubmit,
  onContinuar,
  destinoPrincipal = "planejamento",
}: DadosEventoFormProps) {
  const { user } = useAuth();
  const chaveRascunho = `hubee:evento-form:${user?.id}:${organizerId}:${rascunhoId}`;
  const base = toEventFormValues(evento);
  const [recuperado] = useState(() => {
    if (somenteLeitura || typeof window === "undefined") return null;
    try {
      const dados = lerRascunhoEvento(sessionStorage.getItem(chaveRascunho), base);
      return dados ? { dados, arquivo: arquivoDoRascunho(dados.capa) } : null;
    } catch { return null; }
  });
  const [capa, setCapa] = useState<File | null>(() => recuperado?.arquivo ?? null);
  const [cadastrandoLocal, setCadastrandoLocal] = useState(false);
  const [destinoEnviando, setDestinoEnviando] = useState<FluxoCriacao | null>(null);

  const {
    control,
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EventFormInputs, unknown, EventFormValues>({
    resolver: zodResolver(eventSchema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: recuperado?.dados.valores ?? base,
  });

  const valores = useWatch({ control }) as EventFormInputs;
  const { name, startDate, venueId, edition, category, ageRating, endDate } = valores;
  const alterado = !somenteLeitura && (JSON.stringify(valores) !== JSON.stringify(base) || capa !== null);
  const protecao = useProtecaoEvento(alterado, chaveRascunho, isSubmitting);

  useEffect(() => {
    onProtecaoChange(protecao);
    return () => onProtecaoChange(null);
  }, [onProtecaoChange, protecao]);

  const baseJson = JSON.stringify(base);
  const valoresJson = JSON.stringify(valores);
  useEffect(() => {
    let ativo = true;
    const leitor = new FileReader();
    function gravar(capaSalva: RascunhoEvento["capa"]) {
      if (!ativo) return;
      try {
        if (!alterado) sessionStorage.removeItem(chaveRascunho);
        else sessionStorage.setItem(chaveRascunho, JSON.stringify({
          versao: 1,
          base: JSON.parse(baseJson),
          valores: JSON.parse(valoresJson),
          capa: capaSalva,
        } satisfies RascunhoEvento));
      } catch { /* A confirmação de saída continua protegendo quando o storage estiver indisponível. */ }
    }
    // Os campos são gravados imediatamente; a capa processada entra assim que a leitura terminar.
    gravar(capa && capa === recuperado?.arquivo ? recuperado.dados.capa : null);
    if (capa) {
      leitor.onload = () => gravar({ nome: capa.name, dados: String(leitor.result) });
      leitor.readAsDataURL(capa);
    }
    return () => {
      ativo = false;
      if (leitor.readyState === FileReader.LOADING) leitor.abort();
    };
  }, [alterado, baseJson, valoresJson, capa, chaveRascunho, recuperado]);
  const local = locais.find((item) => item.id === venueId) ?? null;

  async function cadastrarLocal(payload: LocalPayload): Promise<boolean> {
    const novo = await onCriarLocal(payload);
    if (!novo) return false;
    setValue("venueId", novo.id, { shouldDirty: true, shouldValidate: true });
    setCadastrandoLocal(false);
    return true;
  }

  async function enviar(values: EventFormValues, destino?: FluxoCriacao) {
    setDestinoEnviando(destino ?? null);
    try {
      await onSubmit(toEventPayload(values, organizerId), capa, destino);
    } finally {
      setDestinoEnviando(null);
    }
  }

  const criando = evento === null && !somenteLeitura;
  const destinoSecundario: FluxoCriacao = destinoPrincipal === "venda" ? "planejamento" : "venda";

  const bloqueado = somenteLeitura || isSubmitting;
  const nameError = errors.name?.message;
  const editionError = errors.edition?.message;
  const startError = errors.startDate?.message;
  const endError = errors.endDate?.message;
  const salesError = errors.salesStartDate?.message;
  const venueError = errors.venueId?.message;

  return (
    <form
      noValidate
      aria-busy={isSubmitting}
      onSubmit={
        somenteLeitura
          ? (event) => event.preventDefault()
          : handleSubmit((values) => enviar(values, criando ? destinoPrincipal : undefined))
      }
      className="flex flex-col gap-4"
    >
      {alterado && (
        <p role="status" className="rounded-lg bg-hubee-100 px-4 py-3 text-sm dark:bg-hubee-850">
          {recuperado ? "Preenchimento recuperado nesta aba. " : ""}
          Você tem alterações não salvas. Salve e continue para enviá-las.
        </p>
      )}
      <SecaoFormulario
        titulo="Informações básicas"
        descricao="É o que o público vê na página do evento."
        resumo={name.trim() || "Nome, categoria e descrição"}
        inicialmenteAberta
        forcarAberta={Boolean(nameError || editionError)}
      >
        <fieldset disabled={bloqueado} className="grid min-w-0 gap-4 md:grid-cols-2">
          <legend className="sr-only">Informações básicas</legend>

          <div className="md:col-span-2">
            <AuthField
              id="evento-nome"
              label="Nome do evento *"
              labelClassName={labelClassName}
              error={nameError}
              description={
                <span className="flex flex-wrap items-center justify-end gap-2" aria-live="polite">
                  <span>
                    {name.length} / {EVENT_NAME_MAX_LENGTH}
                  </span>
                </span>
              }
            >
              <AuthInput
                {...fieldA11y("evento-nome", nameError)}
                aria-required="true"
                placeholder="Ex.: Hubee Tech Summit"
                maxLength={EVENT_NAME_MAX_LENGTH}
                className={inputClassName}
                {...register("name")}
              />
            </AuthField>
          </div>

          <div>
            <AuthField id="evento-categoria" label="Categoria" labelClassName={labelClassName}>
              <select id="evento-categoria" className={selectClassName} {...register("category")}>
                <option value="">Selecione</option>
                {EVENT_CATEGORIES.map((categoria) => (
                  <option key={categoria} value={categoria}>
                    {categoryConfig[categoria].label}
                  </option>
                ))}
              </select>
            </AuthField>
          </div>

          <div>
            <AuthField id="evento-edicao" label="Edição" labelClassName={labelClassName} error={editionError}>
              <AuthInput
                {...fieldA11y("evento-edicao", editionError)}
                placeholder="Ex.: 3ª edição"
                maxLength={EVENT_EDITION_MAX_LENGTH}
                className={inputClassName}
                {...register("edition")}
              />
            </AuthField>
          </div>

          <div className="flex flex-col gap-1 md:col-span-2">
            <span id="evento-classificacao" className={cn(labelClassName, "text-hubee-800 dark:text-hubee-50")}>
              Classificação indicativa
            </span>
            <Controller
              control={control}
              name="ageRating"
              render={({ field }) => (
                <div
                  role="group"
                  aria-labelledby="evento-classificacao"
                  className="grid grid-cols-6 gap-1.5 rounded-lg"
                >
                  {AGE_RATINGS.map((rating) => {
                    const ativo = field.value === rating;
                    return (
                      <button
                        key={rating}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => field.onChange(ativo ? "" : rating)}
                        className={cn(
                          "h-11 min-w-0 cursor-pointer rounded-lg border text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-hubee-500/40 disabled:cursor-not-allowed disabled:opacity-60",
                          ativo
                            ? "border-hubee-800 bg-hubee-800 text-hubee-50 dark:border-hubee-400 dark:bg-hubee-400 dark:text-hubee-800"
                            : "border-hubee-300 bg-white text-hubee-800 hover:bg-hubee-100 dark:border-hubee-50/15 dark:bg-hubee-900 dark:text-hubee-50 dark:hover:bg-hubee-50/10",
                        )}
                      >
                        {rating}
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </div>

          <div className="md:col-span-2">
            <AuthField id="evento-descricao" label="Descrição" labelClassName={labelClassName}>
              <Textarea
                id="evento-descricao"
                rows={4}
                placeholder="Conte o que vai acontecer, quem participa e o que o público precisa saber."
                className="min-h-24 rounded-lg border-hubee-neutral-50 bg-white text-hubee-800 placeholder:text-hubee-neutral-200 focus-visible:border-hubee-500 focus-visible:ring-hubee-500/30 dark:border-hubee-50/15 dark:bg-hubee-900 dark:text-hubee-50"
                {...register("description")}
              />
            </AuthField>
          </div>
        </fieldset>
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Capa"
        descricao="Opcional. Sem capa, a página do evento usa o fundo padrão do Hubee."
        resumo={capa ? "Nova imagem escolhida" : evento?.photoUrl ? "Imagem enviada" : "Opcional"}
      >
        <CapaUpload
          photoUrl={capa && capa === recuperado?.arquivo ? recuperado.dados.capa?.dados ?? null : evento?.photoUrl ?? null}
          arquivo={capa}
          onChange={setCapa}
          previa={montarPreviaCapa({
            name,
            edition,
            category,
            ageRating,
            startDate,
            endDate,
            venueName: local?.nome,
            organizerName: organizacaoNome,
            lotes: evento?.lotes,
          })}
          disabled={bloqueado}
        />
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Data e horário"
        resumo={formatDateTimeLabel(startDate) ?? "Início, término e vendas"}
        forcarAberta={Boolean(startError || endError || salesError)}
      >
        <fieldset disabled={bloqueado} className="grid min-w-0 gap-4 md:grid-cols-3">
          <legend className="sr-only">Data e horário</legend>
          <AuthField id="evento-inicio" label="Início do evento *" labelClassName={labelClassName} error={startError}>
            <Controller
              control={control}
              name="startDate"
              render={({ field }) => (
                <DateTimePicker
                  {...fieldA11y("evento-inicio", startError)}
                  aria-required="true"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={bloqueado}
                />
              )}
            />
          </AuthField>
          <AuthField id="evento-termino" label="Término do evento *" labelClassName={labelClassName} error={endError}>
            <Controller
              control={control}
              name="endDate"
              render={({ field }) => (
                <DateTimePicker
                  {...fieldA11y("evento-termino", endError)}
                  aria-required="true"
                  mesInicial={startDate}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={bloqueado}
                />
              )}
            />
          </AuthField>
          <AuthField
            id="evento-vendas"
            label="Início das vendas"
            labelClassName={labelClassName}
            error={salesError}
            description={<span className={hintClassName}>Sem data, as vendas abrem quando o evento for publicado.</span>}
          >
            <Controller
              control={control}
              name="salesStartDate"
              render={({ field }) => (
                <DateTimePicker
                  {...fieldA11y("evento-vendas", salesError)}
                  clearable
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={bloqueado}
                />
              )}
            />
          </AuthField>
        </fieldset>
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Local"
        resumo={local?.nome ?? "Selecione um local"}
        forcarAberta={Boolean(venueError)}
      >
        <fieldset disabled={bloqueado} className="grid min-w-0 gap-4 md:grid-cols-2">
          <legend className="sr-only">Local</legend>
          <AuthField id="evento-local" label="Local do evento *" labelClassName={labelClassName} error={venueError}>
            <select
              {...fieldA11y("evento-local", venueError)}
              aria-required="true"
              className={selectClassName}
              {...register("venueId")}
            >
              <option value="">Selecione um local</option>
              {locais.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nome}
                </option>
              ))}
            </select>
          </AuthField>
          {local ? (
            <div className="flex flex-col justify-center gap-0.5 rounded-lg bg-hubee-100 px-3 py-2.5 text-sm dark:bg-hubee-850">
              <span className="font-semibold">{local.nome}</span>
              <span className="text-xs">Capacidade máxima: {local.capacidade.toLocaleString("pt-BR")} pessoas</span>
            </div>
          ) : (
            <span aria-hidden="true" className="hidden md:block" />
          )}
          {!somenteLeitura && (
            <div className="flex flex-wrap items-center gap-x-2 md:col-span-2">
              <span className={hintClassName}>Não encontrou o local?</span>
              <Button
                type="button"
                onClick={() => setCadastrandoLocal(true)}
                className={cn(botaoTextoClassName, "h-9 bg-transparent px-2")}
              >
                <Plus aria-hidden="true" className="size-4" />
                Cadastrar novo local
              </Button>
            </div>
          )}
        </fieldset>
        {!somenteLeitura && (
          <CadastrarLocalModal open={cadastrandoLocal} onOpenChange={setCadastrandoLocal} onSubmit={cadastrarLocal} />
        )}
      </SecaoFormulario>

      {criando && (
        <p id="destino-criacao-dica" className="text-xs text-hubee-750 sm:text-right dark:text-hubee-200">
          O rascunho é salvo nos dois caminhos. {DESTINOS.planejamento.dica} {DESTINOS.venda.dica}
        </p>
      )}

      <div className={acoesEtapaClassName}>
        <Button asChild className={cn(botaoTextoClassName, "bg-transparent sm:mr-auto")}>
          <Link href="/meus-eventos">Cancelar</Link>
        </Button>
        {somenteLeitura ? (
          <Button type="button" onClick={onContinuar} className={botaoPrimarioClassName}>
            Ver ingressos
          </Button>
        ) : criando ? (
          <>
            <Button
              type="button"
              disabled={isSubmitting}
              aria-busy={destinoEnviando === destinoSecundario}
              aria-describedby="destino-criacao-dica"
              onClick={handleSubmit((values) => enviar(values, destinoSecundario))}
              className={botaoSecundarioClassName}
            >
              {destinoEnviando === destinoSecundario && (
                <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
              )}
              {destinoEnviando === destinoSecundario ? "Salvando..." : DESTINOS[destinoSecundario].rotulo}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              aria-busy={destinoEnviando === destinoPrincipal}
              aria-describedby="destino-criacao-dica"
              className={botaoPrimarioClassName}
            >
              {destinoEnviando === destinoPrincipal && (
                <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
              )}
              {destinoEnviando === destinoPrincipal ? "Salvando..." : DESTINOS[destinoPrincipal].rotulo}
            </Button>
          </>
        ) : (
          <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={botaoPrimarioClassName}>
            {isSubmitting && <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
            {isSubmitting ? "Salvando..." : evento ? "Salvar e continuar" : "Criar rascunho e continuar"}
          </Button>
        )}
      </div>
    </form>
  );
}
