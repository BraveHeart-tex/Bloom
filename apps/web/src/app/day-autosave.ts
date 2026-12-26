import {
  type CalendarDate,
  type DailyObservation,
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

interface Draft {
  readonly value: Answers[AnswerKey];
  readonly hasFailed: boolean;
}

export interface DayLog {
  readonly recorded: Answers;
  readonly answers: Answers;
  readonly failed: readonly AnswerKey[];
  readonly status: "saving" | "saved" | "not-saved" | undefined;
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

function changeOf(
  key: AnswerKey,
  value: Draft["value"],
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
  let hasSaved = false;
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
          [...drafts].map(([key, { value }]) => [key, value]),
        ),
      },
      failed,
      status:
        failed.length < drafts.size
          ? "saving"
          : failed.length > 0
            ? "not-saved"
            : hasSaved
              ? "saved"
              : undefined,
    };
    notify();
  }

  function write(key: AnswerKey, value: Draft["value"]) {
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
      const result = await write(key, draft.value);
      const isCommitted = result.kind === "committed";
      if (isCommitted) {
        hasSaved = true;
        stored = {
          dataRevision: result.dataRevision,
          observation: result.value.observation,
        };
      }
      if (drafts.get(key) === draft) {
        drafts.delete(key);
        const isWithdrawn =
          result.kind === "storage-failed" &&
          String(draft.value) === String(answersOf(stored?.observation)[key]);
        if (isWithdrawn) hasSaved = false;
        else if (!isCommitted) drafts.set(key, { ...draft, hasFailed: true });
      }
      publish();
    }
    isSaving = false;
  }

  return {
    read: () => log,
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
    choose: <Key extends AnswerKey>(key: Key, value: Answers[Key]) => {
      drafts.set(key, { value, hasFailed: false });
      void save();
    },
    retry: () => {
      for (const [key, { value }] of drafts)
        drafts.set(key, { value, hasFailed: false });
      void save();
    },
  };
}
