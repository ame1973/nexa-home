package backup

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"time"
)

type Schedule struct {
	Dir, Frequency string
	Keep           int
	Verify         func([]byte) error
}

func (s Schedule) filename(now time.Time) string {
	date := now.UTC()
	switch s.Frequency {
	case "weekly":
		date = date.AddDate(0, 0, -(int(date.Weekday())+6)%7)
	case "monthly":
		date = date.AddDate(0, 0, 1-date.Day())
	}
	return fmt.Sprintf("nexa-auto-%s-%s.json", s.Frequency, date.Format("20060102"))
}

var managed = regexp.MustCompile(`^nexa-auto-(daily|weekly|monthly)-([0-9]{8})[.]json$`)

// Run is idempotent within a UTC period. Publish a verified complete file
// without replacing an existing backup, then prune only managed snapshots.
func (s Schedule) Run(ctx context.Context, now time.Time, export func(context.Context) ([]byte, error)) error {
	if s.Verify == nil || s.Keep < 1 || s.Keep > 100 || (s.Frequency != "daily" && s.Frequency != "weekly" && s.Frequency != "monthly") {
		return errors.New("invalid backup schedule")
	}
	if err := os.MkdirAll(s.Dir, 0700); err != nil {
		return err
	}
	info, err := os.Lstat(s.Dir)
	if err != nil {
		return err
	}
	if !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return errors.New("backup directory must be private")
	}
	name := s.filename(now)
	dest := filepath.Join(s.Dir, name)
	if stat, err := os.Lstat(dest); err == nil {
		if !stat.Mode().IsRegular() || stat.Size() == 0 || stat.Size() > MaxBytes || stat.Mode().Perm()&0077 != 0 {
			return errors.New("unexpected backup destination")
		}
		// A restart may find a damaged or unrelated file for this period.
		// Never let it authorize removal of an older, restorable snapshot.
		body, err := os.ReadFile(dest)
		if err != nil {
			return err
		}
		if err := s.Verify(body); err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		return s.prune(name)
	} else if !os.IsNotExist(err) {
		return err
	}
	body, err := export(ctx)
	if err != nil {
		return err
	}
	if len(body) == 0 || len(body) > MaxBytes {
		return ErrLimit
	}
	if err := s.Verify(body); err != nil {
		return err
	}
	file, err := os.CreateTemp(s.Dir, ".nexa-backup-*")
	if err != nil {
		return err
	}
	path := file.Name()
	defer os.Remove(path)
	if _, err = file.Write(body); err == nil {
		err = file.Sync()
	}
	closeErr := file.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	written, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	if !bytes.Equal(written, body) {
		return errors.New("backup verification failed")
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if err = os.Link(path, dest); err != nil {
		return err
	}
	return s.prune(name)
}

func (s Schedule) prune(name string) error {
	dir, err := os.Open(s.Dir)
	if err != nil {
		return err
	}
	defer dir.Close()
	if err = dir.Sync(); err != nil {
		return err
	}
	entries, err := dir.ReadDir(-1)
	if err != nil {
		return err
	}
	var older []string
	for _, entry := range entries {
		match := managed.FindStringSubmatch(entry.Name())
		if !entry.Type().IsRegular() || match == nil || match[1] != s.Frequency {
			continue
		}
		if _, err := time.Parse("20060102", match[2]); err == nil && entry.Name() < name {
			older = append(older, entry.Name())
		}
	}
	slices.Sort(older)
	for len(older) >= s.Keep {
		if err = os.Remove(filepath.Join(s.Dir, older[0])); err != nil {
			return err
		}
		older = older[1:]
	}
	return dir.Sync()
}
