package notification

import "testing"

func TestNotificationDebounceTransitions(t *testing.T) {
	initial := Tracker{state: "unknown", failureThreshold: 2, recoveryThreshold: 3}
	if initial.Observe("down") != "" || initial.State() != "unknown" || initial.Observe("down") != "down" {
		t.Fatal("initial failures did not require confirmation")
	}
	entry := Tracker{state: "unknown", failureThreshold: 2, recoveryThreshold: 3}
	for _, step := range []struct{ status, event, state string }{
		{"up", "", "up"},
		{"down", "", "up"},
		{"up", "", "up"},
		{"down", "", "up"},
		{"down", "down", "down"},
		{"down", "", "down"},
		{"up", "", "down"},
		{"up", "", "down"},
		{"down", "", "down"},
		{"up", "", "down"},
		{"up", "", "down"},
		{"up", "recovered", "up"},
		{"up", "", "up"},
	} {
		if event := entry.Observe(step.status); event != step.event || entry.State() != step.state {
			t.Fatalf("status %s: event=%s state=%s", step.status, event, entry.State())
		}
	}
}

func TestReconciliationHonorsThresholds(t *testing.T) {
	entry := Tracker{state: "unknown", failureThreshold: 2, recoveryThreshold: 3}
	entry.Reconcile(true)
	for _, step := range []struct {
		status, event, state string
		pending              bool
	}{
		{"up", "", "unknown", true},
		{"down", "", "unknown", true},
		{"up", "", "unknown", true},
		{"up", "", "unknown", true},
		{"up", "recovered", "up", false},
	} {
		if event := entry.Observe(step.status); event != step.event || entry.State() != step.state || entry.reconcile != step.pending {
			t.Fatalf("status %s: event=%s state=%s pending=%v", step.status, event, entry.State(), entry.reconcile)
		}
	}
	entry.Reconcile(false)
	if entry.Observe("down") != "" || entry.Observe("down") != "down" || entry.reconcile {
		t.Fatal("outage reconciliation did not honor the failure threshold")
	}
}
