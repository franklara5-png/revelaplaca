CREATE TABLE "fipe_historico" (
	"codigo" text NOT NULL,
	"ano" integer NOT NULL,
	"combustivel" text DEFAULT '' NOT NULL,
	"mes" text NOT NULL,
	"valor" numeric NOT NULL,
	"registrado_em" timestamp with time zone DEFAULT now(),
	CONSTRAINT "fipe_historico_pkey" PRIMARY KEY("codigo","ano","combustivel","mes")
);
