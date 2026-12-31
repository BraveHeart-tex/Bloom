import { DraftDay } from "./draft-day.tsx";

export function FourAcrossSymptoms() {
  return (
    <DraftDay
      symptoms={{
        "cramps-pain": "severe",
        "lower-back-pain": "moderate",
        "leg-pain": "mild",
        headache: "unspecified",
      }}
      tapped="lower-back-pain"
      startsAt="symptoms"
    />
  );
}
