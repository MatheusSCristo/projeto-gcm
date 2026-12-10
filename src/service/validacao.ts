import { DadosInvalidosError } from "./erros.js";
import { TIPOS_PRODUTO, type TipoProduto } from "./produto.js";

/** Garante que o valor é um inteiro maior que zero (ex.: código, quantidade). */
export function exigirInteiroPositivo(valor: unknown, campo: string): number {
  if (typeof valor !== "number" || !Number.isInteger(valor)) {
    throw new DadosInvalidosError(`O campo '${campo}' deve ser um número inteiro`);
  }
  if (valor <= 0) {
    throw new DadosInvalidosError(`O campo '${campo}' deve ser maior que zero`);
  }
  return valor;
}

/** Garante que o valor é um número finito e não negativo (ex.: preço, que pode ser zero). */
export function exigirNumeroPositivo(valor: unknown, campo: string): number {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    throw new DadosInvalidosError(`O campo '${campo}' deve ser um número`);
  }
  if (valor < 0) {
    throw new DadosInvalidosError(`O campo '${campo}' não pode ser negativo`);
  }
  return valor;
}

export function exigirTipoProduto(valor: unknown): TipoProduto {
  if (valor === undefined) {
    return "NORMAL";
  }
  if (typeof valor !== "string" || !TIPOS_PRODUTO.includes(valor as TipoProduto)) {
    throw new DadosInvalidosError("O campo 'tipo' deve ser NORMAL, DESTAQUE ou IMPORTADO");
  }
  return valor as TipoProduto;
}

export function exigirTaxaReajuste(valor: unknown): number {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    throw new DadosInvalidosError("O campo 'taxa' deve ser um número");
  }
  if (valor <= -100) {
    throw new DadosInvalidosError("O campo 'taxa' deve ser maior que -100");
  }
  return valor;
}

export function exigirEstoqueInicial(valor: unknown): number {
  if (valor === undefined) {
    return 0;
  }
  if (typeof valor !== "number" || !Number.isInteger(valor)) {
    throw new DadosInvalidosError("O campo 'estoque' deve ser um número inteiro");
  }
  if (valor < 0) {
    throw new DadosInvalidosError("O campo 'estoque' não pode ser negativo");
  }
  return valor;
}
