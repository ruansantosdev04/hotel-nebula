# Parte 2 — Montagem do Núcleo

> Implementação física do banco **não relacional** no MongoDB: criação das coleções, validação, índices e inserção de documentos coerentes.

## Arquivos

| Arquivo | Função |
|---|---|
| [`01_criar_colecoes.js`](01_criar_colecoes.js) | Recria o banco `hotel_nebula`, cria as 8 coleções com validação `$jsonSchema` e os índices |
| [`02_inserir_dados.js`](02_inserir_dados.js) | Insere os documentos de exemplo, com valores calculados de forma consistente entre coleções |
| [`dados-exportados/`](dados-exportados/) | As coleções já populadas, em Extended JSON (formato do `mongoexport`) |
| [`importar_json.sh`](importar_json.sh) | Alternativa ao script 02: importa os JSONs com `mongoimport` |

## Como executar

Requisitos: MongoDB 5.0+ (local, Docker ou Atlas) e o `mongosh`.

```bash
# (opcional) subir um MongoDB local com Docker
docker run -d --name nebula-mongo -p 27017:27017 mongo:7
```

```bash
mongosh "mongodb://localhost:27017" --file parte2-implementacao/01_criar_colecoes.js
```

```bash
mongosh "mongodb://localhost:27017" --file parte2-implementacao/02_inserir_dados.js
```

Saída esperada:

```
hospedes       → 10 documentos inseridos
profissionais  → 8 documentos inseridos
quartos        → 10 documentos inseridos
servicos       → 8 documentos inseridos
reservas       → 19 documentos inseridos
hospedagens    → 15 documentos inseridos
pagamentos     → 29 documentos inseridos
feedbacks      → 14 documentos inseridos
```

Para usar o MongoDB Atlas, troque a URI por `mongodb+srv://usuario:senha@cluster.xxxxx.mongodb.net`.

## Conjunto de documentos

| Coleção | Qtde | Destaques da massa de dados |
|---|---:|---|
| `hospedes` | 10 | brasileiros e estrangeiros (CPF, passaporte, DNI), corporativo, família com dependentes, hóspede com pet, hóspede PcD, com e sem fidelidade |
| `quartos` | 10 | 5 tipos (standard → suíte presidencial), quarto acessível, pet friendly, quarto em manutenção |
| `profissionais` | 8 | 7 setores, um profissional desligado (`ativo: false`) |
| `servicos` | 8 | preço fixo × cobrança por item (frigobar), serviços com parceiro externo, serviço sazonal |
| `reservas` | 19 | dez/2025 a jan/2027: 15 concluídas, 2 futuras confirmadas, 1 cancelada, 1 no-show; canais site, app, telefone e agência |
| `hospedagens` | 15 | uma para cada reserva concluída; de 0 a 5 serviços consumidos; ocorrências, pets e desconto |
| `pagamentos` | 29 | sinal, saldo e integral; pix, crédito parcelado, débito, dinheiro e faturado; aprovado, pendente e estornado |
| `feedbacks` | 14 | notas por critério, comentários em pt, en e es, fotos, respostas do hotel com compensação |

**Consistência entre coleções.** O script gera os campos derivados a partir dos catálogos, sem digitação manual:
- `reserva.valor_estimado = noites × quarto.preco_diaria` (e o preço é copiado para `valor_diaria`);
- `hospedagem.valores.total = diárias + serviços − descontos`, e cada serviço consumido copia o preço do catálogo;
- a soma dos pagamentos aprovados de cada reserva é **igual** ao total da hospedagem. O sinal vale 30% e o saldo é o restante. As únicas exceções são o no-show (sinal retido) e a reserva futura (só o sinal foi pago);
- `quarto.avaliacoes_resumo` é recalculado a partir de `feedbacks` ao final da carga.

## Arquitetura adotada

```
                ┌────────────── núcleo cadastral ──────────────┐
                │  hospedes   quartos   profissionais  servicos │
                └──────┬─────────┬───────────┬────────────┬────┘
              ref+snapshot  ref+snapshot      ref          ref+snapshot
                       ▼         ▼            │             │
                ┌───────────────────────┐     │             │
                │       reservas        │     │             │
                │ historico_status[]    │     │             │
                └───┬──────────────┬────┘     │             │
             reserva_id        reserva_id     │             │
                    ▼              ▼          ▼             ▼
            ┌─────────────┐  ┌──────────────────────────────────┐
            │ pagamentos  │  │           hospedagens            │
            │ detalhes{}  │  │ servicos_consumidos[] ocorrencias│
            │ polimórfico │  └───────────────┬──────────────────┘
            └─────────────┘           hospedagem_id
                                             ▼
                                     ┌──────────────┐
                                     │  feedbacks   │──► resumo em quartos
                                     └──────────────┘    (computed pattern)
```

### Uso intencional de arrays e subdocumentos

| Estrutura | Onde | Por quê |
|---|---|---|
| Array de tags | `quartos.caracteristicas` | busca por qualquer combinação com 1 índice multikey |
| Array de eventos | `reservas.historico_status` | linha do tempo imutável de status |
| Array de subdocumentos | `hospedagens.servicos_consumidos` | itens da conta, lidos sempre junto com a estadia |
| Array aninhado em array | `servicos_consumidos[].itens[]` (frigobar) | consumo com estrutura diferente sem nova coleção |
| Array limitado | `quartos.manutencoes_recentes` | só as mais recentes (subset pattern) |
| Subdocumento snapshot | `reservas.hospede`, `reservas.quarto` | evita `$lookup` nas listagens e preserva o dado histórico |
| Subdocumento polimórfico | `pagamentos.detalhes`, `servicos.cobranca` | cada método ou serviço tem seus próprios campos |
| Subdocumento opcional | `hospedes.empresa`, `hospedes.pets`, `quartos.politica_pet` | existe só quando faz sentido, sem colunas nulas |

### Representando dados variáveis sem quebrar a estrutura

- O `$jsonSchema` valida **só o núcleo** (campos obrigatórios, tipos e enums de status) e deixa campos extras livres. Um hóspede com `pets` e outro com `empresa` convivem na mesma coleção, e documentos sem o núcleo são rejeitados:

  ```js
  db.reservas.insertOne({ _id: "RES-9999", status: "talvez" })
  // MongoServerError: Document failed validation
  ```

- `validationLevel: "moderate"`: se o schema evoluir, documentos antigos continuam atualizáveis. É a base para versionar o schema (um campo `schema_version`, por exemplo) quando a API crescer.
- Consultas tratam campos ausentes com `$exists` e `$ifNull`. Veja `A4` e `B2` na Parte 3.

### Escalabilidade

- **Índices guiados pelas consultas** (estão em `01_criar_colecoes.js`): `{status, data_pagamento}` para faturamento, `{quarto._id, data_checkin, data_checkout}` para disponibilidade, `{hospede._id, data_checkin}` para histórico, multikey em `caracteristicas` e índice de texto em português nos comentários.
- **Nenhum array cresce sem limite.** O que cresce sem limite (reservas, pagamentos, feedbacks) tem coleção própria.
- **Sharding futuro.** Com várias unidades da rede Nebula, as coleções operacionais podem receber um campo `hotel_id` e ser particionadas por `{ hotel_id: 1, data_checkin: 1 }`.
- **Valores monetários.** Os exemplos usam `double` para facilitar a leitura. Em produção, a recomendação é `Decimal128` (`NumberDecimal("850.00")`); o schema já aceita o tipo `decimal`.
- **Transações.** O check-out grava em `hospedagens`, `reservas` e `pagamentos`. Na API, essas escritas devem rodar numa transação multi-documento (`session.withTransaction`).
