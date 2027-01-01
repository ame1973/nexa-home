import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useI18n } from "@/app/preferences";
import {
  api,
  ApiError,
  invalidateConfiguration,
  type Category,
  type HealthCheck,
  type Service,
  type ServiceInput,
  type Tag,
} from "@/lib/api/client";
import { isColor, serviceErrors, serviceInput, useDraft } from "@/lib/forms";
import { finishCategoryMove } from "@/lib/ordering";
import { SectionLinks } from "@/components/section-links";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ErrorState,
  Field,
  PageHeading,
  Pending,
  focusInvalid,
  useUnsaved,
} from "@/components/common";
import { IconPicker } from "@/components/icon-picker";
import { ServicePresetPicker } from "@/components/service-preset-picker";
import { type ServicePreset, serviceDescription } from "@/lib/service-presets";
import { ServiceTile } from "@/components/service-tile";
import { HealthTrend } from "@/components/health-trend";
import { MaintenanceControl } from "@/components/maintenance-control";

const healthReasons = {
  http: "healthReasonHttp",
  timeout: "healthReasonTimeout",
  dns: "healthReasonDNS",
  tls: "healthReasonTLS",
  network: "healthReasonNetwork",
} as const;
const historyReasons = {
  ...healthReasons,
  started: "healthHistoryStarted",
  disabled: "healthDisabled",
} as const;

export function DuplicateServicePage() {
  return <ServiceEditorPage duplicate />;
}

export function ServiceEditorPage({
  duplicate = false,
}: {
  duplicate?: boolean;
}) {
  const { id } = useParams();
  const service = useQuery({
    queryKey: ["admin", "service", id],
    queryFn: () => api.service(id!),
    enabled: !!id,
  });
  const categories = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: api.categories,
  });
  const tags = useQuery({ queryKey: ["admin", "tags"], queryFn: api.tags });
  const retry = () => {
    if (id) void service.refetch();
    void categories.refetch();
    void tags.refetch();
  };
  if ((id && service.isPending) || categories.isPending || tags.isPending)
    return <Pending />;
  const error = (id && service.error) || categories.error || tags.error;
  if (!categories.data || !tags.data || (id && !service.data))
    return <ErrorState error={error} retry={retry} />;
  return (
    <>
      {error && <ErrorState error={error} retry={retry} />}
      <ServiceForm
        key={`${id ?? "new"}:${duplicate}`}
        original={duplicate ? undefined : service.data}
        copyFrom={duplicate ? service.data : undefined}
        categories={categories.data}
        tags={tags.data}
      />
    </>
  );
}
function ServiceForm({
  original,
  copyFrom,
  categories,
  tags,
}: {
  original?: Service;
  copyFrom?: Service;
  categories: Category[];
  tags: Tag[];
}) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const diagnostic = useQuery({
    queryKey: ["admin", "service-health", original?.id],
    queryFn: ({ signal }) => api.serviceHealth(original!.id, signal),
    enabled: !!original?.healthCheck,
    refetchInterval: 15_000,
    retry: false,
  });
  const history = useQuery({
    queryKey: ["admin", "service-health-history", original?.id],
    queryFn: ({ signal }) => api.serviceHealthHistory(original!.id, signal),
    enabled: !!original,
    refetchInterval: original?.healthCheck ? 15_000 : false,
    retry: false,
  });
  const formRef = useRef<HTMLFormElement>(null);
  const healthTestController = useRef<AbortController | null>(null);
  useEffect(() => () => healthTestController.current?.abort(), []);
  const healthTest = useMutation({
    mutationFn: ({
      check,
      signal,
    }: {
      check: HealthCheck;
      signal: AbortSignal;
    }) => api.testHealthCheck(check, signal),
  });
  const draft = useDraft(
    copyFrom
      ? {
          ...serviceInput(copyFrom),
          isVisible: false,
          isFavorite: false,
          healthCheck: null,
        }
      : serviceInput(original),
  );
  const value = draft.value;
  const guard = useUnsaved(draft.dirty);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [pendingMove, setPendingMove] = useState<{
    id: string;
    source: string | null;
    target: string | null;
  } | null>(null);
  const mutation = useMutation({
    mutationFn: async (input: ServiceInput) => {
      const saved = await api.saveService(input, original?.id);
      if (original && original.categoryId !== saved.categoryId) {
        try {
          await finishCategoryMove(
            saved.id,
            original.categoryId,
            saved.categoryId,
          );
        } catch (error) {
          setPendingMove({
            id: saved.id,
            source: original.categoryId,
            target: saved.categoryId,
          });
          await invalidateConfiguration();
          throw error instanceof ApiError && error.status === 401
            ? error
            : new ApiError(409, "ORDER_PARTIAL");
        }
      }
      return saved;
    },
    onSuccess: invalidateConfiguration,
  });
  const retry = useMutation({
    mutationFn: async () => {
      if (pendingMove)
        await finishCategoryMove(
          pendingMove.id,
          pendingMove.source,
          pendingMove.target,
        );
    },
    onSuccess: invalidateConfiguration,
  });
  const busy = mutation.isPending || retry.isPending;
  const errors = serviceErrors(value);
  const testedCheck = healthTest.variables?.check;
  const isCurrentHealthTest =
    value.healthCheck != null &&
    testedCheck?.url === value.healthCheck.url &&
    testedCheck.intervalSeconds === value.healthCheck.intervalSeconds;
  const error = retry.error ?? mutation.error;
  const errorFor = (name: string) => {
    const own = errors[name];
    if (own && (submitted || touched[name])) return t(own);
    if (error instanceof ApiError) {
      const index = value.links.findIndex((link) => link.label === name);
      const detail = error.details[index >= 0 ? `links.${index}.url` : name];
      if (typeof detail === "string") return detail;
    }
    return undefined;
  };
  const touch = (name: string) =>
    setTouched((current) => ({ ...current, [name]: true }));
  const applyPreset = (preset: ServicePreset) => {
    draft.update({
      ...value,
      name: preset.name,
      description: serviceDescription(preset, locale, (key) => t(key)),
      iconKind: "lucide",
      iconValue: preset.icon,
      iconAssetId: null,
    });
    setTouched((current) => ({ ...current, name: false, description: false }));
    setSubmitted(false);
    mutation.reset();
  };
  const update = <K extends keyof ServiceInput>(
    name: K,
    next: ServiceInput[K],
  ) => {
    if (name === "healthCheck") {
      healthTestController.current?.abort();
      healthTestController.current = null;
      healthTest.reset();
    }
    draft.update({ ...value, [name]: next });
    mutation.reset();
  };
  const complete = () => {
    guard.allow();
    draft.reset();
    toast.success(t("serviceSaved"));
    navigate("/admin?view=services");
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || pendingMove) return;
    setSubmitted(true);
    if (Object.keys(errors).length > 0) {
      requestAnimationFrame(() => {
        if (formRef.current) focusInvalid(formRef.current);
      });
      return;
    }
    mutation.mutate(value, {
      onSuccess: complete,
      onError() {
        requestAnimationFrame(() => {
          if (formRef.current) focusInvalid(formRef.current);
        });
      },
    });
  };
  return (
    <>
      <PageHeading
        title={t(
          copyFrom
            ? "duplicateService"
            : original
              ? "editService"
              : "newService",
        )}
        description={t(copyFrom ? "duplicateHint" : "servicesIntro")}
      >
        <Button asChild variant="outline">
          <Link to="/admin?view=services">{t("back")}</Link>
        </Button>
      </PageHeading>
      {error && <ErrorState error={error} />}
      {pendingMove && (
        <div role="status" className="notice mb-6">
          <p>{t("orderPartial")}</p>
          <Button
            type="button"
            className="mt-3"
            disabled={busy}
            onClick={() => retry.mutate(undefined, { onSuccess: complete })}
          >
            {busy ? t("saving") : t("retryOrder")}
          </Button>
        </div>
      )}
      <div className="editor-grid">
        <aside className="preview-pane" aria-label={t("preview")}>
          <h2 className="mb-3 text-base text-muted-foreground">
            {t("preview")}
          </h2>
          <ServiceTile service={value} preview />
          <p className="field-hint mt-3">{t("previewHint")}</p>
          <SectionLinks
            sections={[
              "basics",
              "links",
              "healthTitle",
              "icon",
              "classification",
              "behavior",
            ]}
          />
        </aside>
        <form
          ref={formRef}
          noValidate
          onSubmit={submit}
          className="editor-fields"
        >
          <fieldset
            disabled={busy || pendingMove !== null}
            className="form-stack min-w-0"
            aria-busy={busy}
          >
            <section className="form-section">
              <h2 id="section-basics" tabIndex={-1}>
                {t("basics")}
              </h2>
              {!original && !copyFrom && (
                <ServicePresetPicker onSelect={applyPreset} />
              )}
              <Field
                name="name"
                label={t("name")}
                hint={t("nameHint")}
                error={errorFor("name")}
              >
                <Input
                  value={value.name}
                  required
                  onBlur={() => touch("name")}
                  onChange={(event) => update("name", event.target.value)}
                />
              </Field>
              <Field
                name="description"
                label={t("description")}
                hint={t("descriptionHint")}
                error={errorFor("description")}
              >
                <Textarea
                  value={value.description}
                  rows={3}
                  onBlur={() => touch("description")}
                  onChange={(event) =>
                    update("description", event.target.value)
                  }
                />
              </Field>
            </section>
            <section className="form-section">
              <h2 id="section-links" tabIndex={-1}>
                {t("links")}
              </h2>
              {(
                [
                  { label: "primary", key: "primaryUrl" },
                  { label: "lan", key: "lanUrl" },
                  { label: "wan", key: "wanUrl" },
                ] as const
              ).map(({ label, key }) => (
                <Field
                  key={label}
                  name={label}
                  label={t(key)}
                  error={errorFor(label)}
                >
                  <Input
                    type="url"
                    value={
                      value.links.find((link) => link.label === label)?.url ??
                      ""
                    }
                    required={label === "primary"}
                    inputMode="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    onBlur={() => touch(label)}
                    onChange={(event) => {
                      const links = value.links.filter(
                        (link) => link.label !== label,
                      );
                      if (event.target.value !== "" || label === "primary")
                        links.push({ label, url: event.target.value });
                      links.sort(
                        (a, b) =>
                          ["primary", "lan", "wan"].indexOf(a.label) -
                          ["primary", "lan", "wan"].indexOf(b.label),
                      );
                      update("links", links);
                    }}
                  />
                </Field>
              ))}
              <p className="field-hint">{t("secondaryLinksHint")}</p>
            </section>
            <section className="form-section">
              <h2 id="section-healthTitle" tabIndex={-1}>
                {t("healthTitle")}
              </h2>
              <p>{t("healthDescription")}</p>
              <label className="check-field">
                <Switch
                  checked={value.healthCheck != null}
                  onCheckedChange={(checked) =>
                    update(
                      "healthCheck",
                      checked ? { url: "", intervalSeconds: 60 } : null,
                    )
                  }
                />
                <span>{t("healthEnable")}</span>
              </label>
              {value.healthCheck && (
                <>
                  <Field
                    name="healthCheck.url"
                    label={t("healthUrl")}
                    hint={t("healthUrlHint")}
                    error={errorFor("healthCheck.url")}
                  >
                    <Input
                      type="url"
                      dir="ltr"
                      value={value.healthCheck.url}
                      required
                      inputMode="url"
                      autoCapitalize="none"
                      spellCheck={false}
                      onBlur={() => touch("healthCheck.url")}
                      onChange={(event) =>
                        update("healthCheck", {
                          ...value.healthCheck!,
                          url: event.target.value,
                        })
                      }
                    />
                  </Field>
                  <Field
                    name="healthCheck.intervalSeconds"
                    label={t("healthInterval")}
                    hint={t("healthIntervalHint")}
                    error={errorFor("healthCheck.intervalSeconds")}
                  >
                    <Input
                      type="number"
                      dir="ltr"
                      inputMode="numeric"
                      min={30}
                      max={86400}
                      step={1}
                      required
                      value={value.healthCheck.intervalSeconds || ""}
                      onBlur={() => touch("healthCheck.intervalSeconds")}
                      onChange={(event) =>
                        update("healthCheck", {
                          ...value.healthCheck!,
                          intervalSeconds: Number(event.target.value),
                        })
                      }
                    />
                  </Field>
                  <div className="grid min-w-0 gap-2">
                    <p className="field-hint">{t("healthTestHint")}</p>
                    <div>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-start"
                        disabled={
                          healthTest.isPending ||
                          !!errors["healthCheck.url"] ||
                          !!errors["healthCheck.intervalSeconds"]
                        }
                        onClick={() => {
                          if (!value.healthCheck) return;
                          const controller = new AbortController();
                          healthTestController.current?.abort();
                          healthTestController.current = controller;
                          healthTest.mutate(
                            {
                              check: { ...value.healthCheck },
                              signal: controller.signal,
                            },
                            {
                              onSettled: () => {
                                if (healthTestController.current === controller)
                                  healthTestController.current = null;
                              },
                            },
                          );
                        }}
                      >
                        {t("healthTest")}
                      </Button>
                    </div>
                    {isCurrentHealthTest && healthTest.isPending && (
                      <p role="status">{t("healthTesting")}</p>
                    )}
                    {isCurrentHealthTest && healthTest.error && (
                      <ErrorState error={healthTest.error} />
                    )}
                    {isCurrentHealthTest && healthTest.data && (
                      <div role="status" className="notice grid gap-1">
                        <strong>
                          {t("healthTestResult")}:{" "}
                          {t(
                            healthTest.data.status === "up"
                              ? "healthUp"
                              : "healthDown",
                          )}
                        </strong>
                        {healthTest.data.reason && (
                          <p>{t(healthReasons[healthTest.data.reason])}</p>
                        )}
                        {healthTest.data.httpStatus !== null && (
                          <code dir="ltr">
                            HTTP {healthTest.data.httpStatus}
                          </code>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
              {original?.healthCheck && (
                <div className="notice grid gap-2">
                  <strong>{t("healthSavedStatus")}</strong>
                  <p>{t("healthSavedHint")}</p>
                  {diagnostic.isPending &&
                    diagnostic.fetchStatus !== "paused" && (
                      <p role="status">{t("loading")}</p>
                    )}
                  {(diagnostic.isError ||
                    diagnostic.fetchStatus === "paused") && (
                    <ErrorState
                      error={
                        diagnostic.error ?? new ApiError(0, "NETWORK_ERROR")
                      }
                      retry={() => {
                        void diagnostic.refetch();
                      }}
                    />
                  )}
                  {diagnostic.data &&
                    !diagnostic.isError &&
                    diagnostic.fetchStatus !== "paused" && (
                      <div role="status" className="grid gap-1">
                        <strong>
                          {t(
                            diagnostic.data.status === "up"
                              ? "healthUp"
                              : diagnostic.data.status === "down"
                                ? "healthDown"
                                : diagnostic.data.status === "disabled"
                                  ? "healthDisabled"
                                  : "healthUnknown",
                          )}
                        </strong>
                        {diagnostic.data.notificationState != null && (
                          <>
                            <p>
                              {t("healthNotificationState", {
                                state: t(
                                  diagnostic.data.notificationState === "up"
                                    ? "healthUp"
                                    : diagnostic.data.notificationState ===
                                        "down"
                                      ? "healthDown"
                                      : "healthUnknown",
                                ),
                              })}
                            </p>
                            <p>{t("healthNotificationHint")}</p>
                          </>
                        )}
                        {diagnostic.data.reason && (
                          <p>{t(healthReasons[diagnostic.data.reason])}</p>
                        )}
                        {diagnostic.data.httpStatus !== null && (
                          <code dir="ltr">
                            HTTP {diagnostic.data.httpStatus}
                          </code>
                        )}
                        {diagnostic.data.checkedAt && (
                          <p>
                            {t("healthLastChecked", {
                              time: new Date(
                                diagnostic.data.checkedAt,
                              ).toLocaleString(locale),
                            })}
                          </p>
                        )}
                      </div>
                    )}
                </div>
              )}
              {original?.healthCheck &&
                diagnostic.data &&
                !diagnostic.isError &&
                diagnostic.fetchStatus !== "paused" && (
                  <HealthTrend
                    hours={diagnostic.data.hours ?? []}
                    events={
                      !history.isError && history.fetchStatus !== "paused"
                        ? (history.data ?? [])
                        : []
                    }
                    now={diagnostic.dataUpdatedAt}
                  />
                )}
              {original?.healthCheck && (
                <MaintenanceControl serviceId={original.id} />
              )}
              {original && (
                <details className="notice">
                  <summary className="min-h-11 cursor-pointer font-medium">
                    {t("healthHistory")}
                  </summary>
                  <p className="mb-3">{t("healthHistoryHint")}</p>
                  {history.isPending && history.fetchStatus !== "paused" && (
                    <p role="status">{t("loading")}</p>
                  )}
                  {(history.isError || history.fetchStatus === "paused") && (
                    <ErrorState
                      error={history.error ?? new ApiError(0, "NETWORK_ERROR")}
                      retry={() => {
                        void history.refetch();
                      }}
                    />
                  )}
                  {history.data &&
                    !history.isError &&
                    history.fetchStatus !== "paused" &&
                    (history.data.length === 0 ? (
                      <p>{t("healthHistoryEmpty")}</p>
                    ) : (
                      <ol className="grid gap-3">
                        {history.data.map((event, index) => (
                          <li key={`${event.occurredAt}-${index}`}>
                            <time dateTime={event.occurredAt} dir="ltr">
                              {new Date(event.occurredAt).toLocaleString(
                                locale,
                              )}
                            </time>
                            {" — "}
                            <strong>
                              {t(
                                event.status === "up"
                                  ? "healthUp"
                                  : event.status === "down"
                                    ? "healthDown"
                                    : "healthUnknown",
                              )}
                            </strong>
                            {event.reason && (
                              <>
                                {" "}
                                · <span>{t(historyReasons[event.reason])}</span>
                              </>
                            )}
                            {event.httpStatus !== null && (
                              <>
                                {" "}
                                · <code dir="ltr">HTTP {event.httpStatus}</code>
                              </>
                            )}
                          </li>
                        ))}
                      </ol>
                    ))}
                </details>
              )}
            </section>
            <section className="form-section">
              <h2 id="section-icon" tabIndex={-1}>
                {t("icon")}
              </h2>
              <IconPicker
                value={value}
                onChange={(choice) => {
                  draft.update({ ...value, ...choice });
                  mutation.reset();
                }}
              />
              <div className="flex items-end gap-3">
                <div className="min-w-0 flex-1">
                  <Field
                    name="color"
                    label={t("color")}
                    error={errorFor("color")}
                  >
                    <Input
                      dir="ltr"
                      value={value.color}
                      onBlur={() => touch("color")}
                      spellCheck={false}
                      onChange={(event) => update("color", event.target.value)}
                    />
                  </Field>
                </div>
                <input
                  type="color"
                  aria-label={t("pickColor")}
                  className="h-11 w-11 cursor-pointer rounded-lg border bg-transparent p-1"
                  value={isColor(value.color) ? value.color : "#405B82"}
                  onChange={(event) => update("color", event.target.value)}
                />
              </div>
            </section>
            <section className="form-section">
              <h2 id="section-classification" tabIndex={-1}>
                {t("classification")}
              </h2>
              <Select
                value={value.categoryId ?? "none"}
                onValueChange={(next) =>
                  update("categoryId", next === "none" ? null : next)
                }
              >
                <Field
                  name="categoryId"
                  label={t("category")}
                  error={errorFor("categoryId")}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </Field>
                <SelectContent>
                  <SelectItem value="none">{t("uncategorized")}</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                      {category.isVisible ? "" : ` (${t("hidden")})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="field">
                <Label>{t("tags")}</Label>
                <p className="field-hint">{t("tagHint")}</p>
                {tags.length ? (
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    {tags.map((tag) => (
                      <label key={tag.id} className="check-field">
                        <Checkbox
                          checked={value.tagIds.includes(tag.id)}
                          disabled={
                            !value.tagIds.includes(tag.id) &&
                            value.tagIds.length >= 20
                          }
                          onCheckedChange={(checked) =>
                            update(
                              "tagIds",
                              (checked
                                ? [...value.tagIds, tag.id]
                                : value.tagIds.filter((id) => id !== tag.id)
                              ).sort(),
                            )
                          }
                        />
                        <span>{tag.name}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="field-hint">{t("noTags")}</p>
                )}
              </div>
            </section>
            <section className="form-section">
              <h2 id="section-behavior" tabIndex={-1}>
                {t("behavior")}
              </h2>
              <Select
                value={value.openMode}
                onValueChange={(next) => {
                  if (next === "new_tab" || next === "same_tab")
                    update("openMode", next);
                }}
              >
                <Field name="openMode" label={t("openMode")}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </Field>
                <SelectContent>
                  <SelectItem value="new_tab">{t("newTabOption")}</SelectItem>
                  <SelectItem value="same_tab">{t("sameTabOption")}</SelectItem>
                </SelectContent>
              </Select>
              <label className="check-field">
                <Switch
                  checked={value.isFavorite}
                  onCheckedChange={(checked) => update("isFavorite", checked)}
                />
                <span>{t("favorite")}</span>
              </label>
              <label className="check-field">
                <Switch
                  checked={value.isVisible}
                  onCheckedChange={(checked) => update("isVisible", checked)}
                />
                <span>{t("visible")}</span>
              </label>
            </section>
          </fieldset>
          <div className="form-actions">
            {draft.dirty && <span className="muted">{t("unsaved")}</span>}
            <Button asChild variant="outline">
              <Link to="/admin?view=services">{t("cancel")}</Link>
            </Button>
            <Button
              type="submit"
              disabled={
                Object.keys(errors).length > 0 || busy || pendingMove !== null
              }
            >
              {busy ? t("saving") : t("save")}
            </Button>
          </div>
        </form>
      </div>
      {guard.dialog}
    </>
  );
}
