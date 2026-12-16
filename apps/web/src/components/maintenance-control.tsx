import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useI18n } from "@/app/preferences";
import { api, ApiError, queryClient } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ErrorState } from "@/components/common";

export function MaintenanceControl({ serviceId }: { serviceId: string }) {
  const { t, locale } = useI18n();
  const [duration, setDuration] = useState("3600");
  const [custom, setCustom] = useState("");
  const [invalid, setInvalid] = useState(false);
  const key = ["admin", "maintenance", serviceId] as const;
  const window = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.maintenance(serviceId, signal),
    refetchInterval: 5_000,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (until: string | null) =>
      until
        ? api.pauseNotifications(serviceId, until)
        : api.resumeNotifications(serviceId),
    onSuccess: async (_data, until) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "service-health", serviceId],
        }),
      ]);
      toast.success(t(until ? "maintenanceSaved" : "maintenanceEnded"));
    },
  });
  const start = () => {
    const now = Date.now();
    const end =
      duration === "custom"
        ? new Date(custom).getTime()
        : now + Number(duration) * 1000;
    if (!Number.isFinite(end) || end <= now || end > now + 30 * 86400 * 1000) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    mutation.mutate(new Date(end).toISOString());
  };
  return (
    <div className="notice grid gap-3" aria-labelledby="maintenance-title">
      <strong id="maintenance-title">{t("maintenanceTitle")}</strong>
      <p>{t("maintenanceDescription")}</p>
      {window.isPending && window.fetchStatus !== "paused" && (
        <p role="status">{t("loading")}</p>
      )}
      {(window.isError || window.fetchStatus === "paused") && (
        <ErrorState
          error={window.error ?? new ApiError(0, "NETWORK_ERROR")}
          retry={() => void window.refetch()}
        />
      )}
      {mutation.error && <ErrorState error={mutation.error} />}
      {window.data && !window.isError && window.fetchStatus !== "paused" && (
        <>
          {window.data.until && (
            <p role="status">
              {t("maintenanceActive", {
                time: new Date(window.data.until).toLocaleString(locale),
              })}
            </p>
          )}
          <div className="grid gap-2">
            <Label htmlFor="maintenance-duration">
              {t("maintenanceDuration")}
            </Label>
            <Select
              value={duration}
              onValueChange={(value) => {
                setDuration(value);
                setInvalid(false);
              }}
            >
              <SelectTrigger id="maintenance-duration" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3600">{t("maintenanceOneHour")}</SelectItem>
                <SelectItem value="14400">
                  {t("maintenanceFourHours")}
                </SelectItem>
                <SelectItem value="86400">{t("maintenanceOneDay")}</SelectItem>
                <SelectItem value="custom">{t("maintenanceCustom")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {duration === "custom" && (
            <div className="grid gap-2">
              <Label htmlFor="maintenance-until">{t("maintenanceUntil")}</Label>
              <Input
                id="maintenance-until"
                type="datetime-local"
                dir="ltr"
                value={custom}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? "maintenance-invalid" : undefined}
                onChange={(event) => {
                  setCustom(event.target.value);
                  setInvalid(false);
                }}
              />
            </div>
          )}
          {invalid && (
            <p id="maintenance-invalid" role="alert">
              {t("maintenanceInvalid")}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={mutation.isPending} onClick={start}>
              {t("maintenanceStart")}
            </Button>
            {window.data.until && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate(null)}
              >
                {t("maintenanceStop")}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
