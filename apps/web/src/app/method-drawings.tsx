import type { ProtectionMethod } from "@bloom/domain";
import type { ReactNode } from "react";

export const methodDrawings: Record<
  ProtectionMethod,
  { readonly label: string; readonly drawing: ReactNode }
> = {
  condom: {
    label: "Condom",
    drawing: (
      <>
        <rect
          x="4"
          y="4"
          width="16"
          height="16"
          rx="4.8"
          fill="currentColor"
          fillOpacity=".22"
        />
        <circle cx="12" cy="12" r="3.8" />
        <circle
          cx="12"
          cy="12"
          r="1.5"
          fill="currentColor"
          stroke="none"
          fillOpacity=".45"
        />
      </>
    ),
  },
  "internal-condom": {
    label: "Internal condom",
    drawing: (
      <>
        <path
          d="M6.5 6.5C6.5 14 8.5 19.5 12 19.5S17.5 14 17.5 6.5"
          fill="currentColor"
          fillOpacity=".22"
        />
        <ellipse cx="12" cy="6.3" rx="6" ry="2.3" />
        <ellipse cx="12" cy="16" rx="2.6" ry="1.1" />
      </>
    ),
  },
  "dental-dam": {
    label: "Dental dam",
    drawing: (
      <>
        <path
          d="M5 4.5h14v10.8L14.5 20H5Z"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path d="M19 15.3h-3a1.5 1.5 0 0 0-1.5 1.5V20" />
      </>
    ),
  },
  "diaphragm-or-cap": {
    label: "Diaphragm or cap",
    drawing: (
      <>
        <path
          d="M4.2 15.5C4.2 10.6 7.7 7 12 7s7.8 3.6 7.8 8.5Z"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path d="M3 15.5h18" strokeWidth="2.4" />
      </>
    ),
  },
  "contraceptive-pill": {
    label: "Contraceptive pill",
    drawing: (
      <>
        <rect
          x="3.5"
          y="5"
          width="17"
          height="14"
          rx="4"
          fill="currentColor"
          fillOpacity=".22"
        />
        <circle
          cx="8"
          cy="10"
          r="1.55"
          fill="currentColor"
          stroke="none"
          fillOpacity=".35"
        />
        <circle
          cx="12"
          cy="10"
          r="1.55"
          fill="currentColor"
          stroke="none"
          fillOpacity=".35"
        />
        <circle cx="16" cy="10" r="1.55" fill="currentColor" stroke="none" />
        <circle cx="8" cy="14.5" r="1.55" fill="currentColor" stroke="none" />
        <circle cx="12" cy="14.5" r="1.55" fill="currentColor" stroke="none" />
        <circle cx="16" cy="14.5" r="1.55" fill="currentColor" stroke="none" />
      </>
    ),
  },
  patch: {
    label: "Patch",
    drawing: (
      <>
        <rect
          x="4.5"
          y="4.5"
          width="15"
          height="15"
          rx="4"
          fill="currentColor"
          fillOpacity=".22"
        />
        <rect
          x="8.5"
          y="8.5"
          width="7"
          height="7"
          rx="1.8"
          fill="currentColor"
          stroke="none"
          fillOpacity=".45"
        />
      </>
    ),
  },
  "vaginal-ring": {
    label: "Vaginal ring",
    drawing: (
      <>
        <path
          fillRule="evenodd"
          d="M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3.6a3.9 3.9 0 1 0 0 7.8 3.9 3.9 0 0 0 0-7.8Z"
          fill="currentColor"
          fillOpacity=".22"
        />
      </>
    ),
  },
  injection: {
    label: "Injection",
    drawing: (
      <>
        <g transform="rotate(45 12 12)">
          <rect
            x="9"
            y="6.5"
            width="6"
            height="9.5"
            rx="1.8"
            fill="currentColor"
            fillOpacity=".22"
          />
          <path d="M12 6.5V3.4M9.6 3.2h4.8M12 16v5M9 9.6h2.2M9 12.4h2.2" />
        </g>
      </>
    ),
  },
  implant: {
    label: "Implant",
    drawing: (
      <>
        <path
          d="M2.5 8.5h14a3.5 3.5 0 0 1 3.5 3.5 3.5 3.5 0 0 1-3.5 3.5h-14"
          fill="currentColor"
          fillOpacity=".22"
        />
        <rect
          x="8"
          y="11"
          width="8"
          height="2"
          rx="1"
          fill="currentColor"
          stroke="none"
        />
      </>
    ),
  },
  "hormonal-iud": {
    label: "Hormonal IUD",
    drawing: (
      <>
        <path d="M5.5 6.5c2 1.5 4.2 2.1 6.5 2.1s4.5-.6 6.5-2.1" />
        <path d="M12 8.6v9" />
        <circle cx="5.5" cy="6.5" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="18.5" cy="6.5" r="1.3" fill="currentColor" stroke="none" />
        <circle
          cx="12"
          cy="19.2"
          r="1.7"
          fill="currentColor"
          fillOpacity=".22"
        />
        <rect
          x="10.7"
          y="10.2"
          width="2.6"
          height="5"
          rx="1.3"
          fill="currentColor"
          stroke="none"
          fillOpacity=".45"
        />
      </>
    ),
  },
  "copper-iud": {
    label: "Copper IUD",
    drawing: (
      <>
        <path d="M5.5 6.5c2 1.5 4.2 2.1 6.5 2.1s4.5-.6 6.5-2.1" />
        <path d="M12 8.6v9" />
        <circle cx="5.5" cy="6.5" r="1.3" fill="currentColor" stroke="none" />
        <circle cx="18.5" cy="6.5" r="1.3" fill="currentColor" stroke="none" />
        <circle
          cx="12"
          cy="19.2"
          r="1.7"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path d="M10.3 10.8h3.4M10.3 13h3.4M10.3 15.2h3.4" />
      </>
    ),
  },
  sterilization: {
    label: "Sterilization (self or partner)",
    drawing: (
      <>
        <path
          d="M2.5 9.8h6.2a2.2 2.2 0 0 1 0 4.4H2.5"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path
          d="M21.5 9.8h-6.2a2.2 2.2 0 0 0 0 4.4h6.2"
          fill="currentColor"
          fillOpacity=".22"
        />
        <rect
          x="11"
          y="7"
          width="2"
          height="10"
          rx="1"
          fill="currentColor"
          stroke="none"
        />
      </>
    ),
  },
  "fertility-awareness-method": {
    label: "Fertility awareness method",
    drawing: (
      <>
        <rect
          x="2.8"
          y="5.5"
          width="12.4"
          height="13"
          rx="3"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path d="M2.8 10h12.4M6.6 3.8v3.2M11.4 3.8v3.2" />
        <path
          d="M19 4a1.8 1.8 0 0 1 1.8 1.8v8.3a3.2 3.2 0 1 1-3.6 0V5.8A1.8 1.8 0 0 1 19 4Z"
          fill="currentColor"
          fillOpacity=".22"
        />
        <circle cx="19" cy="16.8" r="1.4" fill="currentColor" stroke="none" />
      </>
    ),
  },
  withdrawal: {
    label: "Withdrawal",
    drawing: (
      <>
        <rect
          x="3"
          y="5"
          width="9"
          height="14"
          rx="3.5"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path d="M9 12h11.5M17.2 8.7l3.3 3.3-3.3 3.3" />
      </>
    ),
  },
  "emergency-contraception": {
    label: "Emergency contraception",
    drawing: (
      <>
        <circle
          cx="9.5"
          cy="9.5"
          r="6.2"
          fill="currentColor"
          fillOpacity=".22"
        />
        <path d="M5.2 13.8l8.6-8.6" />
        <circle cx="16.8" cy="16.8" r="4.6" className="fill-card" />
        <path d="M16.8 14.8v2.2l1.4 1" />
      </>
    ),
  },
  other: {
    label: "Other",
    drawing: (
      <>
        <circle cx="12" cy="12" r="8.6" fill="currentColor" fillOpacity=".22" />
        <circle cx="8.3" cy="12" r="1.2" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        <circle cx="15.7" cy="12" r="1.2" fill="currentColor" stroke="none" />
      </>
    ),
  },
  "no-method-used": {
    label: "No method used",
    drawing: (
      <>
        <circle cx="12" cy="12" r="8.4" fill="currentColor" fillOpacity=".22" />
        <path d="M6.4 17.6 17.6 6.4" />
      </>
    ),
  },
};
