package health

import (
	"context"
	"testing"
	"testing/synctest"
	"time"
)

func TestSchedulerCancellationAndPriority(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		s := NewScheduler(t.Context(), 1)
		defer s.Close()
		ran := make(chan string, 4)
		for range 5000 {
			cancel := s.Schedule(time.Hour, time.Hour, func(context.Context, time.Duration) { t.Error("cancelled job ran") })
			cancel()
		}
		synctest.Wait()
		if len(s.pending) != 0 {
			t.Fatal("cancelled jobs retained")
		}
		s.Schedule(time.Minute, time.Hour, func(context.Context, time.Duration) { ran <- "later" })
		synctest.Wait()
		cancel := s.Schedule(0, time.Second, func(ctx context.Context, lag time.Duration) {
			ran <- "now"
			<-ctx.Done()
		})
		if <-ran != "now" {
			t.Fatal("new earliest deadline did not wake scheduler")
		}
		time.Sleep(2 * time.Minute)
		if len(ran) != 0 {
			t.Fatal("worker limit exceeded")
		}
		cancel()
		if <-ran != "later" {
			t.Fatal("wrong job resumed")
		}
		time.Sleep(time.Second)
		if len(ran) != 0 {
			t.Fatal("cancelled job rescheduled")
		}
	})
}
