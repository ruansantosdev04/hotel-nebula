# 🌌 Hotel Nebula: Banco de Dados Não Relacional

Projeto de banco de dados **orientado a documentos (MongoDB)** para a rede Hotel Nebula. Ele organiza hóspedes, quartos, reservas, hospedagens, serviços, pagamentos, profissionais e avaliações e serve de base para uma futura **API de gestão hoteleira**.

![Capa](./docs/capa.jpg)

O projeto passa por quatro etapas: compreensão do problema → modelagem → implementação → extração de dados.

## Estrutura do repositório

```
hotel-nebula/
├── parte1-modelagem/            # Parte 1 — Origem do Sistema
│   ├── README.md                # núcleos, coleções, embed × referência, justificativas, esquema
│   └── exemplos/                # exemplos de documentos JSON de cada coleção
├── parte2-implementacao/        # Parte 2 — Montagem do Núcleo
│   ├── README.md                # arquitetura adotada
│   ├── 01_criar_colecoes.js     # coleções + validação $jsonSchema + índices
│   ├── 02_inserir_dados.js      # inserção dos documentos
│   ├── dados-exportados/        # coleções exportadas (Extended JSON)
│   └── importar_json.sh         # importação alternativa via mongoimport
└── parte3-consultas/            # Parte 3 — Radar de Comando
    ├── README.md                # perguntas de negócio, consultas e resultados
    └── consultas.js             # 27 consultas (find + aggregation)
```

## Entregas

| Parte | Entregáveis | Onde |
|---|---|---|
| **1. Origem do Sistema** | estrutura do banco, descrição das coleções e documentos, proposta de modelagem, justificativas, esquema inicial, exemplos JSON | [`parte1-modelagem/`](parte1-modelagem/README.md) |
| **2. Montagem do Núcleo** | script de criação e de inserção, coleções exportadas, conjunto de documentos, explicação da arquitetura | [`parte2-implementacao/`](parte2-implementacao/README.md) |
| **3. Radar de Comando** | consultas por característica de quarto, hóspedes recorrentes, faturamento por período e ocupação | [`parte3-consultas/`](parte3-consultas/README.md) |

## Coleções

| Coleção | Conteúdo | Docs |
|---|---|---:|
| `hospedes` | cadastro, documento, contato, preferências, fidelidade | 10 |
| `quartos` | tipo, preço, capacidade, características (tags), manutenção | 10 |
| `profissionais` | equipe por setor, especialidades, certificações | 8 |
| `servicos` | catálogo de serviços extras | 8 |
| `reservas` | período, valores, status e histórico de status | 19 |
| `hospedagens` | estadia real com serviços consumidos embutidos | 15 |
| `pagamentos` | transações (sinal, saldo, integral) por método | 29 |
| `feedbacks` | avaliações por critério, comentários e respostas | 14 |

![Modelo de dados](./docs/modelo-de-dados.jpg)

## Exemplo de resultado

A consulta **C3** soma os pagamentos aprovados mês a mês. Com a massa de dados do projeto, o resultado de 2026 fica assim:

![Faturamento mensal em 2026](./docs/faturamento-2026.jpg)

## Como rodar

Requisitos: **MongoDB 5.0+** e **mongosh** (ou um cluster gratuito no MongoDB Atlas).

```bash
docker run -d --name nebula-mongo -p 27017:27017 mongo:7
```

```bash
mongosh "mongodb://localhost:27017" --file parte2-implementacao/01_criar_colecoes.js
```

```bash
mongosh "mongodb://localhost:27017" --file parte2-implementacao/02_inserir_dados.js
```

```bash
mongosh "mongodb://localhost:27017" --file parte3-consultas/consultas.js
```

## Principais decisões de modelagem

- **Reserva → hóspede/quarto:** referência + *snapshot* dos campos mais exibidos (referência estendida).
- **Avaliações:** coleção própria `feedbacks`; o quarto guarda só um resumo calculado (média e total).
- **Serviços consumidos:** embutidos na hospedagem, com snapshot do preço; o catálogo fica em `servicos`.
- **Histórico:** array de eventos `historico_status[]`, snapshots de preço e coleções próprias para tudo que cresce sem limite.
- **Flexibilidade:** `$jsonSchema` valida só o núcleo; campos variáveis (pets, empresa, detalhes de pagamento) são livres.

O detalhamento está em [`parte1-modelagem/README.md`](parte1-modelagem/README.md).

<img width="1904" height="801" alt="image" src="https://github.com/user-attachments/assets/0e6e46e0-c1e4-437e-86cb-2956ffc3065d" />

## 💬 Sobre o projeto

Esse projeto nasceu de um desafio: a rede Hotel Nebula tinha os dados espalhados em planilhas, papéis e sistemas diferentes, e a ideia era juntar tudo num banco só, que depois pudesse servir de base para uma API de gestão do hotel. Eu escolhi fazer isso com MongoDB, um banco orientado a documentos, em vez do modelo relacional que eu estava acostumado a usar.

Dividi o trabalho em três partes. Na primeira, entendi o problema e desenhei o banco: quais coleções existem, o que fica dentro de cada documento e o que vira referência. Essa foi a parte que mais me fez pensar. Por exemplo, a reserva guarda o id do hóspede e também uma cópia do nome e do e-mail dele. Assim, dá para listar as reservas sem precisar buscar em outra coleção, e o cadastro completo continua num lugar só. Já as avaliações ficaram numa coleção própria, porque crescem sem limite, e o quarto guarda só a média.

Na segunda parte, escrevi os scripts que criam as coleções com validação e índices e que inserem os dados de teste: hóspedes, quartos, reservas, hospedagens, pagamentos e avaliações, tudo pensado para os relatórios fazerem sentido. Na terceira, escrevi 27 consultas que respondem perguntas reais da gestão: quais quartos têm vista para o mar e banheira, quais hóspedes voltaram mais de uma vez, quanto o hotel faturou em cada mês, quais dias da semana são mais movimentados e qual foi a taxa de ocupação.

Foi o projeto em que eu mais aprendi a pensar em como os dados vão ser lidos antes de decidir como guardá-los.

### Tecnologias que usei

- **MongoDB:** o banco de dados do projeto. Os dados ficam em documentos JSON (BSON) dentro de 8 coleções: `hospedes`, `quartos`, `profissionais`, `servicos`, `reservas`, `hospedagens`, `pagamentos` e `feedbacks`.

- **mongosh:** o shell do MongoDB, que usei para rodar os scripts. Cada parte tem um arquivo `.js` que pode ser executado com `mongosh --file`.

- **Validação com $jsonSchema:** no `01_criar_colecoes.js`, cada coleção é criada com um validador que exige só os campos principais, os tipos e os valores permitidos (como os status da reserva). Os campos opcionais, como pets ou dados da empresa, ficam livres.

- **Índices:** criei índices únicos (documento e e-mail do hóspede, número do quarto), índices compostos para as buscas mais comuns (histórico do hóspede, disponibilidade por período), um índice multikey no array de características do quarto e um índice de texto em português nos comentários das avaliações.

- **Embutir × referenciar:** os serviços consumidos ficam embutidos dentro da hospedagem, e o histórico de status fica como um array de eventos dentro da reserva. Já hóspedes, quartos e pagamentos são referenciados pelo `_id`, com uma cópia (snapshot) dos campos mais usados.

- **Consultas com find:** para as buscas simples, como quartos com certas características (`$all`, `$in`), faixa de preço e campos que só existem em alguns documentos (`$exists`).

- **Aggregation pipeline:** a maior parte dos relatórios usa `aggregate` com `$match`, `$group`, `$sort`, `$project`, `$unwind` e `$lookup`. Para datas, usei `$dateToString`, `$year`, `$month` e `$dayOfWeek` sempre no fuso `America/Sao_Paulo`, e para a taxa de ocupação usei `$range` e `$dateAdd` para transformar cada reserva em uma linha por noite.

- **Extended JSON e mongoimport:** exportei as coleções em Extended JSON (com `$date` nas datas) e deixei um script `importar_json.sh` que importa tudo com o `mongoimport`, como alternativa ao script de inserção.

- **Docker:** para subir um MongoDB local rapidamente com `docker run mongo:7`, sem instalar nada na máquina.
