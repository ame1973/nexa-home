package health

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/url"
	"testing"
)

func TestHealthFailureReasonsDoNotExposeWrappedErrors(t *testing.T) {
	for _, test := range []struct {
		name   string
		err    error
		reason string
	}{
		{"deadline", context.DeadlineExceeded, "timeout"},
		{"DNS timeout", &net.DNSError{Err: "private detail", Name: "private-host", IsTimeout: true}, "timeout"},
		{"DNS", &net.DNSError{Err: "private detail", Name: "private-host"}, "dns"},
		{"certificate", &tls.CertificateVerificationError{Err: errors.New("private certificate detail")}, "tls"},
		{"network", errors.New("private network detail"), "network"},
	} {
		t.Run(test.name, func(t *testing.T) {
			wrapped := &url.Error{Op: "Get", URL: "https://private-host/secret", Err: test.err}
			if got := failureReason(wrapped); got != test.reason {
				t.Fatalf("got reason %q, want %q", got, test.reason)
			}
		})
	}
}
