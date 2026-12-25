import type { CalendarDate, DailyObservation } from "@bloom/domain";
import type { AccountSession, DayObservation } from "../local";

type Recorded = Pick<DailyObservation, "flow" | "spotting"> &
  NonNullable<DailyObservation["symptoms"]>;

export type Answers = {
  readonly [Key in keyof Recorded]?: Recorded[Key] | undefined;
};
export type AnswerKey = keyof Answers;

interface Draft {
  readonly value: Answers[AnswerKey];
  readonly hasFailed: boolean;
}

interface DayLog {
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
}: Partial<DailyObservation> = {}): Answers => ({
  flow,
  spotting,
  ...symptoms,
});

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
    const field = key === "flow" || key === "spotting" ? key : "symptoms";
    const symptoms = { ...observation?.symptoms, [key]: value };
    const next =
      field !== "symptoms"
        ? value
        : Object.values<unknown>(symptoms).some(
              (intensity) => intensity !== undefined,
            )
          ? symptoms
          : undefined;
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
          draft.value === answersOf(stored?.observation)[key];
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
