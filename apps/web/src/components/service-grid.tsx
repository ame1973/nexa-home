import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useI18n } from "@/app/preferences";
import type { Service } from "@/lib/api/client";
import { Button } from "./ui/button";

const batch = 24;

// Search and counts always use the full collection. Limit the DOM work when
// changing views and append more cards as the visitor reaches the next row.
export function ServiceGrid({
  services,
  render,
}: {
  services: Service[];
  render: (service: Service) => ReactNode;
}) {
  const { t } = useI18n();
  const [limit, setLimit] = useState(batch);
  const grid = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<number | null>(null);
  const hasMore = limit < services.length;

  useEffect(() => {
    if (
      !hasMore ||
      !more.current ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !more.current?.matches(":focus")) {
          setLimit(limit + batch);
        }
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [hasMore, limit]);

  useLayoutEffect(() => {
    if (focusNext.current === null) return;
    const links =
      grid.current?.querySelectorAll<HTMLAnchorElement>("a.service-link");
    links?.[focusNext.current]?.focus();
    focusNext.current = null;
  }, [limit]);

  return (
    <>
      <div ref={grid} className="service-grid">
        {services.slice(0, limit).map(render)}
      </div>
      {hasMore && (
        <Button
          ref={more}
          data-more-services
          type="button"
          variant="outline"
          className="mt-3 w-full"
          onClick={() => {
            focusNext.current = limit;
            setLimit(limit + batch);
          }}
        >
          {t("next")} · {limit} / {services.length}
        </Button>
      )}
    </>
  );
}
