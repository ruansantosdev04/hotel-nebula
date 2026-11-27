// =====================================================================
//  HOTEL NEBULA — Parte 3: Radar de Comando
//  Consultas de gestão (find + aggregation pipeline)
//
//  Como executar (depois dos scripts da Parte 2):
//    mongosh "mongodb://localhost:27017" --file parte3-consultas/consultas.js
//
//  Cada consulta também pode ser copiada e colada no mongosh / Compass.
//  Todas as datas são agrupadas no fuso America/Sao_Paulo.
// =====================================================================

db = db.getSiblingDB("hotel_nebula");

var TZ = "America/Sao_Paulo";
var DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function mostrar(titulo, resultado) {
  print("\n==========================================================");
  print(titulo);
  print("==========================================================");
  resultado.forEach(function (doc) { printjson(doc); });
}

// ---------------------------------------------------------------------
// BLOCO A — QUARTOS POR CARACTERÍSTICA
// ---------------------------------------------------------------------

// A1. Quartos com vista para o mar E banheira ($all = todas as tags)
mostrar("A1. Quartos com vista para o mar e banheira",
  db.quartos.find(
    { caracteristicas: { $all: ["vista_mar", "banheira"] } },
    { _id: 0, numero: 1, tipo: 1, preco_diaria: 1, caracteristicas: 1 }
  ).sort({ preco_diaria: 1 })
);

// A2. Quartos de luxo até R$ 1.000 a diária que comportam 2+ adultos
mostrar("A2. Quartos 'luxo' com diária até R$ 1.000",
  db.quartos.find(
    { caracteristicas: "luxo", preco_diaria: { $lte: 1000 }, "capacidade.adultos": { $gte: 2 } },
    { _id: 0, numero: 1, tipo: 1, preco_diaria: 1, status: 1 }
  ).sort({ preco_diaria: 1 })
);

// A3. Quartos com banheira OU hidromassagem ($in = qualquer uma das tags)
mostrar("A3. Quartos com banheira ou hidromassagem",
  db.quartos.find(
    { caracteristicas: { $in: ["banheira", "hidromassagem"] } },
    { _id: 0, numero: 1, tipo: 1, preco_diaria: 1 }
  ).sort({ numero: 1 })
);

// A4. Campos variáveis: quartos que aceitam pet de porte médio
//     (só existe "politica_pet" nos quartos onde faz sentido)
mostrar("A4. Quartos pet friendly que aceitam porte médio",
  db.quartos.find(
    { politica_pet: { $exists: true }, "politica_pet.portes_aceitos": "medio" },
    { _id: 0, numero: 1, politica_pet: 1 }
  )
);

// A5. Contagem de quartos por característica (visão do "inventário" de tags)
mostrar("A5. Quantidade de quartos por característica",
  db.quartos.aggregate([
    { $unwind: "$caracteristicas" },
    { $group: { _id: "$caracteristicas", quartos: { $sum: 1 }, numeros: { $push: "$numero" } } },
    { $sort: { quartos: -1, _id: 1 } }
  ])
);

// A6. Quartos disponíveis para um período (sem reserva ativa sobreposta e
//     fora de manutenção) — base do endpoint de disponibilidade da futura API
var periodoInicio = new Date("2026-12-19T14:00:00-03:00");
var periodoFim = new Date("2026-12-23T12:00:00-03:00");
var ocupados = db.reservas.distinct("quarto._id", {
  status: { $in: ["confirmada", "em_andamento"] },
  data_checkin: { $lt: periodoFim },   // começa antes do fim do período
  data_checkout: { $gt: periodoInicio } // e termina depois do início
});
mostrar("A6. Quartos livres de 19/12 a 23/12/2026 (ocupados: " + ocupados.join(", ") + ")",
  db.quartos.find(
    { _id: { $nin: ocupados }, status: { $ne: "manutencao" } },
    { _id: 0, numero: 1, tipo: 1, preco_diaria: 1 }
  ).sort({ preco_diaria: 1 })
);

// ---------------------------------------------------------------------
// BLOCO B — HÓSPEDES
// ---------------------------------------------------------------------

// B1. Hóspedes que reservaram mais de uma vez (desconsiderando canceladas).
//     Graças ao snapshot "hospede.nome" na reserva, não precisamos de $lookup
//     para exibir o nome.
mostrar("B1. Hóspedes com mais de uma reserva",
  db.reservas.aggregate([
    { $match: { status: { $ne: "cancelada" } } },
    { $group: {
        _id: "$hospede._id",
        nome: { $first: "$hospede.nome" },
        total_reservas: { $sum: 1 },
        noites: { $sum: "$noites" },
        valor_reservado: { $sum: "$valor_estimado" },
        reservas: { $push: "$_id" },
        primeira_estadia: { $min: "$data_checkin" },
        ultima_estadia: { $max: "$data_checkin" }
    } },
    { $match: { total_reservas: { $gt: 1 } } },
    { $sort: { total_reservas: -1, valor_reservado: -1 } }
  ])
);

// B2. Mesma pergunta, enriquecida com o nível de fidelidade ($lookup)
mostrar("B2. Hóspedes recorrentes x nível de fidelidade",
  db.reservas.aggregate([
    { $match: { status: { $ne: "cancelada" } } },
    { $group: { _id: "$hospede._id", total_reservas: { $sum: 1 } } },
    { $match: { total_reservas: { $gt: 1 } } },
    { $lookup: { from: "hospedes", localField: "_id", foreignField: "_id", as: "h" } },
    { $unwind: "$h" },
    { $project: {
        _id: 0, hospede_id: "$_id", nome: "$h.nome", total_reservas: 1,
        nivel_fidelidade: { $ifNull: ["$h.fidelidade.nivel", "sem_programa"] },
        cidade: "$h.endereco.cidade"
    } },
    { $sort: { total_reservas: -1, nome: 1 } }
  ])
);

// B3. Top 5 hóspedes por valor efetivamente gasto (hospedagens finalizadas)
mostrar("B3. Top 5 hóspedes por valor gasto",
  db.hospedagens.aggregate([
    { $group: { _id: "$hospede._id", nome: { $first: "$hospede.nome" },
        estadias: { $sum: 1 }, gasto_total: { $sum: "$valores.total" }, gasto_servicos: { $sum: "$valores.servicos" } } },
    { $sort: { gasto_total: -1 } },
    { $limit: 5 }
  ])
);

// ---------------------------------------------------------------------
// BLOCO C — FATURAMENTO
//  Regime de caixa: soma dos pagamentos APROVADOS pela data em que entraram.
// ---------------------------------------------------------------------

// C1. Faturamento em abril/2026
mostrar("C1. Faturamento em abril/2026 (caixa)",
  db.pagamentos.aggregate([
    { $match: {
        status: "aprovado",
        data_pagamento: { $gte: new Date("2026-04-01T00:00:00-03:00"), $lt: new Date("2026-05-01T00:00:00-03:00") }
    } },
    { $group: { _id: null, faturamento: { $sum: "$valor" }, transacoes: { $sum: 1 }, ticket_medio: { $avg: "$valor" } } },
    { $project: { _id: 0, periodo: "2026-04", faturamento: 1, transacoes: 1, ticket_medio: { $round: ["$ticket_medio", 2] } } }
  ])
);

// C2. Faturamento de abril/2026 por método de pagamento
mostrar("C2. Abril/2026 por método de pagamento",
  db.pagamentos.aggregate([
    { $match: {
        status: "aprovado",
        data_pagamento: { $gte: new Date("2026-04-01T00:00:00-03:00"), $lt: new Date("2026-05-01T00:00:00-03:00") }
    } },
    { $group: { _id: "$metodo", total: { $sum: "$valor" }, transacoes: { $sum: 1 } } },
    { $sort: { total: -1 } }
  ])
);

// C3. Faturamento mês a mês em 2026
mostrar("C3. Faturamento mensal em 2026",
  db.pagamentos.aggregate([
    { $match: {
        status: "aprovado",
        data_pagamento: { $gte: new Date("2026-01-01T00:00:00-03:00"), $lt: new Date("2027-01-01T00:00:00-03:00") }
    } },
    { $group: {
        _id: { $dateToString: { format: "%Y-%m", date: "$data_pagamento", timezone: TZ } },
        faturamento: { $sum: "$valor" }, transacoes: { $sum: 1 }
    } },
    { $sort: { _id: 1 } }
  ])
);

// C4. Faturamento anual (todos os anos)
mostrar("C4. Faturamento anual",
  db.pagamentos.aggregate([
    { $match: { status: "aprovado" } },
    { $group: { _id: { $year: { date: "$data_pagamento", timezone: TZ } }, faturamento: { $sum: "$valor" }, transacoes: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ])
);

// C5. Regime de competência: receita das hospedagens pelo mês do checkout,
//     separando diárias, serviços e descontos
mostrar("C5. Receita por competência (hospedagens finalizadas)",
  db.hospedagens.aggregate([
    { $match: { status: "finalizada" } },
    { $group: {
        _id: { $dateToString: { format: "%Y-%m", date: "$checkout_real", timezone: TZ } },
        diarias: { $sum: "$valores.diarias" },
        servicos: { $sum: "$valores.servicos" },
        descontos: { $sum: "$valores.descontos" },
        total: { $sum: "$valores.total" },
        estadias: { $sum: 1 }
    } },
    { $sort: { _id: 1 } }
  ])
);

// C6. Receita por serviço extra (desmontando o array embutido)
mostrar("C6. Serviços extras mais rentáveis",
  db.hospedagens.aggregate([
    { $unwind: "$servicos_consumidos" },
    { $group: {
        _id: "$servicos_consumidos.servico_id",
        servico: { $first: "$servicos_consumidos.nome" },
        categoria: { $first: "$servicos_consumidos.categoria" },
        vezes_vendido: { $sum: 1 },
        quantidade: { $sum: "$servicos_consumidos.quantidade" },
        receita: { $sum: "$servicos_consumidos.valor_total" }
    } },
    { $sort: { receita: -1 } }
  ])
);

// C7. Valores a receber (pagamentos pendentes)
mostrar("C7. Pagamentos pendentes",
  db.pagamentos.find(
    { status: "pendente" },
    { _id: 1, reserva_id: 1, hospede_id: 1, valor: 1, vencimento: 1, metodo: 1 }
  ).sort({ vencimento: 1 })
);

// ---------------------------------------------------------------------
// BLOCO D — OCUPAÇÃO
// ---------------------------------------------------------------------

// D1. Quais meses têm mais reservas? (pela data de check-in)
mostrar("D1. Reservas por mês de check-in (sem canceladas)",
  db.reservas.aggregate([
    { $match: { status: { $ne: "cancelada" } } },
    { $group: {
        _id: { ano: { $year: { date: "$data_checkin", timezone: TZ } }, mes: { $month: { date: "$data_checkin", timezone: TZ } } },
        reservas: { $sum: 1 }, noites: { $sum: "$noites" }
    } },
    { $project: {
        _id: 0,
        periodo: { $concat: [{ $arrayElemAt: [MESES, { $subtract: ["$_id.mes", 1] }] }, "/", { $toString: "$_id.ano" }] },
        reservas: 1, noites: 1
    } },
    { $sort: { reservas: -1, noites: -1 } }
  ])
);

// D2. Quais dias da semana são mais movimentados? (check-ins e check-outs)
mostrar("D2. Movimento por dia da semana (check-in + check-out)",
  db.reservas.aggregate([
    { $match: { status: { $in: ["concluida", "em_andamento", "confirmada"] } } },
    { $project: { eventos: [
        { tipo: "checkin", dia: { $dayOfWeek: { date: "$data_checkin", timezone: TZ } } },
        { tipo: "checkout", dia: { $dayOfWeek: { date: "$data_checkout", timezone: TZ } } }
    ] } },
    { $unwind: "$eventos" },
    { $group: {
        _id: "$eventos.dia",
        checkins: { $sum: { $cond: [{ $eq: ["$eventos.tipo", "checkin"] }, 1, 0] } },
        checkouts: { $sum: { $cond: [{ $eq: ["$eventos.tipo", "checkout"] }, 1, 0] } },
        movimentos: { $sum: 1 }
    } },
    { $project: { _id: 0, dia_semana: { $arrayElemAt: [DIAS_SEMANA, { $subtract: ["$_id", 1] }] }, checkins: 1, checkouts: 1, movimentos: 1 } },
    { $sort: { movimentos: -1 } }
  ])
);

// D3. Taxa de ocupação real por mês: "explode" cada reserva em suas noites
//     ($range + $dateAdd), conta noites ocupadas por mês e divide pela
//     capacidade (nº de quartos × dias do mês)
var totalQuartos = db.quartos.countDocuments({});
mostrar("D3. Taxa de ocupação por mês (noites ocupadas / noites disponíveis)",
  db.reservas.aggregate([
    { $match: { status: { $in: ["concluida", "em_andamento", "confirmada"] } } },
    { $project: { noite: { $map: {
        input: { $range: [0, "$noites"] }, as: "i",
        in: { $dateAdd: { startDate: "$data_checkin", unit: "day", amount: "$$i" } }
    } } } },
    { $unwind: "$noite" },
    { $group: {
        _id: { ano: { $year: { date: "$noite", timezone: TZ } }, mes: { $month: { date: "$noite", timezone: TZ } } },
        noites_ocupadas: { $sum: 1 }
    } },
    { $addFields: { inicio_mes: { $dateFromParts: { year: "$_id.ano", month: "$_id.mes", day: 1, timezone: TZ } } } },
    { $addFields: { dias_no_mes: { $dateDiff: {
        startDate: "$inicio_mes",
        endDate: { $dateAdd: { startDate: "$inicio_mes", unit: "month", amount: 1 } },
        unit: "day"
    } } } },
    { $project: {
        _id: 0,
        periodo: { $dateToString: { format: "%Y-%m", date: "$inicio_mes", timezone: TZ } },
        noites_ocupadas: 1,
        noites_disponiveis: { $multiply: ["$dias_no_mes", totalQuartos] },
        taxa_ocupacao_pct: { $round: [{ $multiply: [{ $divide: ["$noites_ocupadas", { $multiply: ["$dias_no_mes", totalQuartos] }] }, 100] }, 1] }
    } },
    { $sort: { taxa_ocupacao_pct: -1 } }
  ])
);

// D4. Ocupação por tipo de quarto (noites vendidas e receita de diárias)
mostrar("D4. Desempenho por tipo de quarto",
  db.reservas.aggregate([
    { $match: { status: { $in: ["concluida", "em_andamento", "confirmada"] } } },
    { $group: { _id: "$quarto.tipo", reservas: { $sum: 1 }, noites: { $sum: "$noites" }, receita_diarias: { $sum: "$valor_estimado" } } },
    { $sort: { receita_diarias: -1 } }
  ])
);

// D5. Taxa de cancelamento e no-show
mostrar("D5. Reservas por status",
  db.reservas.aggregate([
    { $group: { _id: "$status", total: { $sum: 1 } } },
    { $sort: { total: -1 } }
  ])
);

// ---------------------------------------------------------------------
// BLOCO E — AVALIAÇÕES E EQUIPE
// ---------------------------------------------------------------------

// E1. Ranking de quartos pela nota média dos hóspedes
mostrar("E1. Ranking de quartos por avaliação",
  db.feedbacks.aggregate([
    { $group: {
        _id: "$quarto._id", numero: { $first: "$quarto.numero" },
        avaliacoes: { $sum: 1 }, media_geral: { $avg: "$nota_geral" },
        media_limpeza: { $avg: "$notas.limpeza" }, media_conforto: { $avg: "$notas.conforto" }
    } },
    { $project: { numero: 1, avaliacoes: 1,
        media_geral: { $round: ["$media_geral", 2] },
        media_limpeza: { $round: ["$media_limpeza", 2] },
        media_conforto: { $round: ["$media_conforto", 2] } } },
    { $sort: { media_geral: -1 } }
  ])
);

// E2. Avaliações críticas (nota geral < 3.5) e se já foram respondidas
mostrar("E2. Avaliações críticas",
  db.feedbacks.find(
    { nota_geral: { $lt: 3.5 } },
    { _id: 1, "hospede.nome": 1, "quarto.numero": 1, nota_geral: 1, comentario: 1, tags: 1, respondida: { $cond: [{ $ifNull: ["$resposta_hotel", false] }, true, false] } }
  ).sort({ nota_geral: 1 })
);

// E3. Busca por palavra no comentário (usa o índice de texto em português).
//     Alternativa sem índice: { comentario: { $regex: "chuveiro|barulho", $options: "i" } }
mostrar("E3. Feedbacks que mencionam chuveiro ou barulho",
  db.feedbacks.find(
    { $text: { $search: "chuveiro barulho" } },
    { _id: 1, "quarto.numero": 1, nota_geral: 1, comentario: 1 }
  )
);

// E4. Profissionais que mais executaram serviços e quanto geraram
mostrar("E4. Produtividade por profissional (serviços executados)",
  db.hospedagens.aggregate([
    { $unwind: "$servicos_consumidos" },
    { $match: { "servicos_consumidos.profissional_id": { $ne: null } } },
    { $group: { _id: "$servicos_consumidos.profissional_id", atendimentos: { $sum: 1 }, receita: { $sum: "$servicos_consumidos.valor_total" } } },
    { $lookup: { from: "profissionais", localField: "_id", foreignField: "_id", as: "p" } },
    { $unwind: "$p" },
    { $project: { _id: 0, profissional: "$p.nome", cargo: "$p.cargo", atendimentos: 1, receita: 1 } },
    { $sort: { receita: -1 } }
  ])
);

// E5. Profissionais mais elogiados nominalmente nos feedbacks
mostrar("E5. Profissionais mais elogiados",
  db.feedbacks.aggregate([
    { $unwind: "$profissionais_elogiados" },
    { $group: { _id: "$profissionais_elogiados", elogios: { $sum: 1 } } },
    { $lookup: { from: "profissionais", localField: "_id", foreignField: "_id", as: "p" } },
    { $project: { _id: 0, profissional: { $first: "$p.nome" }, setor: { $first: "$p.setor" }, elogios: 1 } },
    { $sort: { elogios: -1 } }
  ])
);

// E6. Histórico completo de uma reserva (linha do tempo de status)
mostrar("E6. Linha do tempo da reserva RES-0006",
  db.reservas.find({ _id: "RES-0006" }, { _id: 1, "hospede.nome": 1, status: 1, historico_status: 1, cancelamento: 1 })
);
