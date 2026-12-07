import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useI18n } from "@/app/preferences";
import { ModalContent } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function InstallControl() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
  );
  useEffect(() => {
    const done = () => setInstalled(true);
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  if (installed) return null;
  const install = async () => {
    const prompt = window.NexaInstallPrompt;
    if (!prompt) {
      setOpen(true);
      return;
    }
    window.NexaInstallPrompt = null;
    setBusy(true);
    try {
      await prompt.prompt();
    } catch {
      setOpen(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button
        id="install-app"
        className="install-launch"
        variant="ghost"
        disabled={busy}
        onClick={() => {
          void install();
        }}
      >
        <Download size={16} aria-hidden="true" />
        {t("installApp")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <ModalContent
          title={t("installTitle")}
          description={t("installBrowser")}
          focusAfter="install-app"
        >
          <p>{t("installApple")}</p>
          <p>{t("installPrivacy")}</p>
        </ModalContent>
      </Dialog>
    </>
  );
}
