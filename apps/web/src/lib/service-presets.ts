import type { MessageKey } from "@/locales/en";
import type { Locale } from "@/locales";
import { useQuery } from "@tanstack/react-query";

export type ServiceCategoryDescriptionKey = Extract<
  MessageKey,
  | "presetHomeAutomation"
  | "presetMediaServer"
  | "presetPhotoLibrary"
  | "presetCloudFiles"
  | "presetNAS"
  | "presetVirtualization"
  | "presetContainerManagement"
  | "presetMetricsDashboard"
  | "presetAvailabilityMonitoring"
  | "presetDNSFiltering"
  | "presetGitHosting"
  | "presetPasswordManager"
  | "presetDocumentManagement"
  | "presetFileSync"
  | "presetRSSReader"
  | "presetReverseProxy"
  | "presetRecipeManager"
  | "presetDatabaseManagement"
  | "presetCollaboration"
  | "presetNetworkManagement"
  | "presetDownloadTools"
  | "presetBackupRecovery"
  | "presetGeneralSelfHosted"
>;

export type ServicePresetDescriptionKey =
  | ServiceCategoryDescriptionKey
  | "serviceDescHomeAssistant"
  | "serviceDescJellyfin"
  | "serviceDescImmich"
  | "serviceDescNextcloud"
  | "serviceDescTrueNAS"
  | "serviceDescProxmox"
  | "serviceDescPortainer"
  | "serviceDescGrafana"
  | "serviceDescUptimeKuma"
  | "serviceDescAdGuardHome"
  | "serviceDescPiHole"
  | "serviceDescGitea"
  | "serviceDescVaultwarden"
  | "serviceDescSyncthing"
  | "serviceDescFreshRSS"
  | "serviceDescFrigate"
  | "serviceDescPaperless"
  | "serviceDescAudiobookshelf"
  | "serviceDescMealie"
  | "serviceDescForgejo"
  | "serviceDescNginxProxyManager"
  | "serviceDescHomebridge";

export type ServicePreset = {
  id: string;
  name: string;
  description: ServicePresetDescriptionKey;
  descriptions: Partial<Record<Locale, string>>;
  website: string;
  license: string;
  licenseKind: "open-source" | "commercial" | "unverified";
  icon: string;
  iconFile: string | null;
  deprecated: boolean;
};

const featuredIds = [
  "homeassistant",
  "jellyfin",
  "immich",
  "nextcloud",
  "truenas",
  "proxmox",
  "portainer",
  "grafana",
  "uptimekuma",
  "adguardhome",
  "pihole",
  "gitea",
  "vaultwarden",
  "paperlessngx",
  "syncthing",
  "audiobookshelf",
  "freshrss",
  "mealie",
  "forgejo",
  "nginxproxymanager",
  "frigate",
  "homebridge",
] as const;
const featuredRank = new Map<string, number>(
  featuredIds.map((id, index) => [id, index]),
);
const sortServicePresets = (servicePresets: ServicePreset[], locale: string) =>
  servicePresets
    .filter((preset) => !preset.deprecated)
    .sort(
      (a, b) =>
        (featuredRank.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (featuredRank.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
        Number(b.licenseKind === "open-source") -
          Number(a.licenseKind === "open-source") ||
        a.name.localeCompare(b.name, locale),
    );
export const serviceDescription = (
  preset: ServicePreset,
  locale: Locale,
  translate: (key: ServiceCategoryDescriptionKey) => string,
) =>
  preset.descriptions[locale] ??
  preset.descriptions.en ??
  translate(preset.description as ServiceCategoryDescriptionKey);

export async function loadPresets(locale: Locale) {
  const [{ default: metadata }, { default: texts }] = await Promise.all([
    import("./catalog-data/presets.json"),
    import(`./catalog-data/${locale}.json`) as Promise<{
      default: Record<string, string>;
    }>,
  ]);
  return sortServicePresets(
    metadata.map((item) => ({
      ...item,
      descriptions: { [locale]: texts[item.id] },
    })) as ServicePreset[],
    locale,
  );
}

export function usePresets(locale: Locale, enabled: boolean) {
  return useQuery({
    queryKey: ["catalog", locale],
    queryFn: () => loadPresets(locale),
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}
