package api

import (
	"context"
	"encoding/json"
	"time"

	"nexa-home/internal/backup"
	"nexa-home/internal/db"
	"nexa-home/internal/notification"
)

type scheduledBackup struct {
	Frequency  string `json:"frequency"`
	Keep       int    `json:"keep"`
	LastResult string `json:"lastResult"`
}

func verifySnapshot(body []byte) error {
	var value Backup
	if err := json.Unmarshal(body, &value); err != nil {
		return err
	}
	if _, err := validateBackgroundImport(&value); err != nil {
		return err
	}
	_, err := validateImport(&value)
	return err
}

func (s *Server) startBackups(parent context.Context) {
	if s.config.BackupSchedule == "" {
		return
	}
	schedule := backup.Schedule{Dir: s.config.BackupDir, Frequency: s.config.BackupSchedule, Keep: s.config.BackupKeep, Verify: verifySnapshot}
	ctx, cancel := context.WithCancel(parent)
	s.stopBackups = cancel
	s.backupState.Store(&scheduledBackup{schedule.Frequency, schedule.Keep, "waiting"})
	s.backupWorkers.Add(1)
	go func() {
		defer s.backupWorkers.Done()
		timer := time.NewTicker(10 * time.Minute)
		defer timer.Stop()
		failed := false
		for {
			initialized, err := s.auth.Initialized(ctx)
			if err == nil && initialized {
				err = schedule.Run(ctx, time.Now(), func(ctx context.Context) ([]byte, error) {
					return s.exportJSON(ctx, true)
				})
			}
			if ctx.Err() != nil {
				return
			}
			if err != nil {
				s.backupState.Store(&scheduledBackup{schedule.Frequency, schedule.Keep, "failed"})
				if !failed {
					s.logger.Warn("scheduled backup failed")
					s.notifications.Enqueue(notification.Event{Event: "backup_failed", OccurredAt: db.Timestamp(time.Now())})
				}
				failed = true
			} else if initialized {
				failed = false
				s.backupState.Store(&scheduledBackup{schedule.Frequency, schedule.Keep, "ready"})
			}
			select {
			case <-ctx.Done():
				return
			case <-timer.C:
			}
		}
	}()
}
