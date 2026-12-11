import type { CSSProperties } from "react";
import { catalogIcon } from "@/lib/service-presets";
import { Icon } from "@/lib/icons";

export function ServiceCatalogLogo({
  name,
  size = 24,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const preset = catalogIcon(name);
  if (!preset?.iconFile) return <Icon name="app-window" size={size} className={className} />;
  const style: CSSProperties = {
    width: size,
    height: size,
    objectFit: "contain",
    flex: "none",
  };
  return (
    <img
      src={`/service-catalog/${preset.id}/${preset.iconFile}`}
      alt=""
      aria-hidden="true"
      loading="lazy"
      className={className}
      style={style}
    />
  );
}
