import { describe, expect, it } from "vitest";
import {
  checkoutSchema,
  formatCardExpiry,
  formatCardNumber,
  formatCpf,
  formatPhone,
  maskCpfForDisplay,
  type CheckoutFormInputs,
} from "./checkout.schema";

const validPixBase: CheckoutFormInputs = {
  useAccountData: true,
  fullName: "Gustavo Baptistella Ocampo",
  email: "gustavo@unifesp.br",
  cpf: "529.982.247-25",
  phone: "(11) 99999-9999",
  requireProfileCpf: false,
  profileCpf: "",
  requireBirthDate: false,
  birthDate: "",
  paymentMethod: "pix",
  cardNumber: "",
  cardHolder: "",
  cardExpiry: "",
  cardCvv: "",
  acceptTerms: true,
};

describe("checkoutSchema", () => {
  it("aceita checkout via PIX sem exigir dados de cartao", () => {
    const result = checkoutSchema.safeParse(validPixBase);
    expect(result.success).toBe(true);
  });

  it("exige CPF, telefone e aceite dos termos", () => {
    const result = checkoutSchema.safeParse({
      ...validPixBase,
      cpf: "123",
      phone: "9999",
      acceptTerms: false,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain("cpf");
      expect(paths).toContain("phone");
      expect(paths).toContain("acceptTerms");
    }
  });

  it("recusa CPF com 11 dígitos mas dígito verificador inválido", () => {
    const result = checkoutSchema.safeParse({ ...validPixBase, cpf: "123.456.789-01" });

    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].message).toBe("CPF inválido.");
  });

  it("exige data de nascimento válida e não futura só quando a conta não tem", () => {
    const issue = (birthDate: string) => {
      const result = checkoutSchema.safeParse({ ...validPixBase, requireBirthDate: true, birthDate });
      return result.success ? null : result.error.issues.find((item) => item.path[0] === "birthDate")?.message;
    };

    expect(issue("")).toBe("Informe sua data de nascimento.");
    expect(issue("2099-01-01")).toBe("A data de nascimento não pode estar no futuro.");
    expect(issue("1998-05-15")).toBeNull();
    expect(checkoutSchema.safeParse({ ...validPixBase, requireBirthDate: false, birthDate: "" }).success).toBe(true);
  });

  it("exige o CPF do perfil só quando a conta não tem", () => {
    const issue = (profileCpf: string) => {
      const result = checkoutSchema.safeParse({ ...validPixBase, requireProfileCpf: true, profileCpf });
      return result.success ? null : result.error.issues.find((item) => item.path[0] === "profileCpf")?.message;
    };

    expect(issue("")).toBe("Informe um CPF válido com 11 dígitos.");
    expect(issue("123.456.789-01")).toBe("CPF inválido.");
    expect(issue("529.982.247-25")).toBeNull();
    expect(checkoutSchema.safeParse({ ...validPixBase, profileCpf: "" }).success).toBe(true);
  });

  it("valida campos do cartao quando paymentMethod e card", () => {
    const invalidCard = checkoutSchema.safeParse({
      ...validPixBase,
      paymentMethod: "card",
    });

    expect(invalidCard.success).toBe(false);
    if (!invalidCard.success) {
      const paths = invalidCard.error.issues.map((issue) => issue.path[0]);
      expect(paths).toEqual(
        expect.arrayContaining(["cardNumber", "cardHolder", "cardExpiry", "cardCvv"]),
      );
    }

    const validCard = checkoutSchema.safeParse({
      ...validPixBase,
      paymentMethod: "card",
      cardNumber: "4242 4242 4242 4242",
      cardHolder: "GUSTAVO B OCAMPO",
      cardExpiry: "12/29",
      cardCvv: "123",
    });

    expect(validCard.success).toBe(true);
  });

  it("formata mascaras de CPF, telefone, cartao e validade", () => {
    expect(formatCpf("12345678901")).toBe("123.456.789-01");
    expect(maskCpfForDisplay("123.456.789-01")).toBe("***.456.789-**");
    expect(formatPhone("11988887777")).toBe("(11) 98888-7777");
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
    expect(formatCardExpiry("1128")).toBe("11/28");
  });
});
