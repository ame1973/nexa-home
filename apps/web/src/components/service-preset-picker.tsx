import { useMemo, useState } from "react";
import { useI18n } from "@/app/preferences";
import {
  serviceDescription,
  usePresets,
  type ServiceCategoryDescriptionKey,
  type ServicePreset,
} from "@/lib/service-presets";
import { ServiceCatalogLogo } from "@/components/service-catalog-logo";
import { ModalContent } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const maxShown = 80;

export function ServicePresetPicker({
  onSelect,
}: {
  onSelect(preset: ServicePreset): void;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const catalog = usePresets(locale, open);
  const filtered = useMemo(() => {
    const ordered = catalog.data ?? [];
    const term = query.trim().toLocaleLowerCase(locale);
    if (!term) return ordered;
    return ordered.filter((preset) =>
      [
        preset.name,
        serviceDescription(preset, locale, (key) => t(key)),
        preset.description.startsWith("preset")
          ? t(preset.description as ServiceCategoryDescriptionKey)
          : "",
        preset.website,
        preset.license,
      ]
        .join(" ")
        .toLocaleLowerCase(locale)
        .includes(term),
    );
  }, [locale, catalog.data, query, t]);
  const matches = filtered.slice(0, maxShown);
  const licenseLabel = (preset: ServicePreset) =>
    preset.licenseKind === "open-source"
      ? t("serviceCatalogOpenSource")
      : preset.licenseKind === "commercial"
        ? t("serviceCatalogCommercial")
        : t("serviceCatalogUnverified");

  return (
    <div className="grid min-w-0 gap-2">
      <p className="field-hint">{t("commonServicePresetsHint")}</p>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-11 w-full min-w-0 justify-start whitespace-normal py-2 text-start"
          >
            <ServiceCatalogLogo name="catalog-homeassistant" size={20} />
            {t("commonServicePresets")}
          </Button>
        </DialogTrigger>
        <ModalContent
          title={t("commonServicePresets")}
          description={t("commonServicePresetsHint")}
          className="sm:max-w-2xl"
        >
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {!query.trim() && (
            <p className="field-hint">{t("serviceCatalogSearchHint")}</p>
          )}
          {catalog.isError ? (
            <Button type="button" onClick={() => void catalog.refetch()}>
              {t("retry")}
            </Button>
          ) : catalog.isPending ? (
            <p role="status">{t("loading")}</p>
          ) : matches.length === 0 ? (
            <p className="muted py-4 text-center">{t("noResults")}</p>
          ) : (
            <div className="grid max-h-[55dvh] gap-2 overflow-y-auto pe-1">
              {matches.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  variant="outline"
                  className="h-auto min-h-16 w-full justify-start gap-3 px-3 py-3 text-start"
                  onClick={() => {
                    onSelect(preset);
                    setOpen(false);
                    setQuery("");
                  }}
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted p-1">
                    <ServiceCatalogLogo name={preset.icon} size={32} />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{preset.name}</span>
                      <Badge variant="secondary">{licenseLabel(preset)}</Badge>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {serviceDescription(preset, locale, (key) => t(key))}
                    </span>
                  </span>
                </Button>
              ))}
            </div>
          )}
        </ModalContent>
      </Dialog>
    </div>
  );
}
