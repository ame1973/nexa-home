import { Link, useLocation } from "react-router-dom";
import {
  Archive,
  Bell,
  Folder,
  Heart,
  LayoutDashboard,
  LayoutGrid,
  Palette,
  Shield,
  Tags,
} from "lucide-react";
import { useI18n } from "./preferences";
import type { MessageKey } from "@/locales/en";

const groups = [
  {
    label: null,
    links: [{ to: "/admin", key: "dashboard", icon: LayoutDashboard }],
  },
  {
    label: "adminContent",
    links: [
      { to: "/admin?view=services", key: "services", icon: LayoutGrid },
      { to: "/admin/categories", key: "categories", icon: Folder },
      { to: "/admin/tags", key: "tags", icon: Tags },
    ],
  },
  {
    label: "adminOperations",
    links: [
      { to: "/admin/health", key: "healthOverview", icon: Heart },
      { to: "/admin/notifications", key: "notifications", icon: Bell },
      { to: "/admin/backup", key: "backup", icon: Archive },
    ],
  },
  {
    label: "adminSettings",
    links: [
      { to: "/admin/appearance", key: "appearance", icon: Palette },
      { to: "/admin/security", key: "security", icon: Shield },
    ],
  },
] satisfies {
  label: MessageKey | null;
  links: { to: string; key: MessageKey; icon: typeof LayoutGrid }[];
}[];

export function ManagementNavigation({
  onNavigate,
  compact = false,
}: {
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const location = useLocation();
  const list = new URLSearchParams(location.search).get("view") === "services";
  return (
    <nav aria-label={t("desktopNavigation")}>
      {groups.map(({ label, links }) => (
        <div key={label ?? "overview"} className="nav-group">
          {label && !compact && <span className="nav-label">{t(label)}</span>}
          {links.map(({ to, key, icon: Icon }) => {
            const active =
              key === "dashboard"
                ? location.pathname === "/admin" && !list
                : key === "services"
                  ? location.pathname.startsWith("/admin/services/") ||
                    (location.pathname === "/admin" && list)
                  : location.pathname === to;
            return (
              <Link
                key={key}
                to={to}
                onClick={onNavigate}
                className="nav-link"
                aria-current={active ? "page" : undefined}
                title={compact ? t(key) : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                <span className={compact ? "sr-only" : undefined}>
                  {t(key)}
                </span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
