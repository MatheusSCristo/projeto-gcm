export const TIPOS_PRODUTO = ["NORMAL", "DESTAQUE", "IMPORTADO"] as const;

export type TipoProduto = (typeof TIPOS_PRODUTO)[number];

export interface Produto {
  codigo: number;
  preco: number;
  estoque: number;
  tipo: TipoProduto;
  pontuacao?: number;
}
