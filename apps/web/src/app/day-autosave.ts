import {
  type CalendarDate,
  type DailyObservation,
  type Discharge,
  dischargeDescriptors,
  moodValues,
} from "@bloom/domain";
import type { AccountSession, DayObservation } from "../local";

export type Mood = (typeof moodValues)[number];

type Recorded = Pick<
  DailyObservation,
  "flow" | "spotting" | "energy" | "discharge"
> &
  NonNullable<DailyObservation["symptoms"]> &
  Partial<Record<Mood, true>>;

export type Answers = {
  readonly [Key in keyof Recorded]?: Recorded[Key] | undefined;
};
export type AnswerKey = keyof Answers;

type SingleAnswerKey = Exclude<AnswerKey, "discharge">;
type DischargeValue = Discharge[number];

interface DischargeEdit {
  readonly value: DischargeValue;
  readonly isPressed: boolean;
}

type Draft = {
  readonly hasFailed: boolean;
} & (
  | {
      readonly key: SingleAnswerKey;
      readonly value: Answers[SingleAnswerKey];
    }
  | { readonly key: "discharge"; readonly edits: readonly DischargeEdit[] }
);

type Undo = Parameters<AccountSession["undoObservationChange"]>[0];

interface SavedChange {
  readonly undo: Undo;
  readonly key: AnswerKey;
  readonly before: Answers;
  readonly after: Answers;
}

export interface DayLog {
  readonly recorded: Answers;
  readonly answers: Answers;
  readonly failed: readonly AnswerKey[];
  readonly status: "saving" | "saved" | "not-saved" | "undone" | undefined;
  readonly change: SavedChange | undefined;
  readonly undoProblem: "changed" | "storage-failed" | undefined;
}

export type DayAutosave = ReturnType<typeof dayAutosave>;

const answersOf = ({
  flow,
  spotting,
  symptoms,
  mood = [],
  energy,
  discharge,
}: Partial<DailyObservation> = {}): Answers => ({
  flow,
  spotting,
  ...symptoms,
  ...Object.fromEntries(mood.map((value) => [value, true])),
  energy,
  discharge,
});

const isMood = (key: AnswerKey): key is Mood =>
  (moodValues as readonly string[]).includes(key);

export const unsavedAnswer = <Key extends AnswerKey>(
  { answers, recorded, failed }: DayLog,
  key: Key,
): Answers[Key] =>
  failed.includes(key) ? (answers[key] ?? recorded[key]) : undefined;

function editDischarge(
  discharge: Discharge | undefined,
  { value, isPressed }: DischargeEdit,
): Discharge | undefined {
  const recorded: readonly DischargeValue[] = discharge ?? [];
  if (!isPressed && !recorded.includes(value)) return discharge;
  if (isPressed && value === "none-noticed") return ["none-noticed"];
  if (isPressed && value === "not-sure") return ["not-sure"];

  const textures = dischargeDescriptors.filter((texture) =>
    texture === value ? isPressed : recorded.includes(texture),
  );
  return textures.length > 0 ? textures : undefined;
}

const draftValue = (draft: Draft, recorded: Answers): Answers[AnswerKey] =>
  draft.key === "discharge"
    ? draft.edits.reduce(editDischarge, recorded.discharge)
    : draft.value;

function changeOf(
  key: AnswerKey,
  value: Answers[AnswerKey],
  observation: Partial<DailyObservation> = {},
) {
  if (
    key === "flow" ||
    key === "spotting" ||
    key === "energy" ||
    key === "discharge"
  )
    return { field: key, value };
  if (isMood(key)) {
    const mood = moodValues.filter((other) =>
      other === key ? value : observation.mood?.includes(other),
    );
    return {
      field: "mood",
      value: mood.length > 0 ? mood : undefined,
    } as const;
  }
  const symptoms = { ...observation.symptoms, [key]: value };
  const isAnyPresent = Object.values<unknown>(symptoms).some(
    (intensity) => intensity !== undefined,
  );
  return {
    field: "symptoms",
    value: isAnyPresent ? symptoms : undefined,
  } as const;
}

export function dayAutosave(account: AccountSession, date: CalendarDate) {
  const drafts = new Map<AnswerKey, Draft>();
  let stored: DayObservation | undefined;
  let log: DayLog | "storage-failed" | undefined;
  let isSaving = false;
  let outcome: DayLog["status"];
  let change: SavedChange | undefined;
  let undoProblem: DayLog["undoProblem"];
  let notify: () => void = () => undefined;

  function publish() {
    const recorded = answersOf(stored?.observation);
    const failed = [...drafts.keys()].filter(
      (key) => drafts.get(key)?.hasFailed,
    );
    log = {
      recorded,
      answers: {
        ...recorded,
        ...Object.fromEntries(
          [...drafts.values()].map((draft) => [
            draft.key,
            draftValue(draft, recorded),
          ]),
        ),
      },
      failed,
      status:
        failed.length < drafts.size
          ? "saving"
          : failed.length > 0
            ? "not-saved"
            : outcome,
      change: drafts.size === 0 && outcome === "saved" ? change : undefined,
      undoProblem,
    };
    notify();
  }

  function write(key: AnswerKey, value: Answers[AnswerKey]) {
    const { observation } = stored ?? {};
    const edit = { date, expectedRevision: observation?.revision };
    const { field, value: next } = changeOf(key, value, observation);
    return next === undefined
      ? account.clearObservationField({ ...edit, field })
      : account.setObservationField({
          ...edit,
          field,
          value: next,
        } as Parameters<AccountSession["setObservationField"]>[0]);
  }

  async function save() {
    publish();
    if (isSaving) return;
    isSaving = true;
    for (;;) {
      const next = [...drafts].find(([, { hasFailed }]) => !hasFailed);
      if (!next) break;
      const [key, draft] = next;
      const value = draftValue(draft, answersOf(stored?.observation));
      const result = await write(key, value);
      const isCommitted = result.kind === "committed";
      if (isCommitted) {
        const { observation, undo } = result.value;
        outcome = "saved";
        change = {
          undo,
          key,
          before: answersOf(undo.before),
          after: answersOf(observation),
        };
        if (!stored || stored.dataRevision <= result.dataRevision)
          stored = { dataRevision: result.dataRevision, observation };
      }
      const latest = drafts.get(key);
      if (latest === draft) {
        drafts.delete(key);
        const recorded = answersOf(stored?.observation);
        const isWithdrawn =
          result.kind === "storage-failed" &&
          String(draftValue(draft, recorded)) === String(recorded[key]);
        if (isWithdrawn) outcome = undefined;
        else if (!isCommitted) drafts.set(key, { ...draft, hasFailed: true });
      } else if (
        isCommitted &&
        draft.key === "discharge" &&
        latest?.key === "discharge"
      ) {
        const pendingEdits = latest.edits.slice(draft.edits.length);
        drafts.set(key, { ...latest, edits: pendingEdits });
      }
      publish();
    }
    isSaving = false;
  }

  async function undo() {
    if (!change || isSaving || drafts.size > 0) return;
    isSaving = true;
    outcome = "saving";
    undoProblem = undefined;
    publish();
    const result = await account.undoObservationChange(change.undo);
    outcome = undefined;
    switch (result.kind) {
      case "committed":
        outcome = "undone";
        if (!stored || stored.dataRevision <= result.dataRevision)
          stored = {
            dataRevision: result.dataRevision,
            observation: result.value,
          };
        break;
      case "conflict":
        undoProblem = "changed";
        break;
      case "storage-failed":
      case "invalid":
      case "resolution-required":
        undoProblem = "storage-failed";
        break;
      case "fenced":
        break;
    }
    if (undoProblem !== "storage-failed") change = undefined;
    isSaving = false;
    if (drafts.size > 0) {
      undoProblem = undefined;
      await save();
    } else {
      publish();
    }
  }

  return {
    read: () => log,
    isRunning: () => isSaving,
    undo,
    endUndo: () => {
      outcome = undefined;
      change = undefined;
      undoProblem = undefined;
      publish();
    },
    dismissUndoProblem: () => {
      undoProblem = undefined;
      publish();
    },
    subscribe: (listener: () => void) => {
      notify = listener;
      return account.observeObservation(date, (result) => {
        if (result.kind === "read") {
          if (stored && result.value.dataRevision < stored.dataRevision) return;
          stored = result.value;
          publish();
        } else if (result.kind === "storage-failed" && !stored) {
          log = "storage-failed";
          listener();
        }
      });
    },
    choose: <Key extends SingleAnswerKey>(key: Key, value: Answers[Key]) => {
      undoProblem = undefined;
      drafts.set(key, { key, value, hasFailed: false });
      void save();
    },
    chooseDischarge: (value: DischargeValue, isPressed: boolean) => {
      undoProblem = undefined;
      const previous = drafts.get("discharge");
      const edits = previous?.key === "discharge" ? previous.edits : [];
      drafts.set("discharge", {
        key: "discharge",
        edits: [...edits, { value, isPressed }],
        hasFailed: false,
      });
      void save();
    },
    retry: () => {
      for (const [key, draft] of drafts)
        drafts.set(key, { ...draft, hasFailed: false });
      void save();
    },
  };
}
