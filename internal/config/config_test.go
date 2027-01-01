package config

import "testing"

func TestLoad(t *testing.T) {
	defaults, err := Load(func(string) string { return "" })
	if err != nil || defaults.HealthConcurrency != 16 || defaults.Listen != "0.0.0.0:8080" || defaults.AllowHTTPCookie || defaults.DataDir != "/data" || defaults.NotificationFailureThreshold != 1 || defaults.NotificationRecoveryThreshold != 1 {
		t.Fatalf("unsafe defaults: %+v, %v", defaults, err)
	}
	thresholds, err := Load(func(key string) string {
		return map[string]string{"NEXA_NOTIFICATION_FAILURE_THRESHOLD": "2", "NEXA_NOTIFICATION_RECOVERY_THRESHOLD": "10"}[key]
	})
	if err != nil || thresholds.NotificationFailureThreshold != 2 || thresholds.NotificationRecoveryThreshold != 10 {
		t.Fatal("explicit notification thresholds were not preserved")
	}
	for _, test := range []struct {
		name  string
		env   map[string]string
		valid bool
	}{
		{"https", map[string]string{"NEXA_PUBLIC_ORIGIN": "https://home.example.com/", "NEXA_TRUSTED_PROXY_CIDRS": "10.0.0.0/8,fd00::/8"}, true},
		{"lan", map[string]string{"NEXA_PUBLIC_ORIGIN": "http://nas.local:8080", "NEXA_ALLOW_HTTP_COOKIE": "true"}, true},
		{"http default", map[string]string{"NEXA_PUBLIC_ORIGIN": "http://nas.local"}, false},
		{"origin path", map[string]string{"NEXA_PUBLIC_ORIGIN": "https://home.example.com/admin"}, false},
		{"origin credentials", map[string]string{"NEXA_PUBLIC_ORIGIN": "https://user:pass@home.example.com"}, false},
		{"origin query", map[string]string{"NEXA_PUBLIC_ORIGIN": "https://home.example.com?x=y"}, false},
		{"origin fragment", map[string]string{"NEXA_PUBLIC_ORIGIN": "https://home.example.com/#x"}, false},
		{"proxy missing origin", map[string]string{"NEXA_TRUSTED_PROXY_CIDRS": "10.0.0.0/8"}, false},
		{"proxy invalid", map[string]string{"NEXA_TRUSTED_PROXY_CIDRS": "not-a-cidr"}, false},
		{"proxy all", map[string]string{"NEXA_TRUSTED_PROXY_CIDRS": "0.0.0.0/0"}, false},
		{"backup and LAN", map[string]string{"NEXA_LAN_CIDRS": "192.168.0.0/16,fd00::/8", "NEXA_BACKUP_SCHEDULE": "weekly", "NEXA_BACKUP_KEEP": "14"}, true},
		{"invalid network", map[string]string{"NEXA_LAN_CIDRS": "home"}, false},
		{"invalid retention", map[string]string{"NEXA_BACKUP_KEEP": "0"}, false},
		{"invalid backup directory", map[string]string{"NEXA_BACKUP_DIR": "relative"}, false},
		{"invalid schedule", map[string]string{"NEXA_BACKUP_SCHEDULE": "invalid"}, false},
		{"relative data", map[string]string{"NEXA_DATA_DIR": "./data"}, false},
		{"invalid listen", map[string]string{"NEXA_LISTEN": "localhost"}, false},
		{"invalid port", map[string]string{"NEXA_LISTEN": "localhost:0"}, false},
		{"invalid bool", map[string]string{"NEXA_ALLOW_HTTP_COOKIE": "yes"}, false},
		{"invalid notification bool", map[string]string{"NEXA_NOTIFICATION_ALLOW_HTTP": "yes"}, false},
		{"explicit notification HTTP", map[string]string{"NEXA_NOTIFICATION_ALLOW_HTTP": "true"}, true},
		{"notification thresholds", map[string]string{"NEXA_NOTIFICATION_FAILURE_THRESHOLD": "2", "NEXA_NOTIFICATION_RECOVERY_THRESHOLD": "10"}, true},
		{"zero notification failures", map[string]string{"NEXA_NOTIFICATION_FAILURE_THRESHOLD": "0"}, false},
		{"negative notification recoveries", map[string]string{"NEXA_NOTIFICATION_RECOVERY_THRESHOLD": "-1"}, false},
		{"too many notification failures", map[string]string{"NEXA_NOTIFICATION_FAILURE_THRESHOLD": "11"}, false},
		{"nonnumeric notification recoveries", map[string]string{"NEXA_NOTIFICATION_RECOVERY_THRESHOLD": "yes"}, false},
		{"health workers", map[string]string{"NEXA_HEALTH_CONCURRENCY": "64"}, true},
		{"zero workers", map[string]string{"NEXA_HEALTH_CONCURRENCY": "0"}, false},
		{"too many workers", map[string]string{"NEXA_HEALTH_CONCURRENCY": "65"}, false},
		{"invalid log", map[string]string{"NEXA_LOG_LEVEL": "trace"}, false},
		{"debug", map[string]string{"NEXA_LOG_LEVEL": "debug"}, true},
		{"warn", map[string]string{"NEXA_LOG_LEVEL": "warn"}, true},
		{"error", map[string]string{"NEXA_LOG_LEVEL": "error"}, true},
	} {
		t.Run(test.name, func(t *testing.T) {
			_, err := Load(func(key string) string { return test.env[key] })
			if (err == nil) != test.valid {
				t.Fatalf("valid=%v, err=%v", test.valid, err)
			}
		})
	}
}

func TestLoadLocal(t *testing.T) {
	for _, test := range []struct {
		name       string
		env        map[string]string
		valid      bool
		wantListen string
		wantOrigin string
	}{
		{"defaults", nil, true, "127.0.0.1:8080", "http://127.0.0.1:8080"},
		{"container listen", map[string]string{"NEXA_LISTEN": "0.0.0.0:8080"}, true, "0.0.0.0:8080", "http://127.0.0.1:8080"},
		{"custom loopback port", map[string]string{"NEXA_PUBLIC_ORIGIN": "http://127.0.0.1:8081/"}, true, "127.0.0.1:8080", "http://127.0.0.1:8081"},
		{"localhost", map[string]string{"NEXA_PUBLIC_ORIGIN": "http://localhost:8081"}, true, "127.0.0.1:8080", "http://localhost:8081"},
		{"IPv6 loopback", map[string]string{"NEXA_PUBLIC_ORIGIN": "http://[::1]:8081"}, true, "127.0.0.1:8080", "http://[::1]:8081"},
		{"remote origin", map[string]string{"NEXA_PUBLIC_ORIGIN": "http://192.168.1.20:8080"}, false, "", ""},
		{"hostname origin", map[string]string{"NEXA_PUBLIC_ORIGIN": "http://nas.local:8080"}, false, "", ""},
		{"HTTPS origin", map[string]string{"NEXA_PUBLIC_ORIGIN": "https://localhost:8080"}, false, "", ""},
		{"disabled cookies", map[string]string{"NEXA_ALLOW_HTTP_COOKIE": "false"}, false, "", ""},
		{"trusted proxy", map[string]string{"NEXA_TRUSTED_PROXY_CIDRS": "127.0.0.1/32"}, false, "", ""},
	} {
		t.Run(test.name, func(t *testing.T) {
			c, err := LoadLocal(func(key string) string { return test.env[key] })
			if (err == nil) != test.valid {
				t.Fatalf("valid=%v, err=%v", test.valid, err)
			}
			if test.valid && (c.Listen != test.wantListen || c.PublicOrigin != test.wantOrigin || !c.AllowHTTPCookie || len(c.TrustedProxies) != 0) {
				t.Fatalf("unexpected local configuration: %+v", c)
			}
		})
	}
}
