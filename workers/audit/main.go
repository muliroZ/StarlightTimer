package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/twmb/franz-go/pkg/kgo"
)

const grupoAuditoria = "starlight-auditoria"

func main() {
	ctx, parar := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	err := executar(ctx)
	parar()
	if err != nil {
		slog.Error("worker de auditoria interrompido", "erro", err)
		os.Exit(1)
	}
}

func executar(ctx context.Context) error {
	brokers := strings.FieldsFunc(os.Getenv("KAFKA_BOOTSTRAP_SERVERS"), func(r rune) bool {
		return r == ','
	})
	if len(brokers) == 0 {
		return fmt.Errorf("configure KAFKA_BOOTSTRAP_SERVERS")
	}
	for i := range brokers {
		brokers[i] = strings.TrimSpace(brokers[i])
	}

	inicio, cancelar := context.WithTimeout(ctx, 15*time.Second)
	db, err := pgxpool.New(inicio, "")
	if err != nil {
		cancelar()
		return fmt.Errorf("configurar PostgreSQL: %w", err)
	}
	defer db.Close()
	err = db.Ping(inicio)
	cancelar()
	if err != nil {
		return fmt.Errorf("conectar ao PostgreSQL: %w", err)
	}

	kafka, err := kgo.NewClient(
		kgo.SeedBrokers(brokers...),
		kgo.ConsumerGroup(grupoAuditoria),
		kgo.ConsumeTopics(
			"starlight.sessoes",
			"starlight.pedidos-amizade",
			"starlight.perfis",
		),
		kgo.ConsumeResetOffset(kgo.NewOffset().AtStart()),
		kgo.AllowAutoTopicCreation(),
		kgo.DisableAutoCommit(),
		kgo.BlockRebalanceOnPoll(),
	)
	if err != nil {
		return fmt.Errorf("configurar Kafka: %w", err)
	}
	defer kafka.CloseAllowingRebalance()

	slog.Info("worker de auditoria iniciado", "grupo", grupoAuditoria)
	return consumir(ctx, kafka, db)
}
