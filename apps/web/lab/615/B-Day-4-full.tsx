import { moodValues } from "@bloom/domain";
import { BuiltDay } from "./built-day.tsx";

export function FourAcrossFull() {
  return (
    <BuiltDay
      logged={{
        symptoms: {
          "cramps-pain": "severe",
          "lower-back-pain": "moderate",
          "leg-pain": "mild",
          headache: "severe",
          bloating: "moderate",
          "breast-tenderness": "mild",
        },
        mood: moodValues,
      }}
      startsAt="Symptoms"
    />
  );
}
