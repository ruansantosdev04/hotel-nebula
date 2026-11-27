// =====================================================================
//  HOTEL NEBULA — Parte 2: Montagem do Núcleo
//  Script 02: inserção dos documentos de exemplo
//
//  Como executar (depois do script 01):
//    mongosh "mongodb://localhost:27017" --file parte2-implementacao/02_inserir_dados.js
//
//  Os catálogos (hóspedes, quartos, profissionais, serviços) são escritos
//  por extenso. Reservas, hospedagens e pagamentos usam pequenas funções
//  auxiliares que copiam os "snapshots" e calculam os valores a partir dos
//  catálogos — assim os dados ficam CONSISTENTES entre as coleções
//  (o preço da diária na reserva bate com o quarto, o total da hospedagem
//  bate com a soma dos pagamentos, etc.).
// =====================================================================

db = db.getSiblingDB("hotel_nebula");

(function () {
  // Datas sempre no fuso de Brasília (-03:00)
  const D = (s) => new Date(s.length === 10 ? s + "T12:00:00-03:00" : s);
  const dia = (s, hora) => new Date(s + "T" + hora + ":00-03:00");
  const round2 = (n) => Math.round(n * 100) / 100;
  const porId = (lista) => Object.fromEntries(lista.map((d) => [d._id, d]));

  // ===================================================================
  // 1) HÓSPEDES — note os campos opcionais/variáveis (empresa, pets,
  //    acessibilidade, dependentes...) que só existem quando fazem sentido
  // ===================================================================
  const hospedes = [
    {
      _id: "HSP-001", nome: "Marina Albuquerque",
      documento: { tipo: "CPF", numero: "123.456.789-01" },
      data_nascimento: D("1988-03-14"), nacionalidade: "BR",
      contato: { email: "marina.albuquerque@email.com", telefone: "+55 11 98877-1122" },
      endereco: { logradouro: "Rua das Acácias, 120", cidade: "São Paulo", uf: "SP", pais: "Brasil", cep: "04012-000" },
      preferencias: ["andar_alto", "travesseiro_pluma", "vista_mar"],
      fidelidade: { nivel: "ouro", pontos: 12850, desde: D("2023-06-01") },
      criado_em: D("2023-06-01T10:00:00-03:00")
    },
    {
      _id: "HSP-002", nome: "Rafael Tavares",
      documento: { tipo: "CPF", numero: "234.567.890-12" },
      data_nascimento: D("1979-11-02"), nacionalidade: "BR",
      contato: { email: "rafael.tavares@orionconsult.com", telefone: "+55 21 99654-3210" },
      endereco: { logradouro: "Av. Atlântica, 2200, ap. 801", cidade: "Rio de Janeiro", uf: "RJ", pais: "Brasil", cep: "22041-001" },
      preferencias: ["check_in_antecipado", "mesa_de_trabalho"],
      fidelidade: { nivel: "prata", pontos: 4200, desde: D("2024-02-10") },
      empresa: { nome: "Orion Consultoria", cnpj: "12.345.678/0001-90", centro_custo: "VIAGENS-RJ" },
      criado_em: D("2024-02-10T09:30:00-03:00")
    },
    {
      _id: "HSP-003", nome: "John Whitaker",
      documento: { tipo: "PASSAPORTE", numero: "US5521887", pais_emissor: "EUA" },
      data_nascimento: D("1971-07-22"), nacionalidade: "US",
      contato: { email: "j.whitaker@mail.us", telefone: "+1 512 555-0199" },
      endereco: { logradouro: "1200 Congress Ave", cidade: "Austin", estado: "TX", pais: "Estados Unidos", zip: "78701" },
      idiomas: ["en"],
      preferencias: ["vista_mar", "jornal_impresso"],
      restricoes_alimentares: ["sem_gluten"],
      fidelidade: { nivel: "diamante", pontos: 30500, desde: D("2022-09-15") },
      criado_em: D("2022-09-15T16:20:00-03:00")
    },
    {
      _id: "HSP-004", nome: "Camila Nunes",
      documento: { tipo: "CPF", numero: "345.678.901-23" },
      data_nascimento: D("1995-05-30"), nacionalidade: "BR",
      contato: { email: "camila.nunes@email.com", telefone: "+55 31 98123-4567" },
      endereco: { logradouro: "Rua da Bahia, 900", cidade: "Belo Horizonte", uf: "MG", pais: "Brasil", cep: "30160-011" },
      preferencias: ["quarto_silencioso"],
      // sem programa de fidelidade: o campo simplesmente não existe
      criado_em: D("2026-01-05T20:10:00-03:00")
    },
    {
      _id: "HSP-005", nome: "Lucas Ferreira",
      documento: { tipo: "CPF", numero: "456.789.012-34" },
      data_nascimento: D("1990-12-08"), nacionalidade: "BR",
      contato: { email: "lucas.ferreira@email.com", telefone: "+55 41 99777-8899" },
      endereco: { logradouro: "Rua XV de Novembro, 450", cidade: "Curitiba", uf: "PR", pais: "Brasil", cep: "80020-310" },
      preferencias: ["champanhe_boas_vindas"],
      datas_especiais: [{ tipo: "aniversario_casamento", dia_mes: "12/06" }],
      fidelidade: { nivel: "prata", pontos: 6100, desde: D("2025-08-20") },
      criado_em: D("2025-08-20T11:45:00-03:00")
    },
    {
      _id: "HSP-006", nome: "Patrícia Gomes",
      documento: { tipo: "CPF", numero: "567.890.123-45" },
      data_nascimento: D("1986-09-19"), nacionalidade: "BR",
      contato: { email: "patricia.gomes@email.com", telefone: "+55 71 98456-1230" },
      endereco: { logradouro: "Av. Oceânica, 77", cidade: "Salvador", uf: "BA", pais: "Brasil", cep: "40170-010" },
      preferencias: ["berco", "cardapio_infantil"],
      dependentes: [
        { nome: "Theo Gomes", data_nascimento: D("2020-04-11") },
        { nome: "Lara Gomes", data_nascimento: D("2023-01-27") }
      ],
      fidelidade: { nivel: "bronze", pontos: 1800, desde: D("2025-12-01") },
      criado_em: D("2025-12-01T08:00:00-03:00")
    },
    {
      _id: "HSP-007", nome: "Bruno Sato",
      documento: { tipo: "CPF", numero: "678.901.234-56" },
      data_nascimento: D("1992-02-25"), nacionalidade: "BR",
      contato: { email: "bruno.sato@email.com", telefone: "+55 51 99321-6547" },
      endereco: { logradouro: "Rua Padre Chagas, 300", cidade: "Porto Alegre", uf: "RS", pais: "Brasil", cep: "90570-080" },
      preferencias: ["pet_friendly"],
      pets: [{ nome: "Paçoca", especie: "cachorro", porte: "pequeno", vacinado: true }],
      criado_em: D("2026-03-10T14:00:00-03:00")
    },
    {
      _id: "HSP-008", nome: "Sofía Martínez",
      documento: { tipo: "DNI", numero: "AR-38455120", pais_emissor: "Argentina" },
      data_nascimento: D("1993-10-03"), nacionalidade: "AR",
      contato: { email: "sofia.martinez@correo.ar", telefone: "+54 11 5555-7788" },
      endereco: { logradouro: "Av. Corrientes 1500", cidade: "Buenos Aires", pais: "Argentina", cep: "C1042" },
      idiomas: ["es", "pt"],
      preferencias: ["vista_mar"],
      criado_em: D("2026-03-28T19:00:00-03:00")
    },
    {
      _id: "HSP-009", nome: "Diego Ramos",
      documento: { tipo: "CPF", numero: "789.012.345-67" },
      data_nascimento: D("1984-06-17"), nacionalidade: "BR",
      contato: { email: "diego.ramos@email.com", telefone: "+55 81 98765-0001" },
      endereco: { logradouro: "Rua do Bom Jesus, 50", cidade: "Recife", uf: "PE", pais: "Brasil", cep: "50030-170" },
      acessibilidade: { necessidade: "cadeira_de_rodas", observacoes: "Necessita quarto adaptado e vaga próxima ao elevador" },
      criado_em: D("2026-08-01T10:00:00-03:00")
    },
    {
      _id: "HSP-010", nome: "Helena Vasconcelos",
      documento: { tipo: "CPF", numero: "890.123.456-78" },
      data_nascimento: D("1999-01-09"), nacionalidade: "BR",
      contato: { email: "helena.v@email.com" },
      endereco: { cidade: "Florianópolis", uf: "SC", pais: "Brasil" },
      fidelidade: { nivel: "bronze", pontos: 900, desde: D("2026-09-20") },
      criado_em: D("2026-09-20T21:30:00-03:00")
    }
  ];

  // ===================================================================
  // 2) PROFISSIONAIS
  // ===================================================================
  const profissionais = [
    { _id: "PRF-001", nome: "Aline Costa", cargo: "Recepcionista", setor: "recepcao", admissao: D("2021-03-01"),
      turno: "manha", idiomas: ["pt", "en", "es"], ativo: true,
      contato: { email: "aline.costa@hotelnebula.com", ramal: "101" } },
    { _id: "PRF-002", nome: "Joana Ribeiro", cargo: "Camareira", setor: "governanca", admissao: D("2019-08-12"),
      turno: "manha", andares_responsavel: [1, 2], ativo: true,
      contato: { email: "joana.ribeiro@hotelnebula.com", ramal: "210" } },
    { _id: "PRF-003", nome: "André Moreau", cargo: "Chef executivo", setor: "alimentos_bebidas", admissao: D("2020-01-15"),
      turno: "tarde", especialidades: ["cozinha_francesa", "frutos_do_mar"],
      certificacoes: [{ nome: "Le Cordon Bleu — Cuisine", ano: 2012 }], ativo: true,
      contato: { email: "andre.moreau@hotelnebula.com", ramal: "305" } },
    { _id: "PRF-004", nome: "Kaori Tanaka", cargo: "Massoterapeuta", setor: "spa", admissao: D("2022-05-02"),
      turno: "tarde", especialidades: ["massagem_relaxante", "shiatsu", "pedras_quentes"],
      certificacoes: [{ nome: "Formação em Shiatsu", ano: 2018 }, { nome: "Aromaterapia clínica", ano: 2021 }], ativo: true,
      contato: { email: "kaori.tanaka@hotelnebula.com", ramal: "402" } },
    { _id: "PRF-005", nome: "Marcos Vieira", cargo: "Concierge", setor: "concierge", admissao: D("2018-11-20"),
      turno: "noite", idiomas: ["pt", "en", "fr"], ativo: true,
      contato: { email: "marcos.vieira@hotelnebula.com", ramal: "102" } },
    { _id: "PRF-006", nome: "Renata Prado", cargo: "Gerente geral", setor: "gerencia", admissao: D("2017-02-06"),
      turno: "comercial", ativo: true,
      contato: { email: "renata.prado@hotelnebula.com", ramal: "500" } },
    { _id: "PRF-007", nome: "Carlos Mendes", cargo: "Técnico de manutenção", setor: "manutencao", admissao: D("2020-07-07"),
      turno: "manha", especialidades: ["hidraulica", "eletrica", "climatizacao"], ativo: true,
      contato: { email: "carlos.mendes@hotelnebula.com", ramal: "600" } },
    { _id: "PRF-008", nome: "Paulo Lima", cargo: "Recepcionista", setor: "recepcao", admissao: D("2023-04-03"),
      desligamento: D("2026-06-30"), turno: "noite", ativo: false,
      contato: { email: "paulo.lima@hotelnebula.com" } }
  ];

  // ===================================================================
  // 3) QUARTOS — "caracteristicas" é um array de tags (attribute pattern),
  //    o que permite buscar "vista_mar", "banheira", "luxo" com um único índice
  // ===================================================================
  const quartos = [
    { _id: "QRT-101", numero: "101", andar: 1, tipo: "standard", area_m2: 22,
      capacidade: { adultos: 2, criancas: 0 }, camas: [{ tipo: "casal", quantidade: 1 }], preco_diaria: 320,
      caracteristicas: ["vista_jardim", "ar_condicionado", "wifi", "smart_tv"], status: "disponivel",
      manutencoes_recentes: [{ data: D("2026-08-14"), tipo: "preventiva", descricao: "Troca do filtro do ar-condicionado", profissional_id: "PRF-007" }] },
    { _id: "QRT-102", numero: "102", andar: 1, tipo: "standard", area_m2: 28,
      capacidade: { adultos: 2, criancas: 1 }, camas: [{ tipo: "casal", quantidade: 1 }], preco_diaria: 360,
      caracteristicas: ["vista_cidade", "ar_condicionado", "wifi", "acessivel"], status: "disponivel",
      acessibilidade: { barras_apoio: true, porta_larga_cm: 90, chuveiro_sem_degrau: true, altura_cama_cm: 46 },
      manutencoes_recentes: [] },
    { _id: "QRT-103", numero: "103", andar: 1, tipo: "standard", area_m2: 24,
      capacidade: { adultos: 2, criancas: 0 }, camas: [{ tipo: "casal", quantidade: 1 }], preco_diaria: 300,
      caracteristicas: ["vista_jardim", "ar_condicionado", "wifi", "pet_friendly"], status: "disponivel",
      politica_pet: { portes_aceitos: ["pequeno", "medio"], taxa_diaria: 0, itens: ["cama_pet", "comedouro"] },
      manutencoes_recentes: [] },
    { _id: "QRT-201", numero: "201", andar: 2, tipo: "superior", area_m2: 30,
      capacidade: { adultos: 2, criancas: 1 }, camas: [{ tipo: "queen", quantidade: 1 }], preco_diaria: 480,
      caracteristicas: ["vista_mar", "varanda", "ar_condicionado", "wifi", "frigobar"], status: "disponivel",
      manutencoes_recentes: [] },
    { _id: "QRT-202", numero: "202", andar: 2, tipo: "superior", area_m2: 32,
      capacidade: { adultos: 2, criancas: 0 }, camas: [{ tipo: "queen", quantidade: 1 }], preco_diaria: 520,
      caracteristicas: ["vista_mar", "banheira", "ar_condicionado", "wifi", "frigobar"], status: "disponivel",
      manutencoes_recentes: [{ data: D("2026-10-02"), tipo: "corretiva", descricao: "Vedação da banheira", profissional_id: "PRF-007" }] },
    { _id: "QRT-203", numero: "203", andar: 2, tipo: "superior", area_m2: 40,
      capacidade: { adultos: 2, criancas: 2 }, camas: [{ tipo: "casal", quantidade: 1 }, { tipo: "solteiro", quantidade: 2 }], preco_diaria: 560,
      caracteristicas: ["vista_cidade", "ar_condicionado", "wifi", "frigobar", "familia", "berco_disponivel"], status: "disponivel",
      manutencoes_recentes: [{ data: D("2026-03-08"), tipo: "corretiva", descricao: "Ajuste na pressão do chuveiro", profissional_id: "PRF-007" }] },
    { _id: "QRT-301", numero: "301", andar: 3, tipo: "luxo", area_m2: 45,
      capacidade: { adultos: 2, criancas: 1 }, camas: [{ tipo: "king", quantidade: 1 }], preco_diaria: 850,
      caracteristicas: ["vista_mar", "banheira", "varanda", "luxo", "ar_condicionado", "wifi", "frigobar", "cafeteira_expresso"], status: "disponivel",
      manutencoes_recentes: [] },
    { _id: "QRT-302", numero: "302", andar: 3, tipo: "luxo", area_m2: 42,
      capacidade: { adultos: 2, criancas: 0 }, camas: [{ tipo: "king", quantidade: 1 }], preco_diaria: 790,
      caracteristicas: ["vista_montanha", "banheira", "lareira", "luxo", "ar_condicionado", "wifi", "frigobar"], status: "manutencao",
      manutencoes_recentes: [{ data: D("2026-11-25"), tipo: "corretiva", descricao: "Revisão da chaminé da lareira", profissional_id: "PRF-007", previsao_termino: D("2026-11-29") }] },
    { _id: "QRT-401", numero: "401", andar: 4, tipo: "suite_presidencial", area_m2: 120,
      capacidade: { adultos: 4, criancas: 2 }, camas: [{ tipo: "king", quantidade: 2 }], preco_diaria: 1800,
      caracteristicas: ["vista_mar", "banheira", "hidromassagem", "luxo", "piscina_privativa", "mordomo", "sala_estar", "varanda", "wifi", "frigobar"], status: "disponivel",
      extras_suite: { mordomo_24h: true, adega: { garrafas: 24 }, sala_reuniao: { lugares: 8 } },
      manutencoes_recentes: [] },
    { _id: "QRT-402", numero: "402", andar: 4, tipo: "suite_master", area_m2: 80,
      capacidade: { adultos: 3, criancas: 1 }, camas: [{ tipo: "king", quantidade: 1 }, { tipo: "sofa_cama", quantidade: 1 }], preco_diaria: 1350,
      caracteristicas: ["vista_mar", "luxo", "sala_estar", "varanda", "ar_condicionado", "wifi", "frigobar", "cafeteira_expresso"], status: "disponivel",
      manutencoes_recentes: [] }
  ].map((q) => Object.assign(q, { avaliacoes_resumo: { media: null, total: 0 } }));

  // ===================================================================
  // 4) SERVIÇOS (catálogo) — padrão polimórfico: a forma de cobrança e os
  //    detalhes mudam de um serviço para outro
  // ===================================================================
  const servicos = [
    { _id: "SRV-001", nome: "Café da manhã no quarto", categoria: "alimentacao",
      cobranca: { modelo: "preco_fixo", preco: 65, unidade: "pessoa" },
      detalhes: { horario: "06:30-11:00", opcoes_dieta: ["sem_gluten", "vegano", "sem_lactose"] }, ativo: true },
    { _id: "SRV-002", nome: "Massagem relaxante (60 min)", categoria: "spa",
      cobranca: { modelo: "preco_fixo", preco: 220, unidade: "sessao" },
      detalhes: { duracao_min: 60, requer_agendamento: true, setor_responsavel: "spa" }, ativo: true },
    { _id: "SRV-003", nome: "Lavanderia", categoria: "lavanderia",
      cobranca: { modelo: "preco_fixo", preco: 18, unidade: "peca" },
      detalhes: { prazo_horas: 24, express_disponivel: true }, ativo: true },
    { _id: "SRV-004", nome: "Transfer aeroporto", categoria: "transporte",
      cobranca: { modelo: "preco_fixo", preco: 180, unidade: "trecho" },
      detalhes: { veiculo: "Sedan executivo", capacidade: 4 },
      parceiro: { nome: "Vega Transportes", telefone: "+55 11 3000-1000" }, ativo: true },
    { _id: "SRV-005", nome: "Jantar romântico", categoria: "alimentacao",
      cobranca: { modelo: "preco_fixo", preco: 390, unidade: "casal" },
      detalhes: { inclui: ["entrada", "prato principal", "sobremesa", "vinho"], local: "terraço" }, ativo: true },
    { _id: "SRV-006", nome: "Frigobar", categoria: "alimentacao",
      cobranca: { modelo: "por_item", preco: null, unidade: "item",
        itens: [{ item: "agua", preco: 8 }, { item: "refrigerante", preco: 10 }, { item: "chocolate", preco: 15 }, { item: "espumante", preco: 120 }] },
      ativo: true },
    { _id: "SRV-007", nome: "Passeio de barco", categoria: "lazer",
      cobranca: { modelo: "preco_fixo", preco: 450, unidade: "pessoa" },
      detalhes: { duracao_horas: 4, sazonal: true, meses_disponiveis: [11, 12, 1, 2, 3] },
      parceiro: { nome: "Maré Alta Turismo", telefone: "+55 11 3000-2000" }, ativo: true },
    { _id: "SRV-008", nome: "Late checkout (até 16h)", categoria: "hospedagem",
      cobranca: { modelo: "preco_fixo", preco: 150, unidade: "unidade" }, ativo: true }
  ];

  const H = porId(hospedes), Q = porId(quartos), S = porId(servicos);

  // ===================================================================
  // 5) RESERVAS — referência + "snapshot" (extended reference) do hóspede
  //    e do quarto, e histórico de status como array de eventos
  // ===================================================================
  function reserva(id, hospedeId, quartoId, checkin, checkout, status, criadaEm, extra) {
    extra = extra || {};
    const h = H[hospedeId], q = Q[quartoId];
    const noites = Math.round((new Date(checkout) - new Date(checkin)) / 86400000);
    const r = {
      _id: id,
      hospede: { _id: h._id, nome: h.nome, email: h.contato.email },
      quarto: { _id: q._id, numero: q.numero, tipo: q.tipo },
      data_checkin: dia(checkin, "14:00"),
      data_checkout: dia(checkout, "12:00"),
      noites: noites,
      ocupantes: extra.ocupantes || { adultos: 2, criancas: 0 },
      valor_diaria: q.preco_diaria,
      valor_estimado: round2(noites * q.preco_diaria),
      canal: extra.canal || "site",
      status: status,
      criada_em: D(criadaEm)
    };
    if (extra.agencia) r.agencia = extra.agencia;
    if (extra.solicitacoes) r.solicitacoes_especiais = extra.solicitacoes;

    // histórico de status: cada mudança vira um evento (nunca sobrescrevemos)
    const hist = [{ status: "pendente", data: D(criadaEm), origem: r.canal }];
    hist.push({ status: "confirmada", data: new Date(D(criadaEm).getTime() + 3600000), origem: "sistema", obs: "Pagamento/garantia recebido" });
    if (status === "cancelada") {
      hist.push({ status: "cancelada", data: D(extra.cancelamento.data), origem: "hospede" });
      r.cancelamento = { data: D(extra.cancelamento.data), motivo: extra.cancelamento.motivo, multa: extra.cancelamento.multa };
    }
    if (status === "no_show") {
      hist.push({ status: "no_show", data: dia(checkout, "12:00"), origem: "recepcao", obs: "Hóspede não compareceu" });
    }
    if (status === "concluida") {
      hist.push({ status: "em_andamento", data: r.data_checkin, origem: "recepcao" });
      hist.push({ status: "concluida", data: r.data_checkout, origem: "recepcao" });
    }
    r.historico_status = hist;
    return r;
  }

  const reservas = [
    reserva("RES-0001", "HSP-001", "QRT-301", "2025-12-20", "2025-12-27", "concluida", "2025-10-02T10:15:00-03:00",
      { solicitacoes: ["decoração de Natal no quarto"] }),
    reserva("RES-0002", "HSP-002", "QRT-201", "2025-12-28", "2026-01-02", "concluida", "2025-11-18T15:40:00-03:00",
      { canal: "telefone", ocupantes: { adultos: 1, criancas: 0 } }),
    reserva("RES-0003", "HSP-003", "QRT-401", "2026-01-10", "2026-01-14", "concluida", "2025-11-30T22:05:00-03:00",
      { canal: "agencia", agencia: { nome: "Blue Horizon Travel", comissao_pct: 10, localizador: "BHT-77812" }, ocupantes: { adultos: 2, criancas: 0 } }),
    reserva("RES-0004", "HSP-004", "QRT-102", "2026-01-23", "2026-01-25", "concluida", "2026-01-05T20:12:00-03:00",
      { ocupantes: { adultos: 1, criancas: 0 } }),
    reserva("RES-0005", "HSP-005", "QRT-202", "2026-02-13", "2026-02-17", "concluida", "2025-12-15T09:00:00-03:00",
      { canal: "app" }),
    reserva("RES-0006", "HSP-001", "QRT-202", "2026-02-20", "2026-02-22", "cancelada", "2026-01-28T18:30:00-03:00",
      { canal: "app", cancelamento: { data: "2026-02-10T08:00:00-03:00", motivo: "Mudança de agenda", multa: 0 } }),
    reserva("RES-0007", "HSP-006", "QRT-203", "2026-03-06", "2026-03-09", "concluida", "2026-02-01T13:00:00-03:00",
      { ocupantes: { adultos: 2, criancas: 2 }, solicitacoes: ["berço", "cardápio infantil"] }),
    reserva("RES-0008", "HSP-007", "QRT-103", "2026-04-03", "2026-04-06", "concluida", "2026-03-10T14:05:00-03:00",
      { ocupantes: { adultos: 1, criancas: 0 }, solicitacoes: ["hospedagem com pet (Paçoca)"] }),
    reserva("RES-0009", "HSP-003", "QRT-302", "2026-04-17", "2026-04-21", "concluida", "2026-03-02T11:11:00-03:00",
      { canal: "agencia", agencia: { nome: "Blue Horizon Travel", comissao_pct: 10, localizador: "BHT-80190" } }),
    reserva("RES-0010", "HSP-008", "QRT-402", "2026-04-24", "2026-04-26", "concluida", "2026-03-28T19:20:00-03:00"),
    reserva("RES-0011", "HSP-002", "QRT-101", "2026-05-15", "2026-05-17", "no_show", "2026-05-02T10:00:00-03:00",
      { canal: "telefone", ocupantes: { adultos: 1, criancas: 0 } }),
    reserva("RES-0012", "HSP-005", "QRT-301", "2026-06-12", "2026-06-14", "concluida", "2026-05-20T21:00:00-03:00",
      { canal: "app", solicitacoes: ["pétalas de rosa", "champanhe de boas-vindas"] }),
    reserva("RES-0013", "HSP-004", "QRT-201", "2026-07-03", "2026-07-10", "concluida", "2026-05-11T12:30:00-03:00",
      { ocupantes: { adultos: 2, criancas: 0 } }),
    reserva("RES-0014", "HSP-001", "QRT-401", "2026-07-17", "2026-07-20", "concluida", "2026-06-01T09:45:00-03:00",
      { canal: "app", ocupantes: { adultos: 4, criancas: 0 } }),
    reserva("RES-0015", "HSP-006", "QRT-203", "2026-07-24", "2026-07-31", "concluida", "2026-04-15T16:00:00-03:00",
      { ocupantes: { adultos: 2, criancas: 2 }, solicitacoes: ["berço"] }),
    reserva("RES-0016", "HSP-009", "QRT-102", "2026-09-04", "2026-09-07", "concluida", "2026-08-01T10:05:00-03:00",
      { canal: "telefone", ocupantes: { adultos: 1, criancas: 0 }, solicitacoes: ["vaga PcD próxima ao elevador"] }),
    reserva("RES-0017", "HSP-010", "QRT-302", "2026-10-09", "2026-10-12", "concluida", "2026-09-20T21:35:00-03:00"),
    reserva("RES-0018", "HSP-003", "QRT-202", "2026-12-18", "2026-12-22", "confirmada", "2026-11-20T07:50:00-03:00",
      { canal: "agencia", agencia: { nome: "Blue Horizon Travel", comissao_pct: 10, localizador: "BHT-91544" } }),
    reserva("RES-0019", "HSP-002", "QRT-402", "2026-12-29", "2027-01-02", "confirmada", "2026-11-25T17:10:00-03:00",
      { canal: "telefone", ocupantes: { adultos: 2, criancas: 1 }, solicitacoes: ["réveillon: mesa no terraço"] })
  ];
  const R = porId(reservas);

  // ===================================================================
  // 6) HOSPEDAGENS — a estadia "real". Serviços consumidos ficam EMBUTIDOS
  //    (pertencem a uma única estadia e são lidos junto com ela)
  // ===================================================================
  function consumo(c) {
    const s = S[c.servico];
    const item = {
      servico_id: s._id, nome: s.nome, categoria: s.categoria,
      data: D(c.data), profissional_id: c.profissional || null
    };
    if (s.cobranca.modelo === "por_item") {
      // frigobar: o documento guarda os itens consumidos (estrutura variável)
      item.itens = c.itens.map((i) => {
        const preco = s.cobranca.itens.find((x) => x.item === i.item).preco;
        return { item: i.item, quantidade: i.qtd, valor_unitario: preco, valor_total: preco * i.qtd };
      });
      item.quantidade = item.itens.reduce((a, i) => a + i.quantidade, 0);
      item.valor_total = item.itens.reduce((a, i) => a + i.valor_total, 0);
    } else {
      item.quantidade = c.qtd;
      item.valor_unitario = s.cobranca.preco;
      item.valor_total = round2(c.qtd * s.cobranca.preco);
    }
    if (c.obs) item.observacoes = c.obs;
    return item;
  }

  function hospedagem(id, reservaId, extra) {
    extra = extra || {};
    const r = R[reservaId];
    const servicosConsumidos = (extra.servicos || []).map(consumo);
    const totalServicos = servicosConsumidos.reduce((a, s) => a + s.valor_total, 0);
    const desconto = extra.desconto ? extra.desconto.valor : 0;
    const doc = {
      _id: id,
      reserva_id: r._id,
      hospede: { _id: r.hospede._id, nome: r.hospede.nome },
      quarto: r.quarto,
      checkin_real: new Date(r.data_checkin.getTime() + (extra.atrasoCheckinMin || 0) * 60000),
      checkout_real: new Date(r.data_checkout.getTime() - (extra.checkoutAntecipadoMin || 0) * 60000),
      ocupantes: [{ nome: r.hospede.nome, principal: true }].concat(extra.acompanhantes || []),
      servicos_consumidos: servicosConsumidos,
      ocorrencias: extra.ocorrencias || [],
      valores: {
        diarias: r.valor_estimado,
        servicos: round2(totalServicos),
        descontos: desconto,
        total: round2(r.valor_estimado + totalServicos - desconto)
      },
      atendido_por: extra.atendido_por || "PRF-001",
      status: "finalizada"
    };
    if (extra.desconto) doc.desconto_detalhe = extra.desconto;
    if (extra.pets) doc.pets = extra.pets;
    return doc;
  }

  const hospedagens = [
    hospedagem("HOS-0001", "RES-0001", {
      acompanhantes: [{ nome: "Eduardo Albuquerque", parentesco: "cônjuge" }],
      servicos: [
        { servico: "SRV-004", qtd: 1, data: "2025-12-20T11:00:00-03:00", profissional: "PRF-005", obs: "Aeroporto → hotel" },
        { servico: "SRV-001", qtd: 2, data: "2025-12-21T08:30:00-03:00", profissional: "PRF-003" },
        { servico: "SRV-005", qtd: 1, data: "2025-12-24T20:00:00-03:00", profissional: "PRF-003", obs: "Ceia de Natal no terraço" },
        { servico: "SRV-002", qtd: 1, data: "2025-12-25T16:00:00-03:00", profissional: "PRF-004" },
        { servico: "SRV-006", itens: [{ item: "agua", qtd: 4 }, { item: "espumante", qtd: 1 }], data: "2025-12-26T22:00:00-03:00" }
      ]
    }),
    hospedagem("HOS-0002", "RES-0002", {
      atrasoCheckinMin: -120, atendido_por: "PRF-008",
      servicos: [
        { servico: "SRV-003", qtd: 6, data: "2025-12-29T09:00:00-03:00", profissional: "PRF-002" },
        { servico: "SRV-008", qtd: 1, data: "2026-01-02T12:00:00-03:00", profissional: "PRF-001" }
      ],
      ocorrencias: [{ data: D("2025-12-30T23:10:00-03:00"), tipo: "solicitacao", descricao: "Troca de travesseiros", resolvida: true }]
    }),
    hospedagem("HOS-0003", "RES-0003", {
      acompanhantes: [{ nome: "Emily Whitaker", parentesco: "cônjuge" }],
      servicos: [
        { servico: "SRV-004", qtd: 1, data: "2026-01-10T10:00:00-03:00", profissional: "PRF-005", obs: "Aeroporto → hotel" },
        { servico: "SRV-001", qtd: 2, data: "2026-01-11T08:00:00-03:00", profissional: "PRF-003", obs: "Opção sem glúten" },
        { servico: "SRV-007", qtd: 2, data: "2026-01-12T09:00:00-03:00", profissional: "PRF-005" },
        { servico: "SRV-002", qtd: 2, data: "2026-01-13T17:00:00-03:00", profissional: "PRF-004" },
        { servico: "SRV-004", qtd: 1, data: "2026-01-14T13:00:00-03:00", profissional: "PRF-005", obs: "Hotel → aeroporto" }
      ]
    }),
    hospedagem("HOS-0004", "RES-0004", { checkoutAntecipadoMin: 180 }), // sem consumo: array vazio
    hospedagem("HOS-0005", "RES-0005", {
      acompanhantes: [{ nome: "Bianca Ferreira", parentesco: "cônjuge" }],
      servicos: [
        { servico: "SRV-005", qtd: 1, data: "2026-02-14T20:30:00-03:00", profissional: "PRF-003" },
        { servico: "SRV-001", qtd: 2, data: "2026-02-15T09:00:00-03:00", profissional: "PRF-003" },
        { servico: "SRV-007", qtd: 2, data: "2026-02-16T09:00:00-03:00", profissional: "PRF-005" }
      ]
    }),
    hospedagem("HOS-0006", "RES-0007", {
      acompanhantes: [
        { nome: "Henrique Gomes", parentesco: "cônjuge" },
        { nome: "Theo Gomes", parentesco: "filho", idade: 5 },
        { nome: "Lara Gomes", parentesco: "filha", idade: 3 }
      ],
      servicos: [
        { servico: "SRV-001", qtd: 4, data: "2026-03-07T08:30:00-03:00", profissional: "PRF-003" },
        { servico: "SRV-003", qtd: 10, data: "2026-03-08T10:00:00-03:00", profissional: "PRF-002" }
      ],
      ocorrencias: [{ data: D("2026-03-07T21:00:00-03:00"), tipo: "manutencao", descricao: "Chuveiro com baixa pressão",
        profissional_id: "PRF-007", resolvida: true, resolvida_em: D("2026-03-08T10:30:00-03:00") }]
    }),
    hospedagem("HOS-0007", "RES-0008", {
      pets: [{ nome: "Paçoca", especie: "cachorro", porte: "pequeno" }],
      servicos: [{ servico: "SRV-006", itens: [{ item: "agua", qtd: 2 }, { item: "chocolate", qtd: 2 }], data: "2026-04-04T22:00:00-03:00" }]
    }),
    hospedagem("HOS-0008", "RES-0009", {
      acompanhantes: [{ nome: "Emily Whitaker", parentesco: "cônjuge" }],
      servicos: [
        { servico: "SRV-002", qtd: 1, data: "2026-04-18T16:00:00-03:00", profissional: "PRF-004" },
        { servico: "SRV-001", qtd: 1, data: "2026-04-19T08:00:00-03:00", profissional: "PRF-003", obs: "Opção sem glúten" },
        { servico: "SRV-004", qtd: 1, data: "2026-04-21T12:30:00-03:00", profissional: "PRF-005" }
      ]
    }),
    hospedagem("HOS-0009", "RES-0010", {
      acompanhantes: [{ nome: "Valentina Ruiz", parentesco: "amiga" }],
      servicos: [
        { servico: "SRV-005", qtd: 1, data: "2026-04-25T20:00:00-03:00", profissional: "PRF-003" },
        { servico: "SRV-006", itens: [{ item: "espumante", qtd: 1 }], data: "2026-04-25T23:30:00-03:00" }
      ]
    }),
    hospedagem("HOS-0010", "RES-0012", {
      acompanhantes: [{ nome: "Bianca Ferreira", parentesco: "cônjuge" }],
      servicos: [
        { servico: "SRV-005", qtd: 1, data: "2026-06-12T20:30:00-03:00", profissional: "PRF-003", obs: "Aniversário de casamento" },
        { servico: "SRV-002", qtd: 2, data: "2026-06-13T15:00:00-03:00", profissional: "PRF-004" }
      ]
    }),
    hospedagem("HOS-0011", "RES-0013", {
      acompanhantes: [{ nome: "Gustavo Nunes", parentesco: "irmão" }],
      desconto: { motivo: "Estadia longa (7 noites) — 10% nas diárias", valor: 336 },
      servicos: [
        { servico: "SRV-001", qtd: 2, data: "2026-07-04T09:00:00-03:00", profissional: "PRF-003" },
        { servico: "SRV-003", qtd: 8, data: "2026-07-06T10:00:00-03:00", profissional: "PRF-002" }
      ]
    }),
    hospedagem("HOS-0012", "RES-0014", {
      acompanhantes: [
        { nome: "Eduardo Albuquerque", parentesco: "cônjuge" },
        { nome: "Rita Albuquerque", parentesco: "mãe" },
        { nome: "Júlio Albuquerque", parentesco: "pai" }
      ],
      servicos: [
        { servico: "SRV-004", qtd: 1, data: "2026-07-17T11:30:00-03:00", profissional: "PRF-005" },
        { servico: "SRV-002", qtd: 2, data: "2026-07-18T15:00:00-03:00", profissional: "PRF-004" },
        { servico: "SRV-008", qtd: 1, data: "2026-07-20T12:00:00-03:00", profissional: "PRF-001" }
      ]
    }),
    hospedagem("HOS-0013", "RES-0015", {
      acompanhantes: [
        { nome: "Henrique Gomes", parentesco: "cônjuge" },
        { nome: "Theo Gomes", parentesco: "filho", idade: 6 },
        { nome: "Lara Gomes", parentesco: "filha", idade: 3 }
      ],
      servicos: [
        { servico: "SRV-001", qtd: 8, data: "2026-07-25T08:30:00-03:00", profissional: "PRF-003", obs: "2 dias × 4 pessoas" },
        { servico: "SRV-003", qtd: 12, data: "2026-07-28T10:00:00-03:00", profissional: "PRF-002" }
      ],
      ocorrencias: [{ data: D("2026-07-24T15:00:00-03:00"), tipo: "solicitacao", descricao: "Berço montado no quarto", profissional_id: "PRF-002", resolvida: true }]
    }),
    hospedagem("HOS-0014", "RES-0016", {
      servicos: [{ servico: "SRV-004", qtd: 1, data: "2026-09-04T10:00:00-03:00", profissional: "PRF-005", obs: "Veículo adaptado" }]
    }),
    hospedagem("HOS-0015", "RES-0017", {
      acompanhantes: [{ nome: "Pedro Antunes", parentesco: "namorado" }],
      servicos: [
        { servico: "SRV-002", qtd: 1, data: "2026-10-10T16:00:00-03:00", profissional: "PRF-004" },
        { servico: "SRV-006", itens: [{ item: "agua", qtd: 2 }, { item: "refrigerante", qtd: 2 }], data: "2026-10-11T21:00:00-03:00" }
      ]
    })
  ];
  const HOSporReserva = Object.fromEntries(hospedagens.map((h) => [h.reserva_id, h]));

  // ===================================================================
  // 7) PAGAMENTOS — um documento por transação. "detalhes" muda conforme o
  //    método (cartão, pix, dinheiro, faturado) — padrão polimórfico
  // ===================================================================
  const pagamentos = [];
  function pagar(reservaId, tipo, metodo, detalhes, opts) {
    opts = opts || {};
    const r = R[reservaId], hos = HOSporReserva[reservaId];
    let valor;
    if (tipo === "sinal") valor = round2(r.valor_estimado * 0.3);
    else if (tipo === "integral") valor = hos ? hos.valores.total : r.valor_estimado;
    else { // saldo = total da hospedagem − tudo que já foi pago para a reserva
      const pago = pagamentos.filter((p) => p.reserva_id === reservaId && p.status === "aprovado").reduce((a, p) => a + p.valor, 0);
      valor = round2(hos.valores.total - pago);
    }
    const status = opts.status || "aprovado";
    const data = opts.data ? D(opts.data) : (tipo === "sinal" ? new Date(r.criada_em.getTime() + 3600000) : hos.checkout_real);
    const p = {
      _id: "PAG-" + String(pagamentos.length + 1).padStart(4, "0"),
      reserva_id: reservaId,
      hospedagem_id: hos && tipo !== "sinal" ? hos._id : null,
      hospede_id: r.hospede._id,
      tipo: tipo, valor: valor, moeda: "BRL", metodo: metodo, detalhes: detalhes,
      status: status,
      data_pagamento: status === "pendente" ? null : data
    };
    if (opts.vencimento) p.vencimento = D(opts.vencimento);
    if (opts.estorno) p.estorno = opts.estorno;
    if (opts.obs) p.observacoes = opts.obs;
    pagamentos.push(p);
  }
  const visaMarina = { bandeira: "Visa", final_cartao: "4421", parcelas: 1, autorizacao: "A1B2C3" };
  const amexJohn = { bandeira: "Amex", final_cartao: "1009", parcelas: 1, moeda_cartao: "USD", cotacao: 5.42 };

  pagar("RES-0001", "sinal", "cartao_credito", visaMarina);
  pagar("RES-0001", "saldo", "cartao_credito", Object.assign({}, visaMarina, { parcelas: 3, autorizacao: "D4E5F6" }));
  pagar("RES-0002", "integral", "faturado", { empresa: "Orion Consultoria", cnpj: "12.345.678/0001-90", nota_fiscal: "NF-2026-00012" },
    { data: "2026-01-30T10:00:00-03:00", vencimento: "2026-01-30", obs: "Faturado para a empresa — pago no vencimento" });
  pagar("RES-0003", "sinal", "cartao_credito", amexJohn);
  pagar("RES-0003", "saldo", "cartao_credito", amexJohn);
  pagar("RES-0004", "integral", "pix", { txid: "NEB20260125A1", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0005", "sinal", "pix", { txid: "NEB20251215B7", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0005", "saldo", "cartao_debito", { bandeira: "Elo", final_cartao: "7730" });
  pagar("RES-0006", "sinal", "pix", { txid: "NEB20260128C2", chave_recebedor: "financeiro@hotelnebula.com" },
    { status: "estornado", estorno: { data: D("2026-02-10T09:00:00-03:00"), motivo: "Cancelamento dentro do prazo", valor: 312 } });
  pagar("RES-0007", "sinal", "pix", { txid: "NEB20260201D9", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0007", "saldo", "dinheiro", { recebido_por: "PRF-001", valor_recebido: 1500, troco: 0 });
  pagar("RES-0008", "integral", "cartao_credito", { bandeira: "Mastercard", final_cartao: "5512", parcelas: 2, autorizacao: "M55X12" });
  pagar("RES-0009", "sinal", "cartao_credito", amexJohn);
  pagar("RES-0009", "saldo", "cartao_credito", amexJohn);
  pagar("RES-0010", "integral", "pix", { txid: "NEB20260426E3", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0011", "sinal", "cartao_credito", { bandeira: "Visa", final_cartao: "0081", parcelas: 1 },
    { obs: "No-show: sinal retido conforme política de cancelamento" });
  pagar("RES-0012", "sinal", "pix", { txid: "NEB20260520F4", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0012", "saldo", "cartao_credito", { bandeira: "Mastercard", final_cartao: "9033", parcelas: 1 });
  pagar("RES-0013", "sinal", "pix", { txid: "NEB20260511G8", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0013", "saldo", "pix", { txid: "NEB20260710H1", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0014", "sinal", "cartao_credito", visaMarina);
  pagar("RES-0014", "saldo", "cartao_credito", Object.assign({}, visaMarina, { parcelas: 6, autorizacao: "Z9Y8X7" }));
  pagar("RES-0015", "sinal", "pix", { txid: "NEB20260415J2", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0015", "saldo", "cartao_credito", { bandeira: "Visa", final_cartao: "6620", parcelas: 4 });
  pagar("RES-0016", "integral", "cartao_debito", { bandeira: "Visa", final_cartao: "3345" });
  pagar("RES-0017", "sinal", "pix", { txid: "NEB20260920K5", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0017", "saldo", "cartao_credito", { bandeira: "Mastercard", final_cartao: "4410", parcelas: 1 });
  pagar("RES-0018", "sinal", "pix", { txid: "NEB20261120L6", chave_recebedor: "financeiro@hotelnebula.com" });
  pagar("RES-0019", "sinal", "pix", { chave_recebedor: "financeiro@hotelnebula.com" },
    { status: "pendente", vencimento: "2026-11-28", obs: "Aguardando pagamento do sinal" });

  // ===================================================================
  // 8) FEEDBACKS — coleção própria (crescem sem limite e são consultados
  //    por quarto, por hóspede, por período e por texto)
  // ===================================================================
  const feedbacks = [];
  function feedback(hospedagemId, notas, comentario, extra) {
    extra = extra || {};
    const hos = hospedagens.find((h) => h._id === hospedagemId);
    const valores = Object.values(notas);
    const f = {
      _id: "FBK-" + String(feedbacks.length + 1).padStart(4, "0"),
      hospedagem_id: hos._id,
      reserva_id: hos.reserva_id,
      hospede: hos.hospede,
      quarto: { _id: hos.quarto._id, numero: hos.quarto.numero },
      notas: notas,
      nota_geral: round2(valores.reduce((a, b) => a + b, 0) / valores.length),
      comentario: comentario,
      tags: extra.tags || [],
      idioma: extra.idioma || "pt",
      canal: extra.canal || "pesquisa_email",
      data: new Date(hos.checkout_real.getTime() + 2 * 86400000)
    };
    if (extra.profissionais_elogiados) f.profissionais_elogiados = extra.profissionais_elogiados;
    if (extra.fotos) f.fotos = extra.fotos;
    if (extra.resposta) f.resposta_hotel = Object.assign({ data: new Date(f.data.getTime() + 86400000) }, extra.resposta);
    feedbacks.push(f);
  }

  feedback("HOS-0001", { limpeza: 5, conforto: 5, atendimento: 5, localizacao: 5, custo_beneficio: 4 },
    "Natal inesquecível! A ceia no terraço foi impecável e a vista do mar é de tirar o fôlego.",
    { tags: ["vista", "gastronomia", "atendimento"], profissionais_elogiados: ["PRF-003"],
      resposta: { texto: "Marina, ficamos muito felizes! Esperamos você no próximo Natal.", respondido_por: "PRF-006" } });
  feedback("HOS-0002", { limpeza: 4, conforto: 4, atendimento: 5, localizacao: 5, custo_beneficio: 3 },
    "Ótimo para viagem a trabalho. O late checkout salvou meu dia, mas o preço na virada do ano é salgado.",
    { tags: ["trabalho", "preco"] });
  feedback("HOS-0003", { limpeza: 5, conforto: 5, atendimento: 5, localizacao: 5, custo_beneficio: 5 },
    "Amazing suite, the private pool and the boat tour were the highlights. Kaori's massage was superb.",
    { idioma: "en", canal: "app", tags: ["spa", "passeio", "suite"], profissionais_elogiados: ["PRF-004", "PRF-005"] });
  feedback("HOS-0004", { limpeza: 4, conforto: 3, atendimento: 4, localizacao: 3, custo_beneficio: 3 },
    "Quarto limpo, mas houve barulho no corredor durante a noite e o colchão era um pouco duro.",
    { tags: ["barulho", "colchao"],
      resposta: { texto: "Camila, agradecemos o retorno. Reforçamos o aviso de silêncio após as 22h.", respondido_por: "PRF-006" } });
  feedback("HOS-0005", { limpeza: 5, conforto: 5, atendimento: 5, localizacao: 5, custo_beneficio: 4 },
    "Carnaval com muito conforto. A banheira com vista para o mar é maravilhosa.",
    { canal: "app", tags: ["banheira", "vista", "romantico"] });
  feedback("HOS-0006", { limpeza: 3, conforto: 2, atendimento: 3, localizacao: 4, custo_beneficio: 2 },
    "O chuveiro ficou fraco a noite inteira e só foi resolvido no dia seguinte. Com crianças pequenas isso pesou bastante.",
    { tags: ["manutencao", "chuveiro", "familia"],
      resposta: { texto: "Patrícia, pedimos desculpas. Revisamos o sistema hidráulico do andar e oferecemos 10% na próxima estadia.",
        respondido_por: "PRF-006", compensacao: { tipo: "cupom", valor_pct: 10, codigo: "NEBULA10-PG" } } });
  feedback("HOS-0007", { limpeza: 5, conforto: 4, atendimento: 5, localizacao: 4, custo_beneficio: 5 },
    "Finalmente um hotel que trata bem o meu cachorro! O Paçoca ganhou até caminha.",
    { tags: ["pet_friendly"], fotos: [{ url: "https://cdn.hotelnebula.com/fb/fbk7-1.jpg", legenda: "Paçoca na caminha do hotel" }] });
  feedback("HOS-0008", { limpeza: 5, conforto: 5, atendimento: 4, localizacao: 3, custo_beneficio: 4 },
    "Lovely fireplace room, very quiet. Breakfast gluten-free options could be more varied.",
    { idioma: "en", tags: ["lareira", "gastronomia"] });
  feedback("HOS-0009", { limpeza: 5, conforto: 5, atendimento: 5, localizacao: 5, custo_beneficio: 5 },
    "¡Increíble! La suite es enorme y la cena fue perfecta. Volveremos.",
    { idioma: "es", canal: "app", tags: ["suite", "gastronomia"],
      fotos: [{ url: "https://cdn.hotelnebula.com/fb/fbk9-1.jpg", legenda: "Vista da varanda" }, { url: "https://cdn.hotelnebula.com/fb/fbk9-2.jpg", legenda: "Jantar" }] });
  feedback("HOS-0010", { limpeza: 5, conforto: 5, atendimento: 5, localizacao: 5, custo_beneficio: 4 },
    "Comemoramos nosso aniversário de casamento e tudo estava perfeito, das pétalas ao jantar.",
    { canal: "app", tags: ["romantico", "gastronomia", "spa"], profissionais_elogiados: ["PRF-003", "PRF-004"] });
  feedback("HOS-0011", { limpeza: 4, conforto: 4, atendimento: 4, localizacao: 5, custo_beneficio: 5 },
    "Férias tranquilas, o desconto por estadia longa fez diferença.",
    { tags: ["custo_beneficio"] });
  feedback("HOS-0013", { limpeza: 4, conforto: 4, atendimento: 5, localizacao: 4, custo_beneficio: 4 },
    "Voltamos e desta vez o chuveiro estava ótimo. As crianças adoraram o cardápio infantil.",
    { tags: ["familia", "gastronomia"] });
  feedback("HOS-0014", { limpeza: 5, conforto: 5, atendimento: 5, localizacao: 4, custo_beneficio: 5 },
    "Quarto realmente acessível, com barras e chuveiro sem degrau. Equipe muito atenciosa.",
    { tags: ["acessibilidade", "atendimento"] });
  feedback("HOS-0015", { limpeza: 3, conforto: 4, atendimento: 3, localizacao: 4, custo_beneficio: 3 },
    "A lareira é charmosa, mas encontramos poeira atrás dos móveis e a recepção demorou no check-in.",
    { canal: "app", tags: ["limpeza", "recepcao"] });

  // ===================================================================
  // INSERÇÃO
  // ===================================================================
  const colecoes = { hospedes, profissionais, quartos, servicos, reservas, hospedagens, pagamentos, feedbacks };
  for (const nome in colecoes) {
    const res = db.getCollection(nome).insertMany(colecoes[nome]);
    print(nome.padEnd(14) + " → " + Object.keys(res.insertedIds).length + " documentos inseridos");
  }

  // Padrão "computed": resumo de avaliações guardado no quarto para leitura
  // rápida (ex.: vitrine de quartos na API). Recalculado a partir de feedbacks.
  db.feedbacks.aggregate([
    { $group: { _id: "$quarto._id", media: { $avg: "$nota_geral" }, total: { $sum: 1 } } }
  ]).forEach((r) => {
    db.quartos.updateOne({ _id: r._id }, { $set: { avaliacoes_resumo: { media: Math.round(r.media * 10) / 10, total: r.total } } });
  });
  print("\nResumo de avaliações dos quartos atualizado.");
})();
