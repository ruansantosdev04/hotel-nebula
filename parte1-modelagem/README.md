# Parte 1 — Origem do Sistema

> Compreensão do problema e modelagem do banco **não relacional** (MongoDB, orientado a documentos).

## 1. Entendendo o problema

Hoje os dados do Hotel Nebula estão espalhados em sistemas diferentes, planilhas e papéis. Para unificar tudo e preparar a base para uma futura **API de gestão hoteleira**, primeiro listamos o que acontece na operação e quais informações cada parte produz:

| Acontecimento na operação | Informação gerada |
|---|---|
| Uma pessoa se cadastra / faz contato | **Hóspede** (dados pessoais, documento, preferências, fidelidade) |
| O hotel oferece acomodações | **Quarto** (tipo, preço, capacidade, características) |
| O hóspede reserva um quarto para um período | **Reserva** (período, valor estimado, status) |
| O hóspede faz check-in e fica no hotel | **Hospedagem** (estadia real, acompanhantes, consumo, ocorrências) |
| Durante a estadia, consome extras | **Serviços** (catálogo) e **serviços consumidos** (na hospedagem) |
| Dinheiro entra (sinal, saldo, faturamento) | **Pagamento** |
| A equipe atende, limpa, cozinha, conserta | **Profissional** |
| Depois da estadia, o hóspede avalia | **Feedback / avaliação** |

### Núcleos principais de informação

1. **Núcleo Cadastral**, que muda pouco: `hospedes`, `quartos`, `profissionais`, `servicos`
2. **Núcleo Operacional**, que cresce todo dia: `reservas`, `hospedagens`
3. **Núcleo Financeiro**: `pagamentos`
4. **Núcleo de Experiência**: `feedbacks`

## 2. Proposta de modelagem

O MongoDB guarda **documentos JSON (BSON)** em **coleções**. Diferente do modelo relacional, não normalizamos tudo: modelamos **pela forma como os dados são lidos**. Duas ferramentas guiam as decisões:

- **Embutir (subdocumento/array):** quando o dado *pertence* a um único "dono", é lido junto com ele e tem tamanho limitado.
- **Referenciar (`_id` de outro documento):** quando o dado tem vida própria, é compartilhado por muitos documentos, cresce sem limite ou é consultado sozinho.

Entre os dois extremos usamos a **referência estendida** (*extended reference*): guardamos o `_id` **e** uma cópia dos poucos campos que mais aparecem nas telas (ex.: nome do hóspede).

### Diagrama das coleções

```mermaid
erDiagram
    HOSPEDES ||--o{ RESERVAS : "faz (ref + snapshot)"
    QUARTOS  ||--o{ RESERVAS : "é reservado (ref + snapshot)"
    RESERVAS ||--o| HOSPEDAGENS : "vira (reserva_id)"
    HOSPEDAGENS ||--o{ SERVICOS_CONSUMIDOS : "embute (array)"
    SERVICOS ||--o{ SERVICOS_CONSUMIDOS : "origem (servico_id + snapshot)"
    PROFISSIONAIS ||--o{ SERVICOS_CONSUMIDOS : "executa (profissional_id)"
    RESERVAS ||--o{ PAGAMENTOS : "recebe (reserva_id)"
    HOSPEDAGENS ||--o| FEEDBACKS : "é avaliada (hospedagem_id)"
    QUARTOS ||--o{ FEEDBACKS : "recebe (ref + snapshot)"
    RESERVAS ||--|{ HISTORICO_STATUS : "embute (array)"
```

### Visão geral: o que é embutido e o que é referenciado

| Coleção | Embute | Referencia |
|---|---|---|
| `hospedes` | documento, contato, endereço, preferências, fidelidade, e campos opcionais (empresa, pets, dependentes, acessibilidade) | n/a |
| `quartos` | capacidade, camas, `caracteristicas[]`, manutenções recentes, resumo de avaliações | profissional da manutenção (`profissional_id`) |
| `profissionais` | contato, especialidades, certificações, idiomas | n/a |
| `servicos` | regra de cobrança (preço fixo ou por item), detalhes, parceiro externo | n/a |
| `reservas` | **snapshot** do hóspede e do quarto, ocupantes, solicitações, `historico_status[]`, cancelamento, agência | `hospede._id`, `quarto._id` |
| `hospedagens` | ocupantes, **`servicos_consumidos[]`**, ocorrências, valores, pets | `reserva_id`, `hospede._id`, `quarto._id`, `servico_id`, `profissional_id` |
| `pagamentos` | `detalhes` específicos do método (cartão, pix, dinheiro, faturado), estorno | `reserva_id`, `hospedagem_id`, `hospede_id` |
| `feedbacks` | notas por critério, tags, fotos, resposta do hotel | `hospedagem_id`, `reserva_id`, `hospede._id`, `quarto._id`, `profissionais_elogiados[]` |

## 3. Respostas às questões importantes

### 3.1 Uma reserva deve guardar dados do hóspede embutidos ou referenciados?

**Os dois: referência + snapshot (referência estendida).**

```json
"hospede": { "_id": "HSP-001", "nome": "Marina Albuquerque", "email": "marina.albuquerque@email.com" }
```

- **Embutir o hóspede inteiro seria um erro.** O mesmo hóspede tem várias reservas. Copiar endereço, preferências e fidelidade em cada uma duplicaria dados e geraria inconsistência quando ele mudasse de telefone.
- **Só referenciar obrigaria um `$lookup`** em toda listagem de reservas, para exibir apenas o nome.
- **O snapshot resolve as duas coisas.** Listagens e relatórios (ex.: "hóspedes com mais de uma reserva") saem direto da coleção `reservas`. O cadastro completo continua com um único dono (`hospedes`). Além disso, o snapshot registra **como o dado estava no momento da reserva**, que é o comportamento desejado num documento histórico. O mesmo vale para `valor_diaria`, copiado do quarto: se o preço mudar amanhã, a reserva antiga não muda.

### 3.2 Avaliações ficam dentro do documento do quarto ou em coleção própria?

**Em coleção própria (`feedbacks`), com um resumo calculado dentro do quarto.**

- Avaliações **crescem sem limite**. Embutir todas no quarto faria o documento crescer para sempre (o limite do MongoDB é 16 MB por documento) e deixaria toda leitura do quarto mais pesada.
- Elas são consultadas **por vários eixos**: por quarto, por hóspede, por período, por texto, por profissional elogiado. Uma coleção própria com índices atende a todos.
- A avaliação se refere a uma **estadia** (`hospedagem_id`), não só ao quarto. Ela também avalia atendimento, localização e custo-benefício.
- Para a vitrine de quartos da API, o quarto guarda `avaliacoes_resumo: { media, total }` (**padrão computed**), recalculado a partir de `feedbacks`. É leitura rápida sem duplicar os comentários.

### 3.3 Serviços consumidos ficam dentro da hospedagem?

**Sim, embutidos como array `servicos_consumidos[]` na hospedagem.** O **catálogo** de serviços fica numa coleção separada.

- Cada consumo pertence a **uma única estadia**. Ele é lido junto com ela (conta do quarto, checkout) e o volume por estadia é pequeno e limitado.
- Cada item guarda `servico_id` (referência ao catálogo) e um **snapshot** de `nome`, `categoria` e `valor_unitario` no momento do consumo. Se o preço da massagem subir, a conta antiga continua correta.
- O formato do item pode variar. O frigobar, por exemplo, traz um sub-array `itens[]` em vez de `valor_unitario`.
- Relatórios gerenciais (serviços mais vendidos, receita por profissional) continuam simples com `$unwind`.

### 3.4 Como representar histórico sem perder flexibilidade?

Usamos uma combinação de estratégias, conforme o tipo de histórico:

| Histórico | Estratégia |
|---|---|
| Mudanças de status da reserva | Array de **eventos** `historico_status[]` (`{status, data, origem, obs}`). O campo `status` guarda o estado atual para filtros rápidos, e o array guarda a linha do tempo completa. Nada é sobrescrito, e um evento novo pode trazer campos novos sem quebrar os antigos. |
| Estadias de um hóspede | **Não** fica como array dentro do hóspede, porque cresceria sem limite. O histórico é a própria coleção `reservas`/`hospedagens`, consultada pelo índice `hospede._id`. |
| Manutenções do quarto | Array **limitado** `manutencoes_recentes[]` (*subset pattern*: só as mais recentes). Se o volume crescer, as antigas migram para uma coleção `manutencoes`. |
| Preços e dados que mudam | **Snapshots** nos documentos históricos (`valor_diaria`, `valor_unitario`, `hospede.nome`) preservam o valor da época. |
| Pagamentos | Um documento **por transação** (sinal, saldo, estorno). Nunca se edita o valor, só se registra um novo evento. |

## 4. Escolhas de projeto e justificativas

1. **`_id` legíveis (`HSP-001`, `RES-0001`, ...)** no lugar de `ObjectId`. Facilitam a leitura dos exemplos e combinam com os códigos usados no balcão. Numa API em produção, o `ObjectId` também funcionaria sem mudanças de modelagem.
2. **Características do quarto como array de tags** (*attribute pattern*): `["vista_mar", "banheira", "luxo"]`. Um único índice *multikey* atende a qualquer combinação (`$all`, `$in`), e criar uma característica nova não exige mudar o schema.
3. **Polimorfismo controlado.** Serviços (preço fixo × por item), pagamentos (`detalhes` de cartão × pix × dinheiro × faturado) e hóspedes (campos opcionais como `empresa`, `pets`, `acessibilidade`) variam de forma sem precisar de tabelas extras.
4. **Validação mínima com `$jsonSchema`.** Garante o núcleo (campos obrigatórios, tipos, enums de status) e deixa `additionalProperties` livre. É o equilíbrio entre **consistência** e **flexibilidade**.
5. **Reserva ≠ Hospedagem.** A reserva é a *intenção*: pode ser cancelada ou virar no-show. A hospedagem é o *fato*: check-in real, consumo, conta. Separar as duas evita documentos cheios de campos nulos e deixa cada coleção com um ciclo de vida claro.
6. **Pagamentos em coleção própria.** Uma reserva pode ter vários pagamentos (sinal + saldo), pagamentos podem ser estornados, e relatórios financeiros consultam *só* pagamentos por data. Isso justifica a coleção dedicada, indexada por `{status, data_pagamento}`.
7. **Datas como `Date` (BSON), em UTC, com agrupamentos no fuso `America/Sao_Paulo`.** Isso evita erros de mês e de dia da semana nos relatórios.

## 5. Esquema inicial das coleções

> Legenda: **obrigatório** em negrito · `[]` = array · `{}` = subdocumento · *itálico* = opcional/variável

### `hospedes`
| Campo | Tipo | Observação |
|---|---|---|
| **_id** | string | `HSP-000` |
| **nome** | string | |
| **documento** | {tipo, numero, *pais_emissor*} | tipo ∈ CPF, RG, PASSAPORTE, DNI · índice único em `numero` |
| **contato** | {email, *telefone*} | índice único em `email` |
| data_nascimento, nacionalidade | date, string | |
| endereco | {} | formato livre (CEP no Brasil, ZIP nos EUA...) |
| preferencias | string[] | |
| *fidelidade* | {nivel, pontos, desde} | só para participantes |
| *empresa*, *pets[]*, *dependentes[]*, *acessibilidade*, *restricoes_alimentares[]*, *idiomas[]* | variados | campos opcionais |

### `quartos`
| Campo | Tipo | Observação |
|---|---|---|
| **_id**, **numero** | string | `QRT-301` / `"301"` (único) |
| andar, area_m2 | number | |
| **tipo** | enum | standard, superior, luxo, suite_master, suite_presidencial |
| **capacidade** | {adultos, criancas} | |
| camas | [{tipo, quantidade}] | |
| **preco_diaria** | number | |
| **caracteristicas** | string[] | índice multikey |
| **status** | enum | disponivel, ocupado, manutencao, bloqueado |
| manutencoes_recentes | [{data, tipo, descricao, profissional_id}] | array limitado |
| avaliacoes_resumo | {media, total} | calculado de `feedbacks` |
| *acessibilidade*, *politica_pet*, *extras_suite* | {} | só onde se aplica |

### `profissionais`
| Campo | Tipo | Observação |
|---|---|---|
| **_id**, **nome**, **cargo** | string | |
| **setor** | enum | recepcao, governanca, alimentos_bebidas, spa, concierge, gerencia, manutencao |
| **ativo** | bool | desligados não são apagados (histórico) |
| admissao, *desligamento* | date | |
| turno, contato | string, {} | |
| *especialidades[]*, *certificacoes[]*, *idiomas[]*, *andares_responsavel[]* | arrays | variam por cargo |

### `servicos` (catálogo)
| Campo | Tipo | Observação |
|---|---|---|
| **_id**, **nome** | string | |
| **categoria** | enum | alimentacao, spa, lavanderia, transporte, lazer, hospedagem |
| **cobranca** | {modelo, preco, unidade, *itens[]*} | `preco_fixo` ou `por_item` |
| detalhes, *parceiro* | {} | livres por serviço |
| **ativo** | bool | |

### `reservas`
| Campo | Tipo | Observação |
|---|---|---|
| **_id** | string | `RES-0000` |
| **hospede** | {_id, nome, email} | referência estendida |
| **quarto** | {_id, numero, tipo} | referência estendida |
| **data_checkin**, **data_checkout** | date | |
| **noites**, ocupantes | number, {adultos, criancas} | |
| valor_diaria, **valor_estimado** | number | snapshot do preço |
| canal | string | site, app, telefone, agencia, balcao |
| **status** | enum | pendente, confirmada, em_andamento, concluida, cancelada, no_show |
| **historico_status** | [{status, data, origem, *obs*}] | linha do tempo |
| *agencia*, *cancelamento*, *solicitacoes_especiais[]* | variados | |
| criada_em | date | |

### `hospedagens`
| Campo | Tipo | Observação |
|---|---|---|
| **_id** | string | `HOS-0000` |
| **reserva_id** | string | único (1 reserva → no máx. 1 hospedagem) |
| **hospede**, **quarto** | {} | snapshot |
| **checkin_real**, checkout_real | date | |
| ocupantes | [{nome, principal, *parentesco*, *idade*}] | |
| **servicos_consumidos** | [{servico_id, nome, categoria, quantidade, valor_unitario \| itens[], valor_total, data, profissional_id, *observacoes*}] | embutido |
| ocorrencias | [{data, tipo, descricao, *profissional_id*, resolvida}] | |
| **valores** | {diarias, servicos, descontos, total} | |
| **status** | enum | em_andamento, finalizada |
| *pets[]*, *desconto_detalhe* | variados | |

### `pagamentos`
| Campo | Tipo | Observação |
|---|---|---|
| **_id** | string | `PAG-0000` |
| **reserva_id**, hospedagem_id, **hospede_id** | string | referências |
| **tipo** | enum | sinal, saldo, integral |
| **valor**, moeda | number, string | |
| **metodo** | enum | pix, cartao_credito, cartao_debito, dinheiro, faturado |
| detalhes | {} | **polimórfico**: muda conforme o método |
| **status** | enum | pendente, aprovado, recusado, estornado |
| data_pagamento, *vencimento* | date | |
| *estorno*, *observacoes* | variados | |

### `feedbacks`
| Campo | Tipo | Observação |
|---|---|---|
| **_id** | string | `FBK-0000` |
| **hospedagem_id**, reserva_id | string | único por hospedagem |
| **hospede**, **quarto** | {} | snapshot |
| notas | {limpeza, conforto, atendimento, localizacao, custo_beneficio} | 1 a 5 |
| **nota_geral** | number | média das notas |
| comentario, idioma, canal | string | índice de texto |
| tags | string[] | |
| **data** | date | |
| *fotos[]*, *profissionais_elogiados[]*, *resposta_hotel* | variados | |

## 6. Exemplos de documentos JSON

A pasta [`exemplos/`](exemplos/) tem um ou dois documentos reais de cada coleção, escolhidos para mostrar a variedade de formatos:

| Arquivo | O que observar |
|---|---|
| [`hospedes.exemplo.json`](exemplos/hospedes.exemplo.json) | hóspede corporativo (`empresa`) × hóspede com `pets` |
| [`quartos.exemplo.json`](exemplos/quartos.exemplo.json) | quarto de luxo × quarto com `politica_pet` |
| [`profissionais.exemplo.json`](exemplos/profissionais.exemplo.json) | certificações e especialidades embutidas |
| [`servicos.exemplo.json`](exemplos/servicos.exemplo.json) | cobrança por preço fixo × por item (frigobar) |
| [`reservas.exemplo.json`](exemplos/reservas.exemplo.json) | reserva cancelada com `historico_status` e `cancelamento` |
| [`hospedagens.exemplo.json`](exemplos/hospedagens.exemplo.json) | estadia com 5 serviços consumidos embutidos |
| [`pagamentos.exemplo.json`](exemplos/pagamentos.exemplo.json) | cartão de crédito parcelado × faturado para empresa |
| [`feedbacks.exemplo.json`](exemplos/feedbacks.exemplo.json) | avaliação crítica com resposta e compensação |

Trecho resumido de uma hospedagem:

```json
{
  "_id": "HOS-0001",
  "reserva_id": "RES-0001",
  "hospede": { "_id": "HSP-001", "nome": "Marina Albuquerque" },
  "quarto": { "_id": "QRT-301", "numero": "301", "tipo": "luxo" },
  "checkin_real": { "$date": "2025-12-20T17:00:00.000Z" },
  "checkout_real": { "$date": "2025-12-27T15:00:00.000Z" },
  "servicos_consumidos": [
    { "servico_id": "SRV-005", "nome": "Jantar romântico", "categoria": "alimentacao",
      "quantidade": 1, "valor_unitario": 390, "valor_total": 390,
      "data": { "$date": "2025-12-24T23:00:00.000Z" }, "profissional_id": "PRF-003",
      "observacoes": "Ceia de Natal no terraço" },
    { "servico_id": "SRV-006", "nome": "Frigobar", "categoria": "alimentacao",
      "itens": [ { "item": "agua", "quantidade": 4, "valor_unitario": 8, "valor_total": 32 },
                 { "item": "espumante", "quantidade": 1, "valor_unitario": 120, "valor_total": 120 } ],
      "quantidade": 5, "valor_total": 152,
      "data": { "$date": "2025-12-27T01:00:00.000Z" }, "profissional_id": null }
  ],
  "valores": { "diarias": 5950, "servicos": 1072, "descontos": 0, "total": 7022 },
  "status": "finalizada"
}
```
