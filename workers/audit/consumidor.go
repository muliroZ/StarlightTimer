package main

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/twmb/franz-go/pkg/kgo"
)

func consumir(ctx context.Context, kafka *kgo.Client, db *pgxpool.Pool) error {
	for ctx.Err() == nil {
		busca := kafka.PollRecords(ctx, 1)
		if err := busca.Err(); err != nil {
			if ctx.Err() != nil {
				return nil
			}
			return fmt.Errorf("buscar evento no Kafka: %w", err)
		}

		for _, registro := range busca.Records() {
			if err := processarRegistro(ctx, kafka, db, registro); err != nil {
				if ctx.Err() != nil {
					return nil
				}
				return fmt.Errorf("%s partição %d offset %d: %w",
					registro.Topic, registro.Partition, registro.Offset, err)
			}
		}
		kafka.AllowRebalance()
	}
	return nil
}

func processarRegistro(ctx context.Context, kafka *kgo.Client, db *pgxpool.Pool, registro *kgo.Record) error {
	ctx, cancelar := context.WithTimeout(ctx, 15*time.Second)
	defer cancelar()

	e, auditado, err := lerEvento(registro.Topic, registro.Value)
	if err != nil {
		return err
	}
	if auditado {
		if err := gravarEvento(ctx, db, registro.Topic, e); err != nil {
			return err
		}
	}
	if err := kafka.CommitRecords(ctx, registro); err != nil {
		return fmt.Errorf("confirmar offset: %w", err)
	}
	return nil
}
