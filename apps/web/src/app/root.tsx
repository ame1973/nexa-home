import { createContext, useContext, useEffect, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  Globe,
  House,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { api, queryClient, type Bootstrap } from "@/lib/api/client";
import { PreferencesProvider, useI18n, usePreferences } from "./preferences";
import { persist, preference } from "@/lib/themes";
import { isLocale, localeRegistry } from "@/locales";
import { ManagementNavigation } from "./navigation";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { InstallControl } from "@/components/install-control";
import { Toaster } from "@/components/ui/sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ConfirmDialog, ErrorState, Pending } from "@/components/common";
import {
  PersonalThemes,
  SafeAppearanceNotice,
} from "@/components/theme-controls";

const AppData = createContext<{
  setup: UseQueryResult<Awaited<ReturnType<typeof api.setupStatus>>, Error>;
  bootstrap: UseQueryResult<Bootstrap | null, Error>;
} | null>(null);
export function useAppData() {
  const value = useContext(AppData);
  if (!value) throw new Error("AppData provider is required");
  return value;
}
export function useMe(enabled = true, poll = false) {
  return useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => api.me(signal),
    enabled,
    retry: false,
    refetchOnMount: "always",
    refetchInterval: poll ? 15_000 : false,
    refetchOnWindowFocus: poll ? "always" : false,
  });
}

export function RootLayout() {
  const setup = useQuery({
    queryKey: ["setup"],
    queryFn: api.setupStatus,
    staleTime: Infinity,
  });
  const admin = useLocation().pathname.startsWith("/admin");
  const session = useMe(admin && setup.data?.initialized === true);
  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: api.settings,
    enabled: admin && !!session.data,
  });
  const bootstrap = useQuery({
    queryKey: ["bootstrap"],
    queryFn: ({ signal }) => api.bootstrap(signal),
    enabled: !admin && setup.data?.initialized === true,
  });
  return (
    <PreferencesProvider
      appearance={admin ? settings.data : bootstrap.data?.settings}
    >
      <AppData value={{ setup, bootstrap }}>
        <TooltipProvider delayDuration={300}>
          <div className="app-background">
            <Chrome
              title={
                (admin ? settings.data : bootstrap.data?.settings)?.siteTitle
              }
            />
            <SafeAppearanceNotice />
            {setup.isPending ? (
              <main id="main" className="page">
                <Pending />
              </main>
            ) : setup.isError ? (
              <main id="main" className="page">
                <ErrorState
                  error={setup.error}
                  retry={() => {
                    void setup.refetch();
                  }}
                />
              </main>
            ) : (
              <Outlet />
            )}
            <Footer />
            <Toaster closeButton />
          </div>
        </TooltipProvider>
      </AppData>
    </PreferencesProvider>
  );
}
function Footer() {
  const { t } = useI18n();
  return (
    <footer className="site-footer">
      <p>{t("footer")}</p>
      <InstallControl />
    </footer>
  );
}
function Chrome({ title }: { title?: string }) {
  const { t } = useI18n();
  const preferences = usePreferences();
  const location = useLocation();
  const servicesView =
    location.pathname === "/admin" &&
    new URLSearchParams(location.search).get("view") === "services";
  useEffect(() => {
    document.title = title ?? "Nexa Home";
  }, [title]);
  useEffect(() => {
    const main = document.getElementById("main");
    main?.setAttribute("tabindex", "-1");
    main?.focus();
    window.scrollTo(0, 0);
  }, [location.pathname, servicesView]);
  const admin = location.pathname.startsWith("/admin");
  const me = useMe(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logout, setLogout] = useState(false);
  const ThemeIcon = preferences.resolvedTheme === "dark" ? Moon : Sun;
  return (
    <>
      <a className="skip-link" href="#main">
        {t("skipContent")}
      </a>
      <header className="site-header glass">
        <div className="header-inner">
          <div className="flex min-w-0 items-center gap-2">
            {admin && me.data && (
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="mobile-only"
                    aria-label={t("openMenu")}
                  >
                    <Menu size={20} />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side={preferences.direction === "rtl" ? "right" : "left"}
                  showCloseButton={false}
                >
                  <SheetHeader className="pe-14">
                    <SheetTitle>{title ?? "Nexa Home"}</SheetTitle>
                    <SheetDescription>{t("navigation")}</SheetDescription>
                  </SheetHeader>
                  <div className="mobile-navigation">
                    <ManagementNavigation
                      onNavigate={() => setMenuOpen(false)}
                    />
                  </div>
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute top-2 end-2"
                      aria-label={t("close")}
                    >
                      <X size={18} />
                    </Button>
                  </SheetClose>
                </SheetContent>
              </Sheet>
            )}
            <Link
              to="/"
              className="brand"
              title={admin ? t("home") : undefined}
            >
              <span className="brand-symbol">
                <img src="/favicon.svg" width={28} height={28} alt="" />
              </span>
              <span className="brand-name" dir="auto">
                {title ?? "Nexa Home"}
              </span>
            </Link>
          </div>
          <div className="header-actions">
            {admin && me.data && (
              <Link className="admin-home-link" to="/">
                <House size={17} aria-hidden="true" />
                {t("home")}
              </Link>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("language")}>
                  <Globe size={19} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuRadioGroup
                  value={preferences.locale}
                  onValueChange={(value) => {
                    if (isLocale(value)) preferences.setLocale(value);
                  }}
                >
                  {Object.entries(localeRegistry).map(([code, definition]) => (
                    <DropdownMenuRadioItem key={code} value={code}>
                      <bdi lang={code} dir={definition.direction}>
                        {definition.nativeName}
                      </bdi>
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <PersonalThemes />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t("theme")}: ${t(preferences.theme ?? "siteTheme")}`}
                >
                  <ThemeIcon size={20} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup
                  value={preferences.theme ?? "site"}
                  onValueChange={(value) => {
                    if (value === "site") preferences.setTheme(null);
                    else if (
                      value === "dark" ||
                      value === "light" ||
                      value === "system"
                    )
                      preferences.setTheme(value);
                  }}
                >
                  {(["site", "dark", "light", "system"] as const).map(
                    (value) => (
                      <DropdownMenuRadioItem key={value} value={value}>
                        {t(value === "site" ? "siteTheme" : value)}
                      </DropdownMenuRadioItem>
                    ),
                  )}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            {admin && me.data ? (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLogout(true)}
                aria-label={t("signOut")}
              >
                <LogOut size={19} />
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link to="/admin">
                  <Settings size={18} aria-hidden="true" />
                  <span className="header-label">{t("manage")}</span>
                  <span className="sr-only sm:not-sr-only sm:hidden">
                    {t("manage")}
                  </span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>
      <ConfirmDialog
        open={logout}
        onOpenChange={setLogout}
        title={t("signOutTitle")}
        description={t("signOutDescription")}
        action={t("signOut")}
        onConfirm={api.logout}
      />
    </>
  );
}

export function AdminLayout() {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(
    () => preference("nexa.sidebarCollapsed") === "true",
  );
  const { setup } = useAppData();
  const me = useMe(false);
  const location = useLocation();
  if (!setup.data?.initialized) return <Navigate to="/setup" replace />;
  if (me.isPending || (me.isFetching && me.data === undefined))
    return (
      <main id="main" className="page">
        <Pending />
      </main>
    );
  if (me.isError)
    return (
      <main id="main" className="page">
        <ErrorState
          error={me.error}
          retry={() => {
            void me.refetch();
          }}
        />
      </main>
    );
  if (!me.data) {
    const ended = queryClient.getQueryData(["session-end-reason"]);
    if (ended === "password")
      return <Navigate to="/login?reason=password" replace />;
    const reason = ended === "expired" ? "&reason=expired" : "";
    return (
      <Navigate
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}${reason}`}
        replace
      />
    );
  }
  return (
    <div className="admin-shell" data-collapsed={collapsed}>
      <aside
        id="admin-sidebar"
        className="admin-nav"
        aria-label={t("desktopNavigation")}
      >
        <Button
          variant="ghost"
          size="icon"
          className="sidebar-toggle"
          aria-label={t(collapsed ? "expandNavigation" : "collapseNavigation")}
          aria-expanded={!collapsed}
          aria-controls="admin-sidebar-links"
          onClick={() => {
            persist("nexa.sidebarCollapsed", collapsed ? null : "true");
            setCollapsed(!collapsed);
          }}
        >
          {!collapsed && <span>{t("desktopNavigation")}</span>}
          {collapsed ? (
            <PanelLeftOpen size={19} className="rtl:scale-x-[-1]" />
          ) : (
            <PanelLeftClose size={19} className="rtl:scale-x-[-1]" />
          )}
        </Button>
        <div id="admin-sidebar-links">
          <ManagementNavigation compact={collapsed} />
        </div>
      </aside>
      <main id="main" className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
