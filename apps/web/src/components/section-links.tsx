import { useI18n } from "@/app/preferences";
import type { MessageKey } from "@/locales/en";

export function SectionLinks({ sections }: { sections: MessageKey[] }) {
  const { t } = useI18n();
  return (
    <nav className="section-links" aria-label={t("jumpSection")}>
      {sections.map((key) => (
        <button
          key={key}
          type="button"
          onClick={() => {
            const heading = document.getElementById("section-" + key);
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView({ block: "start" });
          }}
        >
          {t(key)}
        </button>
      ))}
    </nav>
  );
}
