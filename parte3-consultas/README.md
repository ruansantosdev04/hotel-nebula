# Parte 3 — Radar de Comando

> Consultas e extração de dados para a gestão do Hotel Nebula.

Todas as consultas estão em [`consultas.js`](consultas.js), numeradas por bloco. Para executar todas de uma vez:

```bash
mongosh "mongodb://localhost:27017" --file parte3-consultas/consultas.js
```

Cada consulta também pode ser copiada e colada no `mongosh` ou na aba *Aggregations* do MongoDB Compass. Os resultados abaixo saem da massa de dados da Parte 2.

## Mapa das consultas

| # | Pergunta de negócio | Técnica |
|---|---|---|
| **A1** | Quais quartos têm **vista para o mar e banheira**? | `find` + `$all` em array |
| **A2** | Quais quartos **luxo** custam até R$ 1.000? | filtro em array + intervalo + subdocumento |
| **A3** | Quais quartos têm banheira **ou** hidromassagem? | `$in` em array |
| A4 | Quais quartos aceitam pet de porte médio? | `$exists` em campo variável |
| A5 | Quantos quartos existem por característica? | `$unwind` + `$group` |
| A6 | Quais quartos estão livres num período? | sobreposição de datas + `distinct` + `$nin` |
| **B1** | Quais hóspedes **reservaram mais de uma vez**? | `$group` + `$match` (HAVING), usando o snapshot |
| B2 | Hóspedes recorrentes × nível de fidelidade | `$lookup` + `$ifNull` |
| B3 | Top 5 hóspedes por valor gasto | `$group` + `$sort` + `$limit` |
| **C1** | Quanto o hotel **faturou em abril**? | `$match` por intervalo de datas + `$sum` |
| C2 | Abril por método de pagamento | `$group` por método |
| **C3** | Faturamento **mês a mês** | `$dateToString` com fuso horário |
| **C4** | Faturamento **anual** | `$year` |
| C5 | Receita por competência: diárias × serviços × descontos | soma de subdocumento `valores` |
| C6 | Serviços extras mais rentáveis | `$unwind` do array embutido |
| C7 | Pagamentos pendentes | `find` + `sort` |
| **D1** | Quais **meses têm mais reservas**? | `$year`/`$month` + nomes via `$arrayElemAt` |
| **D2** | Quais **dias da semana** são mais movimentados? | `$dayOfWeek` em check-ins e check-outs |
| **D3** | Qual a **taxa de ocupação** de cada mês? | `$range` + `$dateAdd` (uma linha por noite) + `$dateDiff` |
| D4 | Desempenho por tipo de quarto | `$group` pelo snapshot `quarto.tipo` |
| D5 | Cancelamentos e no-shows | `$group` por status |
| E1 | Ranking de quartos por avaliação | `$avg` em subdocumento `notas` |
| E2 | Avaliações críticas e se foram respondidas | projeção com expressão `$cond` |
| E3 | Comentários que citam "chuveiro" ou "barulho" | `$text` (índice de texto em português) |
| E4 | Produtividade da equipe (serviços executados) | `$unwind` + `$lookup` em profissionais |
| E5 | Profissionais mais elogiados | `$unwind` de array de referências |
| E6 | Linha do tempo de uma reserva | leitura de `historico_status` |

## Consultas principais e resultados

### A1. Quartos com vista para o mar e banheira

```js
db.quartos.find(
  { caracteristicas: { $all: ["vista_mar", "banheira"] } },
  { _id: 0, numero: 1, tipo: 1, preco_diaria: 1, caracteristicas: 1 }
).sort({ preco_diaria: 1 })
```

| Quarto | Tipo | Diária |
|---|---|---:|
| 202 | superior | R$ 520 |
| 301 | luxo | R$ 850 |
| 401 | suíte presidencial | R$ 1.800 |

Para trocar a característica, basta mudar as tags: `{ caracteristicas: "luxo" }`, `{ caracteristicas: { $in: ["banheira", "hidromassagem"] } }` etc. O índice multikey atende a todas as combinações.

### B1. Hóspedes que reservaram mais de uma vez

```js
db.reservas.aggregate([
  { $match: { status: { $ne: "cancelada" } } },
  { $group: {
      _id: "$hospede._id",
      nome: { $first: "$hospede.nome" },      // vem do snapshot, sem $lookup
      total_reservas: { $sum: 1 },
      noites: { $sum: "$noites" },
      valor_reservado: { $sum: "$valor_estimado" },
      reservas: { $push: "$_id" }
  } },
  { $match: { total_reservas: { $gt: 1 } } },  // equivalente ao HAVING do SQL
  { $sort: { total_reservas: -1, valor_reservado: -1 } }
])
```

| Hóspede | Reservas | Noites | Valor reservado |
|---|---:|---:|---:|
| John Whitaker | 3 | 12 | R$ 12.440 |
| Rafael Tavares | 3 | 11 | R$ 8.440 |
| Marina Albuquerque | 2 | 10 | R$ 11.350 |
| Patrícia Gomes | 2 | 10 | R$ 5.600 |
| Camila Nunes | 2 | 9 | R$ 4.080 |
| Lucas Ferreira | 2 | 6 | R$ 3.780 |

A reserva cancelada de Marina (RES-0006) não entra na contagem.

### C1. Faturamento em abril/2026

Faturamento em **regime de caixa**: soma dos pagamentos **aprovados** pela data em que o dinheiro entrou.

```js
db.pagamentos.aggregate([
  { $match: {
      status: "aprovado",
      data_pagamento: { $gte: new Date("2026-04-01T00:00:00-03:00"),
                        $lt:  new Date("2026-05-01T00:00:00-03:00") }
  } },
  { $group: { _id: null, faturamento: { $sum: "$valor" }, transacoes: { $sum: 1 }, ticket_medio: { $avg: "$valor" } } }
])
```

**Resultado:** R$ 8.009,00 em 4 transações (ticket médio de R$ 2.002,25). Por método (C2): pix R$ 4.386 · cartão de crédito R$ 3.623.

### C3 e C4. Faturamento mensal e anual

```js
// mensal
{ $group: { _id: { $dateToString: { format: "%Y-%m", date: "$data_pagamento", timezone: "America/Sao_Paulo" } },
            faturamento: { $sum: "$valor" } } }
// anual
{ $group: { _id: { $year: { date: "$data_pagamento", timezone: "America/Sao_Paulo" } },
            faturamento: { $sum: "$valor" } } }
```

| Mês (2026) | Faturamento |
|---|---:|
| jan | R$ 10.248 |
| fev | R$ 3.380 |
| mar | R$ 2.564 |
| abr | R$ 8.009 |
| mai | R$ 1.710 |
| jun | R$ 3.640 |
| jul | **R$ 10.320** |
| set | R$ 1.971 |
| out | R$ 1.915 |
| nov | R$ 624 |

**Anual:** 2025 = R$ 9.806 · 2026 = R$ 44.381.

A consulta **C5** mostra o mesmo dinheiro em **regime de competência** (pelo mês do checkout), separando diárias, serviços e descontos. Em julho/2026, por exemplo: R$ 12.680 de diárias + R$ 1.780 de serviços − R$ 336 de desconto = R$ 14.124.

### D1. Meses com mais reservas

```js
db.reservas.aggregate([
  { $match: { status: { $ne: "cancelada" } } },
  { $group: { _id: { ano: { $year: { date: "$data_checkin", timezone: TZ } },
                     mes: { $month: { date: "$data_checkin", timezone: TZ } } },
              reservas: { $sum: 1 }, noites: { $sum: "$noites" } } },
  { $sort: { reservas: -1, noites: -1 } }
])
```

| Período | Reservas | Noites |
|---|---:|---:|
| jul/2026 | 3 | 17 |
| abr/2026 | 3 | 9 |
| dez/2025 | 2 | 12 |
| dez/2026 | 2 | 8 |
| jan/2026 | 2 | 6 |

Julho (férias escolares) e abril (Páscoa e feriados) lideram.

### D2. Dias da semana mais movimentados

Cada reserva gera dois eventos, check-in e check-out, e os dois são contados por dia da semana:

| Dia | Check-ins | Check-outs | Movimentos |
|---|---:|---:|---:|
| sexta | 13 | 3 | **16** |
| segunda | 0 | 5 | 5 |
| sábado | 2 | 2 | 4 |
| domingo | 1 | 3 | 4 |
| terça | 1 | 3 | 4 |

A sexta concentra as chegadas: o perfil é de hotel de fim de semana. É o dia que pede reforço na recepção.

### D3. Taxa de ocupação real por mês

Contar reservas não basta: uma reserva de 7 noites ocupa mais que uma de 2. Esta consulta transforma cada reserva em uma linha por noite e divide as noites ocupadas pela capacidade do mês (nº de quartos × dias do mês):

```js
{ $project: { noite: { $map: { input: { $range: [0, "$noites"] }, as: "i",
    in: { $dateAdd: { startDate: "$data_checkin", unit: "day", amount: "$$i" } } } } } },
{ $unwind: "$noite" },
{ $group: { _id: { ano: { $year: "$noite" }, mes: { $month: "$noite" } }, noites_ocupadas: { $sum: 1 } } },
// ... dias_no_mes via $dateDiff, taxa = noites_ocupadas / (dias_no_mes × total_quartos)
```

Julho/2026 lidera com 17 noites ocupadas (5,5%). Uma reserva que atravessa a virada do mês, como a RES-0002 (28/12 a 02/01), é dividida corretamente entre dezembro e janeiro. As taxas são baixas porque a massa de exemplo é pequena (19 reservas para 10 quartos ao longo de 14 meses); com dados reais, a mesma consulta dá a ocupação verdadeira.

## Outras extrações úteis

- **A6 (disponibilidade):** de 19/12 a 23/12/2026, só o quarto 202 está reservado. O 302 também sai da lista porque está em manutenção. Essa consulta é a base do endpoint `GET /quartos/disponiveis?inicio=...&fim=...` da futura API.
- **C6 (serviços extras):** a massagem é o serviço mais rentável (R$ 1.980), seguida do passeio de barco (R$ 1.800).
- **E1/E2 (experiência):** o quarto 203 tem a menor média (3,5) por causa do problema no chuveiro; o feedback foi respondido e compensado com cupom. O feedback FBK-0014 (quarto 302, poeira e demora na recepção) **ainda não foi respondido**.
- **E4 (equipe):** o chef André Moreau soma 11 serviços executados (R$ 2.925). Ele e a massoterapeuta Kaori Tanaka são os mais elogiados nominalmente.
