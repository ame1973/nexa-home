import { memo, useId } from "react";
import type { LayoutPreset } from "@/lib/themes";

// The same artwork is used on the launcher and in the layout chooser.
// All pigments come from the active palette, including imported themes.
export const HomeArt = memo(function HomeArt({
  layout,
}: {
  layout: LayoutPreset;
}) {
  const id = useId();
  const paint = "url(#" + id + ")";
  return (
    <svg
      className="home-art"
      viewBox="0 0 320 180"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={id} cx=".28" cy=".18" r=".84">
          <stop stopColor="var(--text-primary)" />
          <stop offset=".32" stopColor="currentColor" />
          <stop offset=".76" stopColor="var(--surface-elevated)" />
          <stop offset="1" stopColor="var(--bg)" />
        </radialGradient>
      </defs>
      {layout === "future-glass" && (
        <>
          <g transform="rotate(-18 160 90)" stroke="currentColor">
            <ellipse
              cx="160"
              cy="90"
              rx="159"
              ry="51"
              strokeOpacity=".36"
              strokeDasharray="2 5"
            />
            <ellipse cx="160" cy="90" rx="142" ry="41" strokeOpacity=".52" />
            <ellipse cx="160" cy="90" rx="119" ry="30" strokeOpacity=".75" />
            <circle cx="160" cy="90" r="61" fill={paint} strokeOpacity=".5" />
            <path d="M41 90a119 30 0 0 0 238 0" strokeWidth="2" />
            <path d="M18 90a142 41 0 0 0 284 0" strokeOpacity=".65" />
            <circle cx="61" cy="119" r="5" fill="currentColor" />
            <circle cx="258" cy="60" r="10" fill={paint} />
          </g>
          <path
            fill="currentColor"
            d="M70 20l2 9 9 2-9 2-2 9-2-9-9-2 9-2zm179 95 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"
          />
        </>
      )}
      {layout === "graphite" && (
        <g stroke="currentColor">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path
              key={i}
              transform={"translate(" + i * 22 + " 0)"}
              d="m43 25 60 65-60 65h26l60-65-60-65z"
              fill="currentColor"
              fillOpacity={i * 0.13}
            />
          ))}
          <path
            d="M21 40V12h28m220 0h28v28M21 140v28h28m220 0h28v-28M260 90h35"
            strokeWidth="3"
          />
        </g>
      )}
      {layout === "tide" && (
        <g stroke="currentColor">
          {Array.from({ length: 21 }, (_, i) => (
            <path
              key={i}
              strokeOpacity={0.28 + i * 0.032}
              strokeWidth="1.6"
              d={
                "M0 " +
                (51 + i * 4) +
                " C105 " +
                (285 - i * 10) +
                " 174 " +
                (-144 + i * 12) +
                " 320 " +
                (65 + i * 4)
              }
            />
          ))}
        </g>
      )}
      {layout === "forest" && (
        <g stroke="currentColor" strokeWidth="1.8">
          <path d="M52 170Q131 164 241 19M106 149Q133 112 122 58M148 123Q209 105 270 119" />
          {[
            [119, 108, 8],
            [122, 85, -43],
            [124, 129, -66],
            [160, 106, -8],
            [189, 79, -21],
            [213, 54, 45],
            [204, 112, 36],
            [220, 114, 119],
            [155, 119, 113],
            [99, 152, 86],
          ].map(([x, y, r], i) => (
            <g
              key={i}
              transform={"translate(" + x + " " + y + ") rotate(" + r + ")"}
            >
              <path
                d="M0 0Q-22-28 0-55Q23-23 0 0Z"
                fill="currentColor"
                fillOpacity={i % 2 ? 0.22 : 0.42}
              />
              <path d="M0 0V-43" />
            </g>
          ))}
        </g>
      )}
      {layout === "dune" && (
        <>
          <circle
            cx="158"
            cy="87"
            r="70"
            stroke="currentColor"
            strokeDasharray="1 4"
            strokeWidth="9"
          />
          <circle cx="158" cy="87" r="55" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="1.5" fill="var(--surface)">
            <path d="M0 98Q55 56 158 111T320 92V180H0Z" />
            <path d="M0 129C95 191 199 30 320 106V180H0Z" />
            <path d="M0 122C126 70 212 185 320 131V180H0Z" />
          </g>
          <path
            d="M0 140Q59 109 166 146T320 137V180H0Z"
            fill="currentColor"
            opacity=".34"
          />
        </>
      )}
    </svg>
  );
});
