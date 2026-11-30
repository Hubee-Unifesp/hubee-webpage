"use client";

import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { UserRoundCheck } from "lucide-react";
import { AuthField, AuthInput, fieldA11y } from "@/components/auth/auth-field";
import { ContaCard } from "@/components/conta/conta-card";
import { fieldInputClassName, fieldLabelClassName } from "@/components/conta/perfil/perfil-styles";
import { formatCpf, type CheckoutFormInputs } from "@/lib/validations/checkout.schema";

interface CompleteProfileCardProps {
  control: Control<CheckoutFormInputs>;
  register: UseFormRegister<CheckoutFormInputs>;
  errors: FieldErrors<CheckoutFormInputs>;
  pedirCpf: boolean;
  pedirNascimento: boolean;
  disabled?: boolean;
}

export const COMPLETE_PROFILE_ID = "checkout-completar-perfil";

/** Dados que a conta precisa ter para comprar. Ficam salvos no perfil antes de criar o pedido. */
export function CompleteProfileCard({
  control,
  register,
  errors,
  pedirCpf,
  pedirNascimento,
  disabled = false,
}: CompleteProfileCardProps) {
  const faltando = [pedirCpf && "CPF", pedirNascimento && "data de nascimento"].filter(Boolean).join(" e ");

  return (
    <div id={COMPLETE_PROFILE_ID} tabIndex={-1} className="scroll-mt-24 outline-none">
      <ContaCard
        title="Complete seu perfil"
        description={`Para comprar ingressos, sua conta precisa de ${faltando}. Os dados ficam salvos no seu perfil.`}
      >
        <fieldset disabled={disabled} className="flex flex-col gap-4">
          <legend className="sr-only">Dados do perfil para compra</legend>

          <div className="flex items-start gap-2.5 rounded-lg border border-hubee-400 bg-[#FFF9E6] p-3 text-xs text-hubee-750 dark:border-hubee-400/35 dark:bg-hubee-850 dark:text-hubee-200">
            <UserRoundCheck aria-hidden="true" className="mt-px size-4 shrink-0 text-hubee-800 dark:text-hubee-400" />
            <span>Você só precisa informar isso uma vez. O CPF não pode ser alterado depois.</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {pedirCpf && (
              <AuthField
                id="checkout-perfil-cpf"
                label="Seu CPF"
                labelClassName={fieldLabelClassName}
                error={errors.profileCpf?.message}
              >
                <Controller
                  control={control}
                  name="profileCpf"
                  render={({ field }) => (
                    <AuthInput
                      {...fieldA11y("checkout-perfil-cpf", errors.profileCpf?.message)}
                      aria-required="true"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="000.000.000-00"
                      className={fieldInputClassName}
                      name={field.name}
                      ref={field.ref}
                      value={field.value}
                      onBlur={field.onBlur}
                      onChange={(event) => field.onChange(formatCpf(event.target.value))}
                    />
                  )}
                />
              </AuthField>
            )}

            {pedirNascimento && (
              <AuthField
                id="checkout-nascimento"
                label="Data de Nascimento"
                labelClassName={fieldLabelClassName}
                error={errors.birthDate?.message}
              >
                <AuthInput
                  {...fieldA11y("checkout-nascimento", errors.birthDate?.message)}
                  aria-required="true"
                  type="date"
                  autoComplete="bday"
                  max={new Date().toISOString().split("T")[0]}
                  className={fieldInputClassName}
                  {...register("birthDate")}
                />
              </AuthField>
            )}
          </div>
        </fieldset>
      </ContaCard>
    </div>
  );
}
