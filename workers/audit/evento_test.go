package main

import (
	"testing"
	"time"
)

func TestLerEventoAuditado(t *testing.T) {
	casos := []struct {
		tipo     string
		topico   string
		agregado string
		payload  string
	}{
		{"sessao-concluida", "starlight.sessoes", "sessao", `{"usuario_id":"88888888-8888-8888-8888-888888888888","tipo_sessao":"FOCUS","tempo_de_foco_segundos":1500}`},
		{"sessao-iniciada", "starlight.sessoes", "sessao", `{"usuario_id":"88888888-8888-8888-8888-888888888888","tipo_sessao":"FOCUS","duracao_planejada_segundos":1500}`},
		{"sessao-abandonada", "starlight.sessoes", "sessao", `{"usuario_id":"88888888-8888-8888-8888-888888888888","tipo_sessao":"FOCUS","motivo":"TETO_PAUSA_EXCEDIDO"}`},
		{"pedido-amizade-enviado", "starlight.pedidos-amizade", "pedido-amizade", `{"remetente_id":"88888888-8888-8888-8888-888888888888","destinatario_id":"99999999-9999-9999-9999-999999999999"}`},
		{"pedido-amizade-aceito", "starlight.pedidos-amizade", "pedido-amizade", `{"remetente_id":"88888888-8888-8888-8888-888888888888","destinatario_id":"99999999-9999-9999-9999-999999999999","amizade_id":"cccccccc-cccc-cccc-cccc-cccccccccccc"}`},
		{"insignia-desbloqueada", "starlight.perfis", "perfil", `{"insignia_id":"cccccccc-cccc-cccc-cccc-cccccccccccc"}`},
		{"constelacao-desbloqueada", "starlight.perfis", "perfil", `{"constelacao_id":"cccccccc-cccc-cccc-cccc-cccccccccccc"}`},
	}

	for _, caso := range casos {
		t.Run(caso.tipo, func(t *testing.T) {
			e, auditado, err := lerEvento(caso.topico, mensagemEvento(caso.tipo, caso.agregado, caso.payload))
			if err != nil || !auditado {
				t.Fatalf("auditado = %t, erro = %v", auditado, err)
			}
			m := e.Metadata
			if m.TipoEvento != caso.tipo || m.TipoAgregado != caso.agregado || m.VersaoPayload != 1 ||
				m.ID.String() != "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" ||
				m.AgregadoID.String() != "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb" ||
				!m.CriadoEm.Equal(time.Date(2026, 11, 18, 18, 25, 0, 0, time.UTC)) ||
				string(e.Payload) != caso.payload {
				t.Fatalf("envelope inesperado: %+v, payload = %s", m, e.Payload)
			}
		})
	}
}

func TestLerEventoIgnoraTipoForaDoEscopo(t *testing.T) {
	_, auditado, err := lerEvento("starlight.sessoes", mensagemEvento("tipo-futuro", "sessao", "{}"))
	if err != nil || auditado {
		t.Fatalf("auditado = %t, erro = %v", auditado, err)
	}
}

func TestLerEventoRejeitaMensagemInvalida(t *testing.T) {
	casos := []struct {
		nome     string
		topico   string
		mensagem []byte
	}{
		{"json inválido", "starlight.sessoes", []byte("{")},
		{"sem tipo", "starlight.sessoes", []byte("{}")},
		{"tópico incompatível", "starlight.perfis", mensagemEvento("sessao-concluida", "sessao", "{}")},
		{"agregado incompatível", "starlight.sessoes", mensagemEvento("sessao-concluida", "perfil", "{}")},
		{"payload ausente", "starlight.sessoes", mensagemEvento("sessao-concluida", "sessao", "null")},
		{"versão fora do contrato", "starlight.sessoes", []byte(`{"metadata":{"tipo_evento":"sessao-concluida","tipo_agregado":"sessao","versao_payload":2}}`)},
		{"metadata incompleto", "starlight.sessoes", []byte(`{"metadata":{"tipo_evento":"sessao-concluida","tipo_agregado":"sessao","versao_payload":1},"payload":{}}`)},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			_, auditado, err := lerEvento(caso.topico, caso.mensagem)
			if err == nil || auditado {
				t.Fatalf("auditado = %t, erro = %v", auditado, err)
			}
		})
	}
}

func mensagemEvento(tipo, agregado, payload string) []byte {
	return []byte(`{"metadata":{"id":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","tipo_evento":"` + tipo +
		`","tipo_agregado":"` + agregado + `","agregado_id":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",` +
		`"criado_em":"2026-11-18T18:25:00Z","versao_payload":1},"payload":` +
		payload + "}")
}
