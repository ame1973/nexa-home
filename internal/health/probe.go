package health

import (
	"context"
	"crypto/tls"
	"errors"
	"net"
	"net/http"
	"time"
)

const timeout = 5 * time.Second

func NewClient() *http.Client {
	transport := &http.Transport{
		Proxy:                  nil,
		DisableKeepAlives:      true,
		DisableCompression:     true,
		MaxResponseHeaderBytes: 16 << 10,
		ResponseHeaderTimeout:  timeout,
		TLSHandshakeTimeout:    timeout,
	}

	return &http.Client{
		Transport: transport, Timeout: timeout,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
}

// Probe returns only the public status and sanitized diagnostic fields.
func Probe(ctx context.Context, client *http.Client, target string) (status, reason string, httpStatus int) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return "down", failureReason(err), 0
	}
	request.Header.Set("User-Agent", "Nexa-Home-Health-Check")
	response, err := client.Do(request)
	if err != nil {
		return "down", failureReason(err), 0
	}
	response.Body.Close()
	if response.StatusCode >= 200 && response.StatusCode < 300 {
		return "up", "", response.StatusCode
	}
	return "down", "http", response.StatusCode
}

func failureReason(err error) string {
	var networkError net.Error
	if errors.Is(err, context.DeadlineExceeded) || (errors.As(err, &networkError) && networkError.Timeout()) {
		return "timeout"
	}
	var dnsError *net.DNSError
	if errors.As(err, &dnsError) {
		return "dns"
	}
	var certificateError *tls.CertificateVerificationError
	if errors.As(err, &certificateError) {
		return "tls"
	}
	return "network"
}
