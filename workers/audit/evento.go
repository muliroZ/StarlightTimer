package main

import (
	"encoding/json"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
)

type metadados struct {
	ID            pgtype.UUID `json:"id"`
	TipoEvento    string      `json:"tipo_evento"`
	TipoAgregado  string      `json:"tipo_agregado"`
	AgregadoID    pgtype.UUID `json:"agregado_id"`
	CriadoEm      time.Time   `json:"criado_em"`
	VersaoPayload int         `json:"versao_payload"`
}

type evento struct {
	Metadata metadados       `json:"metadata"`
	Payload  json.RawMessage `json:"payload"`
}

type origemEvento struct {
	topico   string
	agregado string
}

var eventosAuditados = map[string]origemEvento{
	"sessao-concluida":         {"starlight.sessoes", "sessao"},
	"sessao-iniciada":          {"starlight.sessoes", "sessao"},
	"sessao-abandonada":        {"starlight.sessoes", "sessao"},
	"pedido-amizade-enviado":   {"starlight.pedidos-amizade", "pedido-amizade"},
	"pedido-amizade-aceito":    {"starlight.pedidos-amizade", "pedido-amizade"},
	"insignia-desbloqueada":    {"starlight.perfis", "perfil"},
	"constelacao-desbloqueada": {"starlight.perfis", "perfil"},
}

func lerEvento(topico string, mensagem []byte) (evento, bool, error) {
	var e evento
	if err := json.Unmarshal(mensagem, &e); err != nil {
		return evento{}, false, fmt.Errorf("decodificar envelope: %w", err)
	}

	m := e.Metadata
	if m.TipoEvento == "" {
		return evento{}, false, fmt.Errorf("envelope sem tipo_evento")
	}
	origem, auditado := eventosAuditados[m.TipoEvento]
	if !auditado {
		return evento{}, false, nil
	}
	if origem.topico != topico || origem.agregado != m.TipoAgregado {
		return evento{}, false, fmt.Errorf("origem incompatível com o tipo %q", m.TipoEvento)
	}
	if m.VersaoPayload != 1 {
		return evento{}, false, fmt.Errorf("versão %d do evento %q fora do contrato", m.VersaoPayload, m.TipoEvento)
	}
	if !m.ID.Valid || !m.AgregadoID.Valid || m.CriadoEm.IsZero() || len(e.Payload) == 0 || e.Payload[0] != '{' {
		return evento{}, false, fmt.Errorf("metadados ou payload incompletos no evento %q", m.TipoEvento)
	}
	return e, true, nil
}
