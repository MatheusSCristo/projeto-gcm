import { describe, expect, it } from "vitest";

const API_URL = process.env.API_URL ?? "http://localhost:3000";

// A API guarda os produtos em memória enquanto está no ar. Cada teste cadastra os seus
// próprios produtos, com códigos que partem de uma base diferente a cada execução, para não
// depender da ordem dos testes nem de execuções anteriores contra o mesmo container.
let proximoCodigo = Date.now() % 1_000_000_000;

function novoCodigo(): number {
  proximoCodigo += 1;
  return proximoCodigo;
}

interface Resposta {
  status: number;
  // biome-ignore lint/suspicious/noExplicitAny: o corpo varia conforme o endpoint
  corpo: any;
}

async function requisitar(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta> {
  const resposta = await fetch(`${API_URL}/loja${caminho}`, {
    method: metodo,
    headers: corpo === undefined ? undefined : { "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: resposta.status, corpo: await resposta.json() };
}

/** Cadastra um produto novo e, se pedido, dá entrada no estoque. Retorna o código. */
async function cadastrarProduto(preco: number, estoque = 0): Promise<number> {
  const codigo = novoCodigo();
  const cadastro = await requisitar("POST", "/produto", { codigo, preco });
  expect(cadastro.status).toBe(201);
  if (estoque > 0) {
    const entrada = await requisitar("PUT", `/produto/${codigo}/entrada`, { quantidade: estoque });
    expect(entrada.status).toBe(200);
  }
  return codigo;
}

async function estoqueDe(codigo: number): Promise<number> {
  const consulta = await requisitar("GET", `/produto/${codigo}/estoque`);
  expect(consulta.status).toBe(200);
  return consulta.corpo.estoque;
}

describe("POST /loja/produto", () => {
  it("cadastra o produto com estoque zero", async () => {
    const codigo = novoCodigo();
    const resposta = await requisitar("POST", "/produto", { codigo, preco: 19.9 });

    expect(resposta.status).toBe(201);
    expect(resposta.corpo).toEqual({ codigo, preco: 19.9, estoque: 0, tipo: "NORMAL" });
  });

  it("cadastra o produto com o estoque inicial informado", async () => {
    const codigo = novoCodigo();
    const resposta = await requisitar("POST", "/produto", { codigo, preco: 19.9, estoque: 20 });

    expect(resposta.status).toBe(201);
    expect(resposta.corpo).toEqual({ codigo, preco: 19.9, estoque: 20, tipo: "NORMAL" });
    expect(await estoqueDe(codigo)).toBe(20);
  });

  it.each([-1, 2.5])("recusa estoque inicial %j com 400 sem cadastrar o produto", async (estoque) => {
    const codigo = novoCodigo();
    const resposta = await requisitar("POST", "/produto", { codigo, preco: 19.9, estoque });

    expect(resposta.status).toBe(400);
    expect((await requisitar("GET", `/produto/${codigo}/estoque`)).status).toBe(404);
  });

  it("recusa preço negativo com 400", async () => {
    const resposta = await requisitar("POST", "/produto", { codigo: novoCodigo(), preco: -1 });

    expect(resposta.status).toBe(400);
    expect(resposta.corpo.erro).toBeTypeOf("string");
  });

  it("recusa código já cadastrado com 409", async () => {
    const codigo = await cadastrarProduto(10);
    const resposta = await requisitar("POST", "/produto", { codigo, preco: 20 });

    expect(resposta.status).toBe(409);
  });
});

describe("GET /loja/produto/{codigo}/estoque", () => {
  it("retorna o estoque do produto", async () => {
    const codigo = await cadastrarProduto(10, 7);
    const resposta = await requisitar("GET", `/produto/${codigo}/estoque`);

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toEqual({ codigo, estoque: 7 });
  });

  it("retorna 404 para produto inexistente", async () => {
    const resposta = await requisitar("GET", `/produto/${novoCodigo()}/estoque`);

    expect(resposta.status).toBe(404);
  });

  it("recusa código que não é número inteiro com 400", async () => {
    const resposta = await requisitar("GET", "/produto/abc/estoque");

    expect(resposta.status).toBe(400);
  });
});

describe("PUT /loja/produto/{codigo}/entrada", () => {
  it("soma a quantidade ao estoque", async () => {
    const codigo = await cadastrarProduto(10, 5);
    const resposta = await requisitar("PUT", `/produto/${codigo}/entrada`, { quantidade: 3 });

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toEqual({ codigo, estoque: 8 });
  });

  it("recusa quantidade zero com 400", async () => {
    const codigo = await cadastrarProduto(10, 5);
    const resposta = await requisitar("PUT", `/produto/${codigo}/entrada`, { quantidade: 0 });

    expect(resposta.status).toBe(400);
    expect(await estoqueDe(codigo)).toBe(5);
  });
});

describe("PUT /loja/produto/{codigo}/saida", () => {
  it("subtrai a quantidade do estoque", async () => {
    const codigo = await cadastrarProduto(10, 5);
    const resposta = await requisitar("PUT", `/produto/${codigo}/saida`, { quantidade: 2 });

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toEqual({ codigo, estoque: 3 });
  });

  it("recusa saída maior que o estoque com 409 sem alterar o estoque", async () => {
    const codigo = await cadastrarProduto(10, 5);
    const resposta = await requisitar("PUT", `/produto/${codigo}/saida`, { quantidade: 6 });

    expect(resposta.status).toBe(409);
    expect(await estoqueDe(codigo)).toBe(5);
  });
});

describe("POST /loja/venda", () => {
  it("dá baixa no estoque e calcula o total", async () => {
    const camisa = await cadastrarProduto(59.9, 10);
    const bone = await cadastrarProduto(25, 4);
    const resposta = await requisitar("POST", "/venda", {
      itens: [
        { codigo: camisa, quantidade: 2 },
        { codigo: bone, quantidade: 1 },
      ],
    });

    expect(resposta.status).toBe(201);
    expect(resposta.corpo).toEqual({
      total: 144.8,
      itens: [
        { codigo: camisa, quantidade: 2, subtotal: 119.8, estoque: 8 },
        { codigo: bone, quantidade: 1, subtotal: 25, estoque: 3 },
      ],
    });
  });

  it("recusa venda acima do estoque com 409 sem alterar nenhum estoque", async () => {
    const camisa = await cadastrarProduto(59.9, 10);
    const bone = await cadastrarProduto(25, 4);
    const resposta = await requisitar("POST", "/venda", {
      itens: [
        { codigo: camisa, quantidade: 2 },
        { codigo: bone, quantidade: 5 },
      ],
    });

    expect(resposta.status).toBe(409);
    expect(await estoqueDe(camisa)).toBe(10);
    expect(await estoqueDe(bone)).toBe(4);
  });

  it("recusa venda com o mesmo produto repetido acima do estoque com 409", async () => {
    const codigo = await cadastrarProduto(59.9, 8);
    const resposta = await requisitar("POST", "/venda", {
      itens: [
        { codigo, quantidade: 5 },
        { codigo, quantidade: 5 },
      ],
    });

    expect(resposta.status).toBe(409);
    expect(resposta.corpo).toEqual({ erro: `Estoque insuficiente para o produto ${codigo}` });
    expect(await estoqueDe(codigo)).toBe(8);
  });

  it("recusa venda de produto inexistente com 404", async () => {
    const resposta = await requisitar("POST", "/venda", {
      itens: [{ codigo: novoCodigo(), quantidade: 1 }],
    });

    expect(resposta.status).toBe(404);
  });
});

describe("Rotas", () => {
  it("retorna 404 para rota inexistente", async () => {
    const resposta = await requisitar("GET", "/inexistente");

    expect(resposta.status).toBe(404);
    expect(resposta.corpo).toEqual({ erro: "Rota não encontrada" });
  });
});

describe("PUT /loja/produto/reajuste", () => {
  it("reajusta só o preço dos produtos importados", async () => {
    const importado = novoCodigo();
    const normal = novoCodigo();
    await requisitar("POST", "/produto", { codigo: importado, preco: 200, tipo: "IMPORTADO" });
    await requisitar("POST", "/produto", { codigo: normal, preco: 100 });

    const resposta = await requisitar("PUT", "/produto/reajuste", { taxa: 10.5 });

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toContainEqual({
      codigo: importado,
      preco: 221,
      estoque: 0,
      tipo: "IMPORTADO",
    });
    for (const produto of resposta.corpo) {
      expect(produto.tipo).toBe("IMPORTADO");
    }
  });

  it.each([{}, { taxa: "abc" }])("recusa taxa inválida (%j) com 400", async (corpo) => {
    const resposta = await requisitar("PUT", "/produto/reajuste", corpo);

    expect(resposta.status).toBe(400);
  });
});
