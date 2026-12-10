import type { Produto } from "./produto.js";
import { ProdutoRepositoryMemoria, type ProdutoRepository } from "./produto-repository.js";
import {
  DadosInvalidosError,
  EstoqueInsuficienteError,
  ProdutoJaExisteError,
  ProdutoNaoEncontradoError,
} from "./erros.js";
import {
  exigirEstoqueInicial,
  exigirInteiroPositivo,
  exigirNumeroPositivo,
  exigirTaxaReajuste,
  exigirTipoProduto,
} from "./validacao.js";

const PONTUACAO_INICIAL_DESTAQUE = 10;
const UNIDADES_POR_PONTO = 10;

export interface EstoqueProduto {
  codigo: number;
  estoque: number;
}

export interface ItemVendido {
  codigo: number;
  quantidade: number;
  subtotal: number;
  estoque: number;
}

export interface ResultadoVenda {
  total: number;
  itens: ItemVendido[];
}

/**
 * Camada de serviço: concentra todas as regras de negócio da loja.
 * Não depende da API REST nem do front-end e pode ser usada diretamente (ex.: testes unitários).
 * Os parâmetros são `unknown` porque toda validação de presença e de tipo acontece aqui.
 */
export class LojaService {
  constructor(private readonly repositorio: ProdutoRepository = new ProdutoRepositoryMemoria()) {}

  /** Cria um produto com o código e o preço informados e estoque zero. */
  cadastrarProduto(codigo: unknown, preco: unknown, tipo?: unknown, estoque?: unknown): Produto {
    const cod = exigirInteiroPositivo(codigo, "codigo");
    const valor = exigirNumeroPositivo(preco, "preco");
    const tipoProduto = exigirTipoProduto(tipo);
    const estoqueInicial = exigirEstoqueInicial(estoque);
    if (this.repositorio.buscar(cod)) {
      throw new ProdutoJaExisteError(cod);
    }

    const produto: Produto = {
      codigo: cod,
      preco: valor,
      estoque: estoqueInicial,
      tipo: tipoProduto,
    };
    if (tipoProduto === "DESTAQUE") {
      produto.pontuacao = PONTUACAO_INICIAL_DESTAQUE;
    }
    this.repositorio.salvar(produto);
    return { ...produto };
  }

  /** Retorna a quantidade em estoque do produto. */
  consultarEstoque(codigo: unknown): EstoqueProduto {
    const cod = exigirInteiroPositivo(codigo, "codigo");
    const produto = this.repositorio.buscar(cod);
    if (!produto) {
      throw new ProdutoNaoEncontradoError(cod);
    }

    return { codigo: produto.codigo, estoque: produto.estoque };
  }

  /** Acrescenta a quantidade informada ao estoque do produto (reposição). */
  entradaEstoque(codigo: unknown, quantidade: unknown): EstoqueProduto {
    const cod = exigirInteiroPositivo(codigo, "codigo");
    const qtd = exigirInteiroPositivo(quantidade, "quantidade");
    const produto = this.repositorio.buscar(cod);
    if (!produto) {
      throw new ProdutoNaoEncontradoError(cod);
    }

    produto.estoque += qtd;
    this.repositorio.salvar(produto);
    return { codigo: produto.codigo, estoque: produto.estoque };
  }

  /**
   * Subtrai a quantidade informada do estoque do produto (perda, avaria ou ajuste).
   * A saída maior que o estoque é recusada e nada muda.
   */
  saidaEstoque(codigo: unknown, quantidade: unknown): EstoqueProduto {
    const cod = exigirInteiroPositivo(codigo, "codigo");
    const qtd = exigirInteiroPositivo(quantidade, "quantidade");
    const produto = this.repositorio.buscar(cod);
    if (!produto) {
      throw new ProdutoNaoEncontradoError(cod);
    }
    if (qtd > produto.estoque) {
      throw new EstoqueInsuficienteError(cod);
    }

    produto.estoque -= qtd;
    this.repositorio.salvar(produto);
    return { codigo: produto.codigo, estoque: produto.estoque };
  }

  /**
   * Dá baixa no estoque de cada item e calcula o total. Atômica: se um item for inválido
   * (campo inválido, produto inexistente ou estoque insuficiente), nada muda.
   */
  realizarVenda(itens: unknown): ResultadoVenda {
    if (!Array.isArray(itens) || itens.length === 0) {
      throw new DadosInvalidosError("O campo 'itens' deve ser uma lista não vazia");
    }

    // Toda a validação acontece antes de alterar qualquer estoque, para a venda ser atômica.
    // 1. Formato de cada item (400)
    const pedidos = itens.map((item, i) => {
      if (typeof item !== "object" || item === null) {
        throw new DadosInvalidosError(`O item ${i + 1} da venda é inválido`);
      }
      const { codigo, quantidade } = item as Record<string, unknown>;
      return {
        codigo: exigirInteiroPositivo(codigo, `itens[${i}].codigo`),
        quantidade: exigirInteiroPositivo(quantidade, `itens[${i}].quantidade`),
      };
    });

    // 2. Existência de todos os produtos (404)
    const produtos = pedidos.map(({ codigo }) => {
      const produto = this.repositorio.buscar(codigo);
      if (!produto) {
        throw new ProdutoNaoEncontradoError(codigo);
      }
      return produto;
    });

    // 3. Estoque suficiente para cada produto, somando os itens repetidos (409)
    const quantidadePorCodigo = new Map<number, number>();
    for (const { codigo, quantidade } of pedidos) {
      quantidadePorCodigo.set(codigo, (quantidadePorCodigo.get(codigo) ?? 0) + quantidade);
    }
    for (const [i, { codigo }] of pedidos.entries()) {
      if ((quantidadePorCodigo.get(codigo) ?? 0) > produtos[i].estoque) {
        throw new EstoqueInsuficienteError(codigo);
      }
    }

    // 4. Baixa no estoque e cálculo dos valores (em centavos, para evitar erro de ponto flutuante)
    let totalCentavos = 0;
    const vendidos = pedidos.map(({ codigo, quantidade }, i) => {
      const produto = produtos[i];
      produto.estoque -= quantidade;
      this.repositorio.salvar(produto);

      const subtotalCentavos = emCentavos(produto.preco) * quantidade;
      totalCentavos += subtotalCentavos;
      return { codigo, quantidade, subtotal: subtotalCentavos / 100, estoque: produto.estoque };
    });

    for (const produto of new Set(produtos)) {
      if (produto.tipo === "DESTAQUE") {
        const unidades = quantidadePorCodigo.get(produto.codigo) ?? 0;
        produto.pontuacao = (produto.pontuacao ?? 0) + Math.floor(unidades / UNIDADES_POR_PONTO);
        this.repositorio.salvar(produto);
      }
    }

    return { total: totalCentavos / 100, itens: vendidos };
  }

  reajustarPrecoImportados(taxa: unknown): Produto[] {
    const percentual = exigirTaxaReajuste(taxa);
    const importados = this.repositorio.listar().filter((produto) => produto.tipo === "IMPORTADO");

    return importados.map((produto) => {
      produto.preco = Math.round(emCentavos(produto.preco) * (1 + percentual / 100)) / 100;
      this.repositorio.salvar(produto);
      return { ...produto };
    });
  }
}

function emCentavos(valor: number): number {
  return Math.round(valor * 100);
}
