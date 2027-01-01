// Package config validates process configuration before accepting traffic.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/netip"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"
)

const (
	DefaultHealthConcurrency = 16
	MaxHealthConcurrency     = 64
)

type Config struct {
	BackupDir           string
	BackupSchedule      string
	BackupKeep          int
	NotificationNtfy    string
	NotificationDiscord string

	HealthConcurrency             int
	Listen                        string
	DataDir                       string
	PublicOrigin                  string
	TrustedProxies                []netip.Prefix
	LAN                           []netip.Prefix
	AllowHTTPCookie               bool
	NotificationWebhook           string
	NotificationAllowHTTP         bool
	NotificationFailureThreshold  int
	NotificationRecoveryThreshold int
	LogLevel                      slog.Level
}

func Load(getenv func(string) string) (Config, error) {
	c := Config{HealthConcurrency: DefaultHealthConcurrency, Listen: "0.0.0.0:8080", DataDir: "/data", LogLevel: slog.LevelInfo, NotificationFailureThreshold: 1, NotificationRecoveryThreshold: 1}
	if value := getenv("NEXA_HEALTH_CONCURRENCY"); value != "" {
		concurrency, err := strconv.Atoi(value)
		if err != nil || concurrency < 1 || concurrency > MaxHealthConcurrency {
			return c, fmt.Errorf("NEXA_HEALTH_CONCURRENCY must be between 1 and %d", MaxHealthConcurrency)
		}
		c.HealthConcurrency = concurrency
	}
	if value := getenv("NEXA_LISTEN"); value != "" {
		c.Listen = value
	}
	_, port, err := net.SplitHostPort(c.Listen)
	if err != nil {
		return c, errors.New("NEXA_LISTEN must be a host:port address")
	}
	if number, err := strconv.Atoi(port); err != nil || number < 1 || number > 65535 {
		return c, errors.New("NEXA_LISTEN port must be between 1 and 65535")
	}
	if value := getenv("NEXA_DATA_DIR"); value != "" {
		c.DataDir = value
	}
	if !filepath.IsAbs(c.DataDir) {
		return c, errors.New("NEXA_DATA_DIR must be absolute")
	}
	if value := getenv("NEXA_ALLOW_HTTP_COOKIE"); value != "" {
		if value != "true" && value != "false" {
			return c, errors.New("NEXA_ALLOW_HTTP_COOKIE must be true or false")
		}
		c.AllowHTTPCookie = value == "true"
	}
	if value := getenv("NEXA_PUBLIC_ORIGIN"); value != "" {
		origin, err := url.Parse(value)
		if err != nil || origin.User != nil || origin.Hostname() == "" || (origin.Scheme != "http" && origin.Scheme != "https") || (origin.Path != "" && origin.Path != "/") || origin.RawQuery != "" || origin.ForceQuery || origin.Fragment != "" || origin.Opaque != "" {
			return c, errors.New("NEXA_PUBLIC_ORIGIN must be an http(s) origin without credentials, path, query or fragment")
		}
		if origin.Scheme == "http" && !c.AllowHTTPCookie {
			return c, errors.New("HTTP origin requires explicit NEXA_ALLOW_HTTP_COOKIE=true on an isolated LAN")
		}
		c.PublicOrigin = origin.Scheme + "://" + origin.Host
	}
	if value := getenv("NEXA_LAN_CIDRS"); value != "" {
		for _, part := range strings.Split(value, ",") {
			prefix, err := netip.ParsePrefix(strings.TrimSpace(part))
			if err != nil {
				return c, errors.New("NEXA_LAN_CIDRS contains an invalid CIDR")
			}
			c.LAN = append(c.LAN, prefix.Masked())
		}
	}
	if value := getenv("NEXA_TRUSTED_PROXY_CIDRS"); value != "" {
		for _, cidr := range strings.Split(value, ",") {
			prefix, err := netip.ParsePrefix(strings.TrimSpace(cidr))
			if err != nil {
				return c, errors.New("NEXA_TRUSTED_PROXY_CIDRS contains an invalid CIDR")
			}
			if prefix.Bits() == 0 {
				return c, errors.New("trusting every proxy is not allowed")
			}
			c.TrustedProxies = append(c.TrustedProxies, prefix.Masked())
		}
		if c.PublicOrigin == "" {
			return c, errors.New("trusted reverse proxies require NEXA_PUBLIC_ORIGIN")
		}
	}
	c.BackupSchedule = getenv("NEXA_BACKUP_SCHEDULE")
	switch c.BackupSchedule {
	case "", "daily", "weekly", "monthly":
	default:
		return c, errors.New("NEXA_BACKUP_SCHEDULE must be daily, weekly, monthly or empty")
	}
	c.BackupDir = getenv("NEXA_BACKUP_DIR")
	if c.BackupDir == "" {
		c.BackupDir = filepath.Join(c.DataDir, "backups")
	}
	if !filepath.IsAbs(c.BackupDir) {
		return c, errors.New("NEXA_BACKUP_DIR must be absolute")
	}
	c.BackupKeep = 7
	if value := getenv("NEXA_BACKUP_KEEP"); value != "" {
		keep, err := strconv.Atoi(value)
		if err != nil || keep < 1 || keep > 100 {
			return c, errors.New("NEXA_BACKUP_KEEP must be between 1 and 100")
		}
		c.BackupKeep = keep
	}
	c.NotificationNtfy = getenv("NEXA_NOTIFICATION_NTFY")
	c.NotificationDiscord = getenv("NEXA_NOTIFICATION_DISCORD")
	c.NotificationWebhook = getenv("NEXA_NOTIFICATION_WEBHOOK")
	if value := getenv("NEXA_NOTIFICATION_ALLOW_HTTP"); value != "" {
		if value != "true" && value != "false" {
			return c, errors.New("NEXA_NOTIFICATION_ALLOW_HTTP must be true or false")
		}
		c.NotificationAllowHTTP = value == "true"
	}
	for _, threshold := range []struct {
		name  string
		value *int
	}{
		{"NEXA_NOTIFICATION_FAILURE_THRESHOLD", &c.NotificationFailureThreshold},
		{"NEXA_NOTIFICATION_RECOVERY_THRESHOLD", &c.NotificationRecoveryThreshold},
	} {
		if value := getenv(threshold.name); value != "" {
			number, err := strconv.Atoi(value)
			if err != nil || number < 1 || number > 10 {
				return c, fmt.Errorf("%s must be an integer from 1 to 10", threshold.name)
			}
			*threshold.value = number
		}
	}
	if value := getenv("NEXA_LOG_LEVEL"); value != "" {
		switch value {
		case "debug":
			c.LogLevel = slog.LevelDebug
		case "info":
			c.LogLevel = slog.LevelInfo
		case "warn":
			c.LogLevel = slog.LevelWarn
		case "error":
			c.LogLevel = slog.LevelError
		default:
			return c, fmt.Errorf("NEXA_LOG_LEVEL must be debug, info, warn or error")
		}
	}
	return c, nil
}

// LoadLocal opts into loopback HTTP without changing the defaults for serve.
// The Docker image may listen on all container interfaces; its host port must
// still be published exclusively on loopback.
func LoadLocal(getenv func(string) string) (Config, error) {
	defaults := map[string]string{
		"NEXA_LISTEN":            "127.0.0.1:8080",
		"NEXA_PUBLIC_ORIGIN":     "http://127.0.0.1:8080",
		"NEXA_ALLOW_HTTP_COOKIE": "true",
	}
	c, err := Load(func(key string) string {
		if value := getenv(key); value != "" {
			return value
		}
		return defaults[key]
	})
	if err != nil {
		return c, err
	}
	origin, err := url.Parse(c.PublicOrigin)
	if err != nil || origin.Scheme != "http" {
		return c, errors.New("serve-local requires an HTTP loopback origin")
	}
	host := origin.Hostname()
	ip, ipErr := netip.ParseAddr(host)
	if !strings.EqualFold(host, "localhost") && (ipErr != nil || !ip.IsLoopback()) {
		return c, errors.New("serve-local requires an HTTP loopback origin")
	}
	if !c.AllowHTTPCookie || len(c.TrustedProxies) != 0 {
		return c, errors.New("serve-local requires HTTP cookies and does not support trusted proxies")
	}
	return c, nil
}
