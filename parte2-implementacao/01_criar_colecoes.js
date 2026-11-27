// =====================================================================
//  HOTEL NEBULA — Parte 2: Montagem do Núcleo
//  Script 01: criação do banco, das coleções (com validação) e índices
//
//  Como executar:
//    mongosh "mongodb://localhost:27017" --file parte2-implementacao/01_criar_colecoes.js
//
//  ATENÇÃO: este script APAGA o banco "hotel_nebula" e o recria do zero.
// =====================================================================

db = db.getSiblingDB("hotel_nebula");
db.dropDatabase();

// ---------------------------------------------------------------------
// Validação com $jsonSchema
//  - Exigimos apenas o NÚCLEO de cada documento (campos obrigatórios e tipos).
//  - additionalProperties fica liberado: campos variáveis (pets, empresa,
//    detalhes do pagamento, fotos etc.) entram sem "quebrar" a estrutura.
//  - validationLevel "moderate": documentos antigos que não seguem a
//    versão atual do schema continuam podendo ser atualizados.
// ---------------------------------------------------------------------
function criar(nome, schema) {
  db.createCollection(nome, {
    validator: { $jsonSchema: schema },
    validationLevel: "moderate",
    validationAction: "error"
  });
  print("Coleção criada: " + nome);
}

criar("hospedes", {
  bsonType: "object",
  required: ["_id", "nome", "documento", "contato"],
  properties: {
    _id: { bsonType: "string", pattern: "^HSP-[0-9]{3,}$" },
    nome: { bsonType: "string", minLength: 3 },
    documento: {
      bsonType: "object",
      required: ["tipo", "numero"],
      properties: {
        tipo: { enum: ["CPF", "RG", "PASSAPORTE", "DNI"] },
        numero: { bsonType: "string" }
      }
    },
    contato: {
      bsonType: "object",
      required: ["email"],
      properties: {
        email: { bsonType: "string", pattern: "^.+@.+\\..+$" },
        telefone: { bsonType: "string" }
      }
    },
    preferencias: { bsonType: "array", items: { bsonType: "string" } },
    fidelidade: {
      bsonType: "object",
      properties: {
        nivel: { enum: ["bronze", "prata", "ouro", "diamante"] },
        pontos: { bsonType: ["int", "long", "double"], minimum: 0 }
      }
    }
  }
});

criar("quartos", {
  bsonType: "object",
  required: ["_id", "numero", "tipo", "capacidade", "preco_diaria", "caracteristicas", "status"],
  properties: {
    _id: { bsonType: "string", pattern: "^QRT-[0-9]{3}$" },
    numero: { bsonType: "string" },
    andar: { bsonType: ["int", "double"] },
    tipo: { enum: ["standard", "superior", "luxo", "suite_master", "suite_presidencial"] },
    capacidade: {
      bsonType: "object",
      required: ["adultos"],
      properties: {
        adultos: { bsonType: ["int", "double"], minimum: 1 },
        criancas: { bsonType: ["int", "double"], minimum: 0 }
      }
    },
    preco_diaria: { bsonType: ["double", "int", "decimal"], minimum: 0 },
    caracteristicas: { bsonType: "array", items: { bsonType: "string" } },
    status: { enum: ["disponivel", "ocupado", "manutencao", "bloqueado"] }
  }
});

criar("profissionais", {
  bsonType: "object",
  required: ["_id", "nome", "cargo", "setor", "ativo"],
  properties: {
    _id: { bsonType: "string", pattern: "^PRF-[0-9]{3}$" },
    nome: { bsonType: "string" },
    cargo: { bsonType: "string" },
    setor: { enum: ["recepcao", "governanca", "alimentos_bebidas", "spa", "concierge", "gerencia", "manutencao"] },
    ativo: { bsonType: "bool" }
  }
});

criar("servicos", {
  bsonType: "object",
  required: ["_id", "nome", "categoria", "cobranca", "ativo"],
  properties: {
    _id: { bsonType: "string", pattern: "^SRV-[0-9]{3}$" },
    nome: { bsonType: "string" },
    categoria: { enum: ["alimentacao", "spa", "lavanderia", "transporte", "lazer", "hospedagem"] },
    cobranca: {
      bsonType: "object",
      required: ["modelo"],
      properties: {
        modelo: { enum: ["preco_fixo", "por_item"] },
        preco: { bsonType: ["double", "int", "decimal", "null"] },
        unidade: { bsonType: "string" }
      }
    },
    ativo: { bsonType: "bool" }
  }
});

criar("reservas", {
  bsonType: "object",
  required: ["_id", "hospede", "quarto", "data_checkin", "data_checkout", "noites", "valor_estimado", "status", "historico_status"],
  properties: {
    _id: { bsonType: "string", pattern: "^RES-[0-9]{4}$" },
    hospede: { bsonType: "object", required: ["_id", "nome"] },
    quarto: { bsonType: "object", required: ["_id", "numero", "tipo"] },
    data_checkin: { bsonType: "date" },
    data_checkout: { bsonType: "date" },
    noites: { bsonType: ["int", "double"], minimum: 1 },
    valor_estimado: { bsonType: ["double", "int", "decimal"], minimum: 0 },
    status: { enum: ["pendente", "confirmada", "em_andamento", "concluida", "cancelada", "no_show"] },
    historico_status: {
      bsonType: "array",
      minItems: 1,
      items: { bsonType: "object", required: ["status", "data"] }
    }
  }
});

criar("hospedagens", {
  bsonType: "object",
  required: ["_id", "reserva_id", "hospede", "quarto", "checkin_real", "servicos_consumidos", "valores", "status"],
  properties: {
    _id: { bsonType: "string", pattern: "^HOS-[0-9]{4}$" },
    reserva_id: { bsonType: "string" },
    checkin_real: { bsonType: "date" },
    checkout_real: { bsonType: ["date", "null"] },
    servicos_consumidos: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["servico_id", "nome", "quantidade", "valor_total", "data"]
      }
    },
    valores: {
      bsonType: "object",
      required: ["diarias", "servicos", "total"]
    },
    status: { enum: ["em_andamento", "finalizada"] }
  }
});

criar("pagamentos", {
  bsonType: "object",
  required: ["_id", "reserva_id", "hospede_id", "tipo", "valor", "metodo", "status"],
  properties: {
    _id: { bsonType: "string", pattern: "^PAG-[0-9]{4}$" },
    tipo: { enum: ["sinal", "saldo", "integral"] },
    valor: { bsonType: ["double", "int", "decimal"], minimum: 0 },
    metodo: { enum: ["pix", "cartao_credito", "cartao_debito", "dinheiro", "faturado"] },
    status: { enum: ["pendente", "aprovado", "recusado", "estornado"] },
    data_pagamento: { bsonType: ["date", "null"] }
  }
});

criar("feedbacks", {
  bsonType: "object",
  required: ["_id", "hospedagem_id", "hospede", "quarto", "nota_geral", "data"],
  properties: {
    _id: { bsonType: "string", pattern: "^FBK-[0-9]{4}$" },
    nota_geral: { bsonType: ["int", "double"], minimum: 1, maximum: 5 },
    notas: { bsonType: "object" },
    comentario: { bsonType: "string", maxLength: 3000 },
    tags: { bsonType: "array", items: { bsonType: "string" } }
  }
});

// ---------------------------------------------------------------------
// Índices — pensados a partir das consultas da Parte 3 e da futura API
// ---------------------------------------------------------------------
db.hospedes.createIndex({ "documento.numero": 1 }, { unique: true });
db.hospedes.createIndex({ "contato.email": 1 }, { unique: true });

db.quartos.createIndex({ numero: 1 }, { unique: true });
db.quartos.createIndex({ caracteristicas: 1 });            // multikey: busca por "vista_mar", "banheira"...
db.quartos.createIndex({ tipo: 1, preco_diaria: 1 });

db.profissionais.createIndex({ setor: 1, ativo: 1 });

db.reservas.createIndex({ "hospede._id": 1, data_checkin: -1 }); // histórico do hóspede
db.reservas.createIndex({ "quarto._id": 1, data_checkin: 1, data_checkout: 1 }); // disponibilidade
db.reservas.createIndex({ data_checkin: 1, status: 1 });  // ocupação por período

db.hospedagens.createIndex({ reserva_id: 1 }, { unique: true });
db.hospedagens.createIndex({ "hospede._id": 1 });
db.hospedagens.createIndex({ "servicos_consumidos.servico_id": 1 });

db.pagamentos.createIndex({ status: 1, data_pagamento: 1 }); // faturamento por período
db.pagamentos.createIndex({ reserva_id: 1 });

db.feedbacks.createIndex({ "quarto._id": 1, data: -1 });
db.feedbacks.createIndex({ hospedagem_id: 1 }, { unique: true });
db.feedbacks.createIndex({ comentario: "text", tags: "text" }, { default_language: "portuguese" });

print("\nBanco hotel_nebula criado com " + db.getCollectionNames().length + " coleções e índices.");
