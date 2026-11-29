package main

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

func gravarEvento(ctx context.Context, db *pgxpool.Pool, topico string, e evento) error {
	m := e.Metadata
	_, err := db.Exec(ctx, `
		INSERT INTO auditoria.evento (
			id, tipo_evento, tipo_agregado, id_agregado, versao_payload, criado_em, topico, payload
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		ON CONFLICT (id) DO NOTHING
	`, m.ID, m.TipoEvento, m.TipoAgregado, m.AgregadoID, m.VersaoPayload, m.CriadoEm, topico, e.Payload)
	if err != nil {
		return fmt.Errorf("gravar evento %s: %w", m.ID, err)
	}
	return nil
}
