import { describe, expect, it } from "vitest";
import { LojaService } from "../src/service/loja-service.js";
import { ProdutoRepositoryMemoria } from "../src/service/produto-repository.js";
import {
  DadosInvalidosError,
  EstoqueInsuficienteError,
  ProdutoJaExisteError,
  ProdutoNaoEncontradoError,
} from "../src/service/erros.js";

function lojaComProduto(codigo: number, preco: number, estoque: number): LojaService {
  const loja = new LojaService();
  loja.cadastrarProduto(codigo, preco);
  if (estoque > 0) {
    loja.entradaEstoque(codigo, estoque);
  }
  return loja;
}

describe("Cadastrar Produto", () => {
  it("cria o produto com o código e o preço informados e estoque zero", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 59.9)).toEqual({
      codigo: 123,
      preco: 59.9,
      estoque: 0,
      tipo: "NORMAL",
    });
    expect(loja.consultarEstoque(123)).toEqual({ codigo: 123, estoque: 0 });
  });

  it("rejeita código já cadastrado", () => {
    const loja = lojaComProduto(123, 59.9, 0);

    expect(() => loja.cadastrarProduto(123, 10)).toThrow(ProdutoJaExisteError);
  });

  it("cadastra produto normal quando o tipo é informado", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 59.9, "NORMAL")).toEqual({
      codigo: 123,
      preco: 59.9,
      estoque: 0,
      tipo: "NORMAL",
    });
  });

  it("cadastra produto destaque com 10 pontos", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 59.9, "DESTAQUE")).toEqual({
      codigo: 123,
      preco: 59.9,
      estoque: 0,
      tipo: "DESTAQUE",
      pontuacao: 10,
    });
  });

  it("cadastra produto importado", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 200, "IMPORTADO")).toEqual({
      codigo: 123,
      preco: 200,
      estoque: 0,
      tipo: "IMPORTADO",
    });
  });

  it.each(["OUTRO", "destaque", "", 1, null])("rejeita tipo inválido (%j)", (tipo) => {
    const loja = new LojaService();

    expect(() => loja.cadastrarProduto(123, 59.9, tipo)).toThrow(DadosInvalidosError);
    expect(() => loja.consultarEstoque(123)).toThrow(ProdutoNaoEncontradoError);
  });
});

describe("Consultar Estoque", () => {
  it("retorna o estoque do produto", () => {
    const loja = lojaComProduto(123, 59.9, 15);

    expect(loja.consultarEstoque(123)).toEqual({ codigo: 123, estoque: 15 });
  });

  it("lança erro para produto inexistente", () => {
    const loja = new LojaService();

    expect(() => loja.consultarEstoque(999)).toThrow(ProdutoNaoEncontradoError);
  });
});

describe("Valores inválidos", () => {
  it("aceita preço zero no cadastro", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 0)).toMatchObject({ codigo: 123, preco: 0, estoque: 0 });
  });

  it("recusa preço negativo no cadastro, sem criar o produto", () => {
    const loja = new LojaService();

    expect(() => loja.cadastrarProduto(123, -0.01)).toThrow("O campo 'preco' não pode ser negativo");
    expect(() => loja.consultarEstoque(123)).toThrow(ProdutoNaoEncontradoError);
  });

  it.each([0, -5])("recusa entrada de estoque com quantidade %i, sem alterar o estoque", (quantidade) => {
    const loja = lojaComProduto(123, 59.9, 10);

    expect(() => loja.entradaEstoque(123, quantidade)).toThrow("O campo 'quantidade' deve ser maior que zero");
    expect(loja.consultarEstoque(123).estoque).toBe(10);
  });

  it.each([0, -5])("recusa saída de estoque com quantidade %i, sem alterar o estoque", (quantidade) => {
    const loja = lojaComProduto(123, 59.9, 10);

    expect(() => loja.saidaEstoque(123, quantidade)).toThrow("O campo 'quantidade' deve ser maior que zero");
    expect(loja.consultarEstoque(123).estoque).toBe(10);
  });

  it.each([0, -5])("recusa venda com quantidade %i em um item, sem alterar nenhum estoque", (quantidade) => {
    const loja = lojaComProduto(123, 59.9, 10);
    loja.cadastrarProduto(456, 69.9);
    loja.entradaEstoque(456, 8);

    expect(() =>
      loja.realizarVenda([
        { codigo: 123, quantidade: 2 },
        { codigo: 456, quantidade },
      ]),
    ).toThrow("O campo 'itens[1].quantidade' deve ser maior que zero");
    expect(loja.consultarEstoque(123).estoque).toBe(10);
    expect(loja.consultarEstoque(456).estoque).toBe(8);
  });
});

describe("Entrada de Estoque", () => {
  it("acrescenta a quantidade ao estoque", () => {
    const loja = lojaComProduto(123, 59.9, 15);

    expect(loja.entradaEstoque(123, 10)).toEqual({ codigo: 123, estoque: 25 });
    expect(loja.consultarEstoque(123).estoque).toBe(25);
  });

  it("lança erro para produto inexistente", () => {
    const loja = new LojaService();

    expect(() => loja.entradaEstoque(999, 10)).toThrow(ProdutoNaoEncontradoError);
  });
});

describe("Saída de Estoque", () => {
  it("subtrai a quantidade do estoque", () => {
    const loja = lojaComProduto(123, 59.9, 15);

    expect(loja.saidaEstoque(123, 10)).toEqual({ codigo: 123, estoque: 5 });
    expect(loja.consultarEstoque(123).estoque).toBe(5);
  });

  it("lança erro para produto inexistente", () => {
    const loja = new LojaService();

    expect(() => loja.saidaEstoque(999, 10)).toThrow(ProdutoNaoEncontradoError);
  });

  it("recusa saída maior que o estoque, sem alterar o estoque", () => {
    const loja = lojaComProduto(123, 59.9, 3);

    expect(() => loja.saidaEstoque(123, 10)).toThrow(EstoqueInsuficienteError);
    expect(() => loja.saidaEstoque(123, 10)).toThrow("Estoque insuficiente para o produto 123");
    expect(loja.consultarEstoque(123).estoque).toBe(3);
  });

  it("permite saída igual ao estoque, zerando o estoque", () => {
    const loja = lojaComProduto(123, 59.9, 3);

    expect(loja.saidaEstoque(123, 3)).toEqual({ codigo: 123, estoque: 0 });
  });

  it("recusa saída de produto com estoque zero", () => {
    const loja = lojaComProduto(123, 59.9, 0);

    expect(() => loja.saidaEstoque(123, 1)).toThrow(EstoqueInsuficienteError);
    expect(loja.consultarEstoque(123).estoque).toBe(0);
  });
});

describe("Venda", () => {
  it("dá baixa no estoque de todos os itens e calcula o total", () => {
    const loja = lojaComProduto(123, 59.9, 15);
    loja.cadastrarProduto(456, 69.9);
    loja.entradaEstoque(456, 8);

    const venda = loja.realizarVenda([
      { codigo: 123, quantidade: 2 },
      { codigo: 456, quantidade: 1 },
    ]);

    expect(venda).toEqual({
      total: 189.7,
      itens: [
        { codigo: 123, quantidade: 2, subtotal: 119.8, estoque: 13 },
        { codigo: 456, quantidade: 1, subtotal: 69.9, estoque: 7 },
      ],
    });
    expect(loja.consultarEstoque(123).estoque).toBe(13);
    expect(loja.consultarEstoque(456).estoque).toBe(7);
  });

  it("não altera nenhum estoque quando um produto da venda não existe", () => {
    const loja = lojaComProduto(123, 59.9, 15);
    loja.cadastrarProduto(456, 69.9);
    loja.entradaEstoque(456, 8);

    expect(() =>
      loja.realizarVenda([
        { codigo: 123, quantidade: 2 },
        { codigo: 456, quantidade: 1 },
        { codigo: 999, quantidade: 1 },
      ]),
    ).toThrow(ProdutoNaoEncontradoError);
    expect(loja.consultarEstoque(123).estoque).toBe(15);
    expect(loja.consultarEstoque(456).estoque).toBe(8);
  });

  it("não altera nenhum estoque quando um item da venda tem estoque insuficiente", () => {
    const loja = lojaComProduto(123, 59.9, 15);
    loja.cadastrarProduto(456, 69.9);
    loja.entradaEstoque(456, 8);

    expect(() =>
      loja.realizarVenda([
        { codigo: 123, quantidade: 2 },
        { codigo: 456, quantidade: 9 },
      ]),
    ).toThrow("Estoque insuficiente para o produto 456");
    expect(loja.consultarEstoque(123).estoque).toBe(15);
    expect(loja.consultarEstoque(456).estoque).toBe(8);
  });

  it("soma os itens repetidos do mesmo produto ao verificar o estoque", () => {
    const loja = lojaComProduto(123, 59.9, 5);

    expect(() =>
      loja.realizarVenda([
        { codigo: 123, quantidade: 3 },
        { codigo: 123, quantidade: 3 },
      ]),
    ).toThrow(EstoqueInsuficienteError);
    expect(loja.consultarEstoque(123).estoque).toBe(5);
  });

  it("recusa venda com dois itens de 5 do mesmo produto quando o estoque é 8", () => {
    const loja = lojaComProduto(123, 59.9, 8);

    expect(() =>
      loja.realizarVenda([
        { codigo: 123, quantidade: 5 },
        { codigo: 123, quantidade: 5 },
      ]),
    ).toThrow(new EstoqueInsuficienteError(123));
    expect(loja.consultarEstoque(123).estoque).toBe(8);
  });

  it("permite vender todo o estoque, zerando o estoque", () => {
    const loja = lojaComProduto(123, 59.9, 5);

    const venda = loja.realizarVenda([{ codigo: 123, quantidade: 5 }]);

    expect(venda.itens[0].estoque).toBe(0);
    expect(loja.consultarEstoque(123).estoque).toBe(0);
  });
});

describe("Pontuação do produto destaque", () => {
  function lojaComDestaque() {
    const repositorio = new ProdutoRepositoryMemoria();
    const loja = new LojaService(repositorio);
    loja.cadastrarProduto(123, 59.9, "DESTAQUE");
    loja.entradaEstoque(123, 100);
    loja.cadastrarProduto(456, 69.9);
    loja.entradaEstoque(456, 100);
    return { loja, repositorio };
  }

  it("ganha 1 ponto a cada 10 unidades vendidas", () => {
    const { loja, repositorio } = lojaComDestaque();

    loja.realizarVenda([{ codigo: 123, quantidade: 54 }]);

    expect(repositorio.buscar(123)?.pontuacao).toBe(15);
  });

  it("não ganha ponto com menos de 10 unidades", () => {
    const { loja, repositorio } = lojaComDestaque();

    loja.realizarVenda([{ codigo: 123, quantidade: 9 }]);

    expect(repositorio.buscar(123)?.pontuacao).toBe(10);
  });

  it("soma as unidades do mesmo produto na venda", () => {
    const { loja, repositorio } = lojaComDestaque();

    loja.realizarVenda([
      { codigo: 123, quantidade: 6 },
      { codigo: 456, quantidade: 20 },
      { codigo: 123, quantidade: 5 },
    ]);

    expect(repositorio.buscar(123)?.pontuacao).toBe(11);
    expect(repositorio.buscar(456)?.pontuacao).toBeUndefined();
  });

  it("acumula a pontuação entre vendas", () => {
    const { loja, repositorio } = lojaComDestaque();

    loja.realizarVenda([{ codigo: 123, quantidade: 20 }]);
    loja.realizarVenda([{ codigo: 123, quantidade: 30 }]);

    expect(repositorio.buscar(123)?.pontuacao).toBe(15);
  });

  it("não muda a pontuação quando a venda falha", () => {
    const { loja, repositorio } = lojaComDestaque();

    expect(() =>
      loja.realizarVenda([
        { codigo: 123, quantidade: 50 },
        { codigo: 999, quantidade: 1 },
      ]),
    ).toThrow(ProdutoNaoEncontradoError);
    expect(repositorio.buscar(123)?.pontuacao).toBe(10);
  });
});

describe("Reajuste de preço dos importados", () => {
  function lojaComTiposDiferentes(): LojaService {
    const loja = new LojaService();
    loja.cadastrarProduto(1, 200, "IMPORTADO");
    loja.cadastrarProduto(2, 100, "NORMAL");
    loja.cadastrarProduto(3, 59.9, "DESTAQUE");
    loja.cadastrarProduto(4, 19.99, "IMPORTADO");
    return loja;
  }

  it("aplica a taxa no preço dos importados", () => {
    const loja = lojaComTiposDiferentes();

    const reajustados = loja.reajustarPrecoImportados(10.5);

    expect(reajustados).toEqual([
      { codigo: 1, preco: 221, estoque: 0, tipo: "IMPORTADO" },
      { codigo: 4, preco: 22.09, estoque: 0, tipo: "IMPORTADO" },
    ]);
  });

  it("não altera o preço dos produtos normais e destaque", () => {
    const repositorio = new ProdutoRepositoryMemoria();
    const loja = new LojaService(repositorio);
    loja.cadastrarProduto(1, 200, "IMPORTADO");
    loja.cadastrarProduto(2, 100, "NORMAL");
    loja.cadastrarProduto(3, 59.9, "DESTAQUE");

    loja.reajustarPrecoImportados(10.5);

    expect(repositorio.buscar(1)?.preco).toBe(221);
    expect(repositorio.buscar(2)?.preco).toBe(100);
    expect(repositorio.buscar(3)?.preco).toBe(59.9);
  });

  it("arredonda o novo preço para centavos", () => {
    const loja = new LojaService();
    loja.cadastrarProduto(1, 19.99, "IMPORTADO");
    loja.cadastrarProduto(2, 33.33, "IMPORTADO");

    const reajustados = loja.reajustarPrecoImportados(3.3);

    expect(reajustados.map((produto) => produto.preco)).toEqual([20.65, 34.43]);
  });

  it("acumula reajustes seguidos", () => {
    const loja = new LojaService();
    loja.cadastrarProduto(1, 200, "IMPORTADO");

    loja.reajustarPrecoImportados(10);
    const reajustados = loja.reajustarPrecoImportados(10);

    expect(reajustados[0].preco).toBe(242);
  });

  it("retorna lista vazia quando não há importados", () => {
    const loja = new LojaService();
    loja.cadastrarProduto(2, 100, "NORMAL");

    expect(loja.reajustarPrecoImportados(10)).toEqual([]);
  });

  it.each([undefined, null, "10", "abc", Number.NaN, -100])(
    "rejeita taxa inválida (%j) sem alterar preços",
    (taxa) => {
      const repositorio = new ProdutoRepositoryMemoria();
      const loja = new LojaService(repositorio);
      loja.cadastrarProduto(1, 200, "IMPORTADO");

      expect(() => loja.reajustarPrecoImportados(taxa)).toThrow(DadosInvalidosError);
      expect(repositorio.buscar(1)?.preco).toBe(200);
    },
  );
});

describe("Estoque inicial no cadastro", () => {
  it("cadastra o produto com o estoque informado", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 59.9, undefined, 20)).toEqual({
      codigo: 123,
      preco: 59.9,
      estoque: 20,
      tipo: "NORMAL",
    });
    expect(loja.consultarEstoque(123)).toEqual({ codigo: 123, estoque: 20 });
  });

  it("começa com estoque zero quando o campo não é informado", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 59.9, "DESTAQUE").estoque).toBe(0);
  });

  it("aceita estoque inicial zero", () => {
    const loja = new LojaService();

    expect(loja.cadastrarProduto(123, 59.9, "IMPORTADO", 0).estoque).toBe(0);
  });

  it.each([-1, 2.5, "20", null])("recusa estoque inicial inválido (%j), sem criar o produto", (estoque) => {
    const loja = new LojaService();

    expect(() => loja.cadastrarProduto(123, 59.9, undefined, estoque)).toThrow(DadosInvalidosError);
    expect(() => loja.consultarEstoque(123)).toThrow(ProdutoNaoEncontradoError);
  });

  it("permite vender o estoque inicial sem entrada antes", () => {
    const loja = new LojaService();
    loja.cadastrarProduto(123, 10, undefined, 5);

    expect(loja.realizarVenda([{ codigo: 123, quantidade: 5 }]).itens[0].estoque).toBe(0);
  });
});
