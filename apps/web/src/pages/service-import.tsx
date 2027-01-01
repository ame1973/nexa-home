import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useI18n } from "@/app/preferences";
import type { MessageKey } from "@/locales/en";
import { api, ApiError, invalidateConfiguration } from "@/lib/api/client";
import {
  ConfirmDialog,
  ErrorState,
  Field,
  PageHeading,
  useUnsaved,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Preview = Awaited<ReturnType<typeof api.previewServiceImport>>;
type Row = Preview["rows"][number];
const statusKeys: Record<Row["status"], MessageKey> = {
  ready: "serviceImportReadyStatus",
  duplicate: "serviceImportDuplicateStatus",
  invalid: "serviceImportInvalidStatus",
};
const fieldKeys = {
  name: "name",
  url: "primaryUrl",
  category: "category",
  tags: "tags",
} as const;
const maxCSVBytes = 1024 * 1024;

export function ServiceImportPage() {
  const { t, locale } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [raw, setRaw] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [confirming, setConfirming] = useState(false);
  const [imported, setImported] = useState<number | null>(null);
  const [filter, setFilter] = useState<Row["status"] | "all">("all");
  const [page, setPage] = useState(1);
  const guard = useUnsaved(file !== null);
  const number = (value: number) =>
    `\u{2068}${value.toLocaleString(locale)}\u{2069}`;
  const rows =
    preview?.rows.filter((row) => filter === "all" || row.status === filter) ??
    [];
  const pages = Math.max(1, Math.ceil(rows.length / 50));
  const currentPage = Math.min(page, pages);
  const visible = rows.slice((currentPage - 1) * 50, currentPage * 50);

  const validate = async () => {
    if (!file || busy) return;
    setPreview(null);
    setRaw(null);
    setImported(null);
    setError(undefined);
    setFilter("all");
    setPage(1);
    if (file.size > maxCSVBytes) {
      setError(new ApiError(413, "LIMIT_EXCEEDED"));
      return;
    }
    setBusy(true);
    try {
      const text = new TextDecoder("utf-8", {
        fatal: true,
        ignoreBOM: true,
      }).decode(await file.arrayBuffer());
      const result = await api.previewServiceImport(text);
      setRaw(text);
      setPreview(result);
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure
          : new ApiError(400, "VALIDATION_ERROR"),
      );
    } finally {
      setBusy(false);
    }
  };
  const commit = async () => {
    if (!preview || raw === null) return;
    try {
      const result = await api.commitServiceImport(raw, preview.fingerprint);
      await invalidateConfiguration();
      setFile(null);
      setFileKey((value) => value + 1);
      setRaw(null);
      setPreview(null);
      setImported(result.imported);
      toast.success(t("serviceImportDone", { count: number(result.imported) }));
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        setError(failure);
        setRaw(null);
        setPreview(null);
        return;
      }
      throw failure;
    }
  };
  const errorMessage =
    error instanceof ApiError
      ? error.status === 413
        ? t("serviceImportTooLarge")
        : error.status === 400
          ? t("serviceImportInvalidCSV")
          : error.code === "CONFLICT"
            ? t("serviceImportChanged")
            : undefined
      : undefined;

  return (
    <>
      <PageHeading
        title={t("serviceImportTitle")}
        description={t("serviceImportIntro")}
      >
        <Button asChild variant="outline">
          <Link to="/admin?view=services">{t("back")}</Link>
        </Button>
      </PageHeading>
      <div className="form-stack import-panels">
        {imported !== null && (
          <p role="status" className="notice">
            {t("serviceImportDone", { count: number(imported) })}
          </p>
        )}
        <section className="form-section">
          <Field
            name="csvFile"
            label={t("serviceImportFile")}
            hint={t("serviceImportHelp")}
          >
            <Input
              key={fileKey}
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setRaw(null);
                setPreview(null);
                setError(undefined);
                setImported(null);
              }}
            />
          </Field>
          {error !== undefined && (
            <ErrorState error={error} message={errorMessage} />
          )}
          <div>
            <Button disabled={!file || busy} onClick={() => void validate()}>
              {busy ? t("loading") : t("serviceImportPreview")}
            </Button>
          </div>
        </section>
        {preview && (
          <section
            className="form-section"
            aria-labelledby="service-import-preview"
          >
            <h2 id="service-import-preview">{t("serviceImportPreview")}</h2>
            <div className="flex flex-wrap gap-x-6 gap-y-2" role="status">
              <span>
                {t("serviceImportReady", { count: number(preview.ready) })}
              </span>
              <span>
                {t("serviceImportDuplicates", {
                  count: number(preview.duplicates),
                })}
              </span>
              <span>
                {t("serviceImportInvalid", { count: number(preview.invalid) })}
              </span>
            </div>
            {preview.limitExceeded && (
              <p className="notice" role="alert">
                {t("serviceImportLimit")}
              </p>
            )}
            <div className="table-tools">
              <Select
                value={filter}
                onValueChange={(value) => {
                  setFilter(value as Row["status"] | "all");
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label={t("healthFilter")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("healthAllStatuses")}</SelectItem>
                  {(["ready", "duplicate", "invalid"] as const).map(
                    (status) => (
                      <SelectItem key={status} value={status}>
                        {t(statusKeys[status])}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            {visible.length === 0 ? (
              <p>{t("noResults")}</p>
            ) : (
              <ol className="grid gap-3">
                {visible.map((row) => (
                  <li
                    key={row.line}
                    className="grid gap-1 border-b border-border pb-3 last:border-0"
                  >
                    <strong>
                      {t("serviceImportLine", { line: number(row.line) })} —{" "}
                      {t(statusKeys[row.status])}
                    </strong>
                    {row.name && <p dir="auto">{row.name}</p>}
                    {row.url && (
                      <code dir="ltr" className="break-all">
                        {row.url}
                      </code>
                    )}
                    {row.category && (
                      <p className="muted">
                        {t("category")}: <bdi>{row.category}</bdi>
                      </p>
                    )}
                    {row.tags.length > 0 && (
                      <p className="muted">
                        {t("tags")}: <bdi>{row.tags.join(", ")}</bdi>
                      </p>
                    )}
                    {row.errorCode === "fields" ? (
                      <p>{t("serviceImportFieldCount")}</p>
                    ) : (
                      row.errorCode && (
                        <p>
                          {t("serviceImportInvalidField", {
                            field: t(fieldKeys[row.errorCode]),
                          })}
                        </p>
                      )
                    )}
                  </li>
                ))}
              </ol>
            )}
            {pages > 1 && (
              <div className="pagination">
                <Button
                  variant="outline"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  {t("previous")}
                </Button>
                <span className="muted">
                  {t("page", {
                    page: number(currentPage),
                    total: number(pages),
                  })}
                </span>
                <Button
                  variant="outline"
                  disabled={currentPage >= pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  {t("next")}
                </Button>
              </div>
            )}
            <div>
              <Button
                id="commit-service-import"
                disabled={preview.ready === 0 || preview.limitExceeded}
                onClick={() => setConfirming(true)}
              >
                {t("serviceImportTitle")}
              </Button>
            </div>
          </section>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("serviceImportConfirmTitle", {
          count: number(preview?.ready ?? 0),
        })}
        description={t("serviceImportConfirmDescription")}
        action={t("serviceImportTitle")}
        onConfirm={commit}
      />
      {guard.dialog}
    </>
  );
}
