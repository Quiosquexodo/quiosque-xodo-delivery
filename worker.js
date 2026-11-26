
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/pedidos" && request.method === "POST") {
      try {
        const data = await request.json();

        if (!data.nome || !data.telefone || !data.itens?.length) {
          return Response.json(
            { erro: "Dados incompletos" },
            { status: 400 }
          );
        }

        const subtotal = data.itens.reduce(
          (s, item) => s + item.quantidade * item.preco, 0
        );

        const distancia = Number(data.distancia || 0);
        const taxa = distancia <= 2 ? 0 : distancia <= 5 ? 5 : null;

        if (taxa === null) {
          return Response.json(
            { erro: "Endereço fora da área de entrega" },
            { status: 400 }
          );
        }

        const total = subtotal + taxa;

        const result = await env.DB.prepare(`
          INSERT INTO pedidos
          (nome, telefone, endereco, tipo_pedido, pagamento,
           observacoes, subtotal, taxa_entrega, total)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          data.nome,
          data.telefone,
          data.endereco || "",
          data.tipo_pedido || "Delivery",
          data.pagamento || "",
          data.observacoes || "",
          subtotal,
          taxa,
          total
        ).run();

        const pedidoId = result.meta.last_row_id;

        for (const item of data.itens) {
          await env.DB.prepare(`
            INSERT INTO itens_pedido
            (pedido_id, produto, quantidade, preco)
            VALUES (?, ?, ?, ?)
          `).bind(
            pedidoId,
            item.nome,
            item.quantidade,
            item.preco
          ).run();
        }

        return Response.json({
          sucesso: true,
          pedido: pedidoId,
          total,
          taxa_entrega: taxa
        });
      } catch (error) {
        return Response.json(
          { erro: "Não foi possível registrar o pedido" },
          { status: 500 }
        );
      }
    }

    return new Response("Quiosque Xodó API", { status: 200 });
  }
};
