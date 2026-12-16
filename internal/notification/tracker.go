package notification

// Tracker confirms transitions for one monitored service. Its owner
// serializes updates with the probe status and resets streaks after gaps.
type Tracker struct {
	state                               string
	failureThreshold, recoveryThreshold int
	failureStreak, recoveryStreak       int
	reconcile, priorDown                bool
}

func (n *Dispatcher) NewTracker() Tracker {
	return Tracker{state: "unknown", failureThreshold: n.failureThreshold, recoveryThreshold: n.recoveryThreshold}
}

func (entry *Tracker) State() string { return entry.state }
func (entry *Tracker) ResetStreaks() { entry.failureStreak, entry.recoveryStreak = 0, 0 }

// PriorDown remembers an announced outage even during an unfinished reconciliation.
func (entry *Tracker) PriorDown() bool {
	return entry.state == "down" || (entry.reconcile && entry.priorDown)
}

// Reconcile confirms a fresh observation after a notification pause ends.
func (entry *Tracker) Reconcile(priorDown bool) {
	entry.state, entry.reconcile, entry.priorDown = "unknown", true, priorDown
	entry.ResetStreaks()
}

func (entry *Tracker) Observe(status string) string {
	if entry.reconcile {
		if status == "down" {
			entry.recoveryStreak = 0
			entry.failureStreak++
			if entry.failureStreak >= entry.failureThreshold {
				entry.failureStreak = 0
				entry.state, entry.reconcile = "down", false
				return "down"
			}
		} else if status == "up" {
			entry.failureStreak = 0
			if !entry.priorDown {
				entry.state, entry.reconcile = "up", false
				return ""
			}
			entry.recoveryStreak++
			if entry.recoveryStreak >= entry.recoveryThreshold {
				entry.recoveryStreak = 0
				entry.state, entry.reconcile = "up", false
				return "recovered"
			}
		}
		return ""
	}
	if status == "down" {
		entry.recoveryStreak = 0
		if entry.state == "down" {
			return ""
		}
		entry.failureStreak++
		if entry.failureStreak >= entry.failureThreshold {
			entry.failureStreak = 0
			entry.state = "down"
			return "down"
		}
	} else if status == "up" {
		entry.failureStreak = 0
		if entry.state != "down" {
			entry.state = "up"
			return ""
		}
		entry.recoveryStreak++
		if entry.recoveryStreak >= entry.recoveryThreshold {
			entry.recoveryStreak = 0
			entry.state = "up"
			return "recovered"
		}
	}
	return ""
}
