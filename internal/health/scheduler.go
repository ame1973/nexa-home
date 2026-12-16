// Package health schedules recurring probes without a goroutine per service.
package health

import (
	"container/heap"
	"context"
	"sync"
	"time"
)

type job struct {
	ctx      context.Context
	due      time.Time
	interval time.Duration
	run      func(context.Context, time.Duration)
	index    int
	urgent   bool // protected by Scheduler.mu
}

type queue []*job

func (q queue) Len() int           { return len(q) }
func (q queue) Less(i, j int) bool { return q[i].due.Before(q[j].due) }
func (q queue) Swap(i, j int) {
	q[i], q[j] = q[j], q[i]
	q[i].index, q[j].index = i, j
}
func (q *queue) Push(value any) {
	item := value.(*job)
	item.index = len(*q)
	*q = append(*q, item)
}
func (q *queue) Pop() any {
	last := len(*q) - 1
	item := (*q)[last]
	(*q)[last] = nil
	*q = (*q)[:last]
	item.index = -1
	return item
}

type Scheduler struct {
	ctx     context.Context
	cancel  context.CancelFunc
	workers sync.WaitGroup
	ready   chan *job
	wake    chan struct{}
	mu      sync.Mutex
	pending queue
}

func NewScheduler(parent context.Context, concurrency int) *Scheduler {
	ctx, cancel := context.WithCancel(parent)
	s := &Scheduler{ctx: ctx, cancel: cancel, ready: make(chan *job), wake: make(chan struct{}, 1)}
	s.workers.Go(s.dispatch)
	for range concurrency {
		s.workers.Go(s.work)
	}
	return s
}

// Schedule passes the queue delay to run. The interval starts after run
// returns, so a slow check can never overlap its own next invocation.
func (s *Scheduler) Schedule(delay, interval time.Duration, run func(context.Context, time.Duration)) context.CancelFunc {
	cancel, _ := s.ScheduleWithWake(delay, interval, run)
	return cancel
}

// ScheduleWithWake can request a prompt, non-overlapping subsequent run. If a
// run is already in progress, the wakeup is retained until that run finishes.
func (s *Scheduler) ScheduleWithWake(delay, interval time.Duration, run func(context.Context, time.Duration)) (context.CancelFunc, func()) {
	ctx, cancel := context.WithCancel(s.ctx)
	item := &job{ctx: ctx, interval: interval, run: run, index: -1}
	s.enqueue(item, delay)
	stop := func() {
		cancel()
		s.mu.Lock()
		defer s.mu.Unlock()
		if item.index >= 0 {
			heap.Remove(&s.pending, item.index)
		}
	}
	wake := func() {
		s.mu.Lock()
		defer s.mu.Unlock()
		if item.ctx.Err() != nil {
			return
		}
		if item.index < 0 {
			item.urgent = true
			return
		}
		heap.Remove(&s.pending, item.index)
		item.due = time.Now()
		heap.Push(&s.pending, item)
		select {
		case s.wake <- struct{}{}:
		default:
		}
	}
	return stop, wake
}

func (s *Scheduler) enqueue(item *job, delay time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if item.ctx.Err() != nil {
		return
	}
	if item.urgent {
		delay, item.urgent = 0, false
	}
	item.due = time.Now().Add(delay)
	heap.Push(&s.pending, item)
	if item.index == 0 {
		select {
		case s.wake <- struct{}{}:
		default:
		}
	}
}

func (s *Scheduler) dispatch() {
	timer := time.NewTimer(time.Hour)
	defer timer.Stop()
	for s.ctx.Err() == nil {
		s.mu.Lock()
		var alarm <-chan time.Time
		if len(s.pending) > 0 {
			delay := time.Until(s.pending[0].due)
			if delay <= 0 {
				item := heap.Pop(&s.pending).(*job)
				s.mu.Unlock()
				select {
				case <-item.ctx.Done():
				case s.ready <- item:
				}
				continue
			}
			timer.Reset(delay)
			alarm = timer.C
		}
		s.mu.Unlock()
		select {
		case <-s.ctx.Done():
			return
		case <-s.wake:
		case <-alarm:
		}
	}
}

func (s *Scheduler) work() {
	for {
		select {
		case <-s.ctx.Done():
			return
		case item := <-s.ready:
			if item.ctx.Err() == nil {
				item.run(item.ctx, time.Since(item.due))
				s.enqueue(item, item.interval)
			}
		}
	}
}

func (s *Scheduler) Close() {
	s.cancel()
	s.workers.Wait()
}
