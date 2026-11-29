CREATE SCHEMA auditoria;

CREATE TABLE auditoria.evento (
    id UUID PRIMARY KEY,
    tipo_evento VARCHAR(40) NOT NULL,
    tipo_agregado VARCHAR(25) NOT NULL,
    id_agregado UUID NOT NULL,
    versao_payload INTEGER NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    topico VARCHAR(30) NOT NULL,
    payload JSONB NOT NULL,
    registrado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
