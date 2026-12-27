import {
  pgTable,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  uuid,
  jsonb,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";

export const veiculos = pgTable("veiculos", {
  placa: text("placa").primaryKey(),
  marca: text("marca"),
  modelo: text("modelo"),
  versao: text("versao"),
  anoFabricacao: integer("ano_fabricacao"),
  anoModelo: integer("ano_modelo"),
  cor: text("cor"),
  municipio: text("municipio"),
  uf: text("uf"),
  combustivel: text("combustivel"),
  segmento: text("segmento"),
  chassiParcial: text("chassi_parcial"),
  fipeCodigo: text("fipe_codigo"),
  fipeValor: numeric("fipe_valor"),
  fipeReferencia: text("fipe_referencia"),
  dadosBrutos: jsonb("dados_brutos"),
  consultadoEm: timestamp("consultado_em", { withTimezone: true }).defaultNow(),
  expiraEm: timestamp("expira_em", { withTimezone: true }),
});

export const consultas = pgTable(
  "consultas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    placa: text("placa").notNull(),
    ipHash: text("ip_hash").notNull(),
    origem: text("origem"),
    cacheHit: boolean("cache_hit").default(false),
    // Nulo quando a consulta e feita deslogado, que continua sendo o caminho
    // padrao. Preenchido so para ligar a consulta ao painel de quem ja entrou:
    // sem isso a consulta gratuita nasce anonima (so ip_hash) e nao ha como
    // atribuir depois.
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    criadaEm: timestamp("criada_em", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index("idx_consultas_ip").on(table.ipHash, table.criadaEm),
    index("idx_consultas_user").on(table.userId, table.criadaEm),
  ],
);

export const pedidos = pgTable(
  "pedidos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    placa: text("placa").notNull(),
    email: text("email").notNull(),
    // Quem comprou logado fica ligado pelo id. O e-mail sozinho nao serve de
    // dono: o checkout so pre-preenche o campo e o cliente pode trocar — com
    // outro endereco, o laudo pago nao aparecia no painel dele.
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    produto: text("produto").notNull().default("relatorio_completo"),
    valorCentavos: integer("valor_centavos").notNull(),
    asaasCustomerId: text("asaas_customer_id"),
    asaasPaymentId: text("asaas_payment_id").unique(),
    status: text("status").notNull().default("pendente"),
    emailRecuperacaoEnviado: boolean("email_recuperacao_enviado")
      .notNull()
      .default(false),
    criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow(),
    pagoEm: timestamp("pago_em", { withTimezone: true }),
    // Trava da geracao do relatorio. A geracao chama o fornecedor PAGO e pode
    // levar minutos (o leilao processa imagem). Sem trava, o webhook do Asaas
    // reenviado e a pagina de checkout — que pergunta o status a cada poucos
    // segundos — disparavam geracoes em paralelo, cada uma pagando de novo.
    // Quem consegue gravar este campo gera; os outros esperam o resultado.
    relatorioGerandoEm: timestamp("relatorio_gerando_em", { withTimezone: true }),
    // O e-mail de "pagamento recebido, relatorio em processamento" vai UMA vez
    // por pedido. Sem isto, cada nova tentativa de geracao que falhasse
    // mandava outro — o cliente receberia o mesmo aviso em serie.
    emailFalhaRelatorioEnviado: boolean("email_falha_relatorio_enviado")
      .notNull()
      .default(false),
  },
  (table) => [
    // O painel busca por dono (user_id) OU por e-mail, para nao perder o
    // historico de quem comprou deslogado. Os dois caminhos indexados.
    index("idx_pedidos_user").on(table.userId, table.criadoEm),
    index("idx_pedidos_email").on(table.email, table.criadoEm),
  ],
);

export const adminLoginTentativas = pgTable(
  "admin_login_tentativas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ipHash: text("ip_hash").notNull(),
    criadaEm: timestamp("criada_em", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("idx_admin_login_ip").on(table.ipHash, table.criadaEm)],
);

export const adminLogs = pgTable(
  "admin_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    acao: text("acao").notNull(),
    alvo: text("alvo").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("idx_admin_logs_criado").on(table.criadoEm)],
);

export const relatorios = pgTable("relatorios", {
  id: uuid("id").primaryKey().defaultRandom(),
  // unique: um pedido gera no maximo UM relatorio. E a garantia de ultima
  // instancia contra webhook reenviado pela Asaas — se a trava de aplicacao
  // em processarPagamentoConfirmado falhar, o banco recusa o segundo insert
  // antes de o cliente receber dois e-mails.
  pedidoId: uuid("pedido_id")
    .references(() => pedidos.id)
    .unique(),
  placa: text("placa").notNull(),
  dados: jsonb("dados").notNull(),
  tokenAcesso: text("token_acesso").notNull().unique(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow(),
  expiraEm: timestamp("expira_em", { withTimezone: true }),
});

export const eventos = pgTable(
  "eventos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    placa: text("placa"),
    meta: jsonb("meta"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("idx_eventos_nome_criado").on(table.nome, table.criadoEm)],
);

export const eventosApiRate = pgTable(
  "eventos_api_rate",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ipHash: text("ip_hash").notNull(),
    criadaEm: timestamp("criada_em", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("idx_eventos_api_rate_ip").on(table.ipHash, table.criadaEm)],
);

export const creditos = pgTable("creditos", {
  email: text("email").primaryKey(),
  saldo: integer("saldo").notNull().default(0),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).defaultNow(),
});

export const fipeModelos = pgTable(
  "fipe_modelos",
  {
    // O código FIPE se repete entre anos/combustíveis do mesmo modelo
    // (ex.: "001267-0" cobre Palio 2009 a 2014). Por isso a PK é composta —
    // com PK só em `codigo`, cada ano importado sobrescrevia o anterior.
    codigo: text("codigo").notNull(),
    marca: text("marca").notNull(),
    modelo: text("modelo").notNull(),
    ano: integer("ano").notNull(),
    combustivel: text("combustivel").notNull().default(""),
    valor: numeric("valor"),
    referencia: text("referencia"),
    slugMarca: text("slug_marca").notNull(),
    slugModelo: text("slug_modelo").notNull(),
  },
  (table) => [
    primaryKey({
      name: "fipe_modelos_pkey",
      columns: [table.codigo, table.ano, table.combustivel],
    }),
    index("idx_fipe_marca").on(table.slugMarca),
    index("idx_fipe_modelo").on(table.slugMarca, table.slugModelo),
  ],
);

// Historico de preco da FIPE, um valor por mes de referencia (27/12/2026).
// `fipe_modelos` guarda so o valor atual: cada reimportacao sobrescreve o mes
// anterior. Aqui o mes entra na chave, entao o preco antigo fica. `mes` e
// "AAAA-MM" (ver lib/fipe-referencia.ts) para ordenar e comparar.
export const fipeHistorico = pgTable(
  "fipe_historico",
  {
    codigo: text("codigo").notNull(),
    ano: integer("ano").notNull(),
    combustivel: text("combustivel").notNull().default(""),
    mes: text("mes").notNull(),
    valor: numeric("valor").notNull(),
    registradoEm: timestamp("registrado_em", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    primaryKey({
      name: "fipe_historico_pkey",
      columns: [table.codigo, table.ano, table.combustivel, table.mes],
    }),
  ],
);

// Checkpoint do import FIPE (scripts/importa-fipe.ts e o cron de resumo).
// A API parallelum tem cota diária, entao o import roda aos pedacos ao longo
// de varios dias — sem isto, cada execucao nao saberia quais marcas ja fez.
// Substitui o antigo .fipe-checkpoint.json local: o cron do Vercel roda em
// filesystem efemero, entao o checkpoint precisa sobreviver no banco.
export const fipeImportProgresso = pgTable("fipe_import_progresso", {
  codigoMarca: text("codigo_marca").primaryKey(),
  nomeMarca: text("nome_marca").notNull(),
  concluidaEm: timestamp("concluida_em", { withTimezone: true }).defaultNow(),
});

// Checkpoint por MODELO (códigos da API Parallelum v1, não o código FIPE).
// Sem ele, a marca inteira recomeçava do zero a cada execução: a Audi (150
// modelos) pede mais que a cota diária da API, nunca terminava, e ficou de
// 14/09 a 22/09/2026 travando todas as marcas depois dela.
export const fipeImportModelos = pgTable(
  "fipe_import_modelos",
  {
    codigoMarca: text("codigo_marca").notNull(),
    codigoModelo: text("codigo_modelo").notNull(),
    concluidoEm: timestamp("concluido_em", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    primaryKey({
      name: "fipe_import_modelos_pkey",
      columns: [table.codigoMarca, table.codigoModelo],
    }),
  ],
);

// ─── Hermes (tracking geral de visitas p/ dashboard interno) ──────────────────
// Cada visita é 1 INSERT, sem upsert; a agregação "1 visitante = 1 linha"
// acontece só na leitura (GROUP BY ip_hash).
//
// O IP é gravado HASHEADO, igual ao resto do projeto (consultas,
// adminLoginTentativas, eventosApiRate). Antes ficava em texto puro aqui, o
// que identificava indivíduo quando somado a cidade, user-agent e histórico de
// páginas — e contradizia a política de privacidade do site. Contagem de
// visitantes distintos funciona igual com hash; só o endereço literal se perde.

export const siteVisits = pgTable(
  "site_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Hash, nunca o endereco. O nome da coluna diz isso de proposito: chamar
    // de `ip` um campo que guarda hash e o tipo de armadilha que engana quem
    // ler daqui a seis meses.
    ipHash: text("ip_hash"),
    path: text("path"),
    referrer: text("referrer"),
    userAgent: text("user_agent"),
    country: text("country"),
    region: text("region"),
    city: text("city"),
    visitedAt: timestamp("visited_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index("idx_site_visits_visited_at").on(table.visitedAt),
    index("idx_site_visits_ip_hash").on(table.ipHash),
  ],
);

// ─── Better Auth ──────────────────────────────────────────────────────────────

export const users = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verifications = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
