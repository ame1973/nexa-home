package backup

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestSchedulePeriodsAndRetention(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 15, 0, 0, time.UTC)
	s := Schedule{Dir: filepath.Join(t.TempDir(), "snapshots"), Frequency: "weekly", Keep: 2, Verify: func(body []byte) error {
		if string(body) != `{"version":4}` {
			return errors.New("invalid snapshot")
		}
		return nil
	}}
	if s.filename(now) != "nexa-auto-weekly-20251229.json" {
		t.Fatal("week did not start on Monday")
	}
	s.Frequency = "monthly"
	if s.filename(now.AddDate(0, 0, 5)) != "nexa-auto-monthly-20260101.json" {
		t.Fatal("month boundary")
	}
	s.Frequency = "daily"
	n := 0
	export := func(context.Context) ([]byte, error) { n++; return []byte(`{"version":4}`), nil }
	run := func(date time.Time) {
		t.Helper()
		if err := s.Run(t.Context(), date, export); err != nil {
			t.Fatal(err)
		}
	}
	run(now)
	run(now.Add(time.Hour))
	if n != 1 {
		t.Fatal("duplicate backup")
	}
	manual := filepath.Join(s.Dir, "manual.json")
	if err := os.WriteFile(manual, []byte("user file"), 0600); err != nil {
		t.Fatal(err)
	}
	run(now.AddDate(0, 0, 1))
	next := now.AddDate(0, 0, 2)
	if s.Run(t.Context(), next, func(context.Context) ([]byte, error) { return nil, errors.New("export failed") }) == nil {
		t.Fatal("error swallowed")
	}
	first := filepath.Join(s.Dir, s.filename(now))
	if _, err := os.Stat(first); err != nil {
		t.Fatal("deleted before success")
	}
	run(next)
	if _, err := os.Stat(first); !os.IsNotExist(err) {
		t.Fatal("retention failed")
	}
	if b, err := os.ReadFile(manual); err != nil || string(b) != "user file" {
		t.Fatal("unmanaged file modified")
	}
	if entries, err := os.ReadDir(s.Dir); err != nil || len(entries) != 3 {
		t.Fatal("unexpected temporary files")
	}
	if err := os.Symlink(manual, filepath.Join(s.Dir, s.filename(next.AddDate(0, 0, 1)))); err != nil {
		t.Fatal(err)
	}
	if s.Run(t.Context(), next.AddDate(0, 0, 1), export) == nil {
		t.Fatal("accepted symlink")
	}
}
