import { cn } from "cn";
import { useLayoutEffect, useState } from "react";
import { easingOf } from "./springs.ts";
import {
  isInstant,
  resetTuning,
  type Setting,
  settingNames,
  settings,
  springOf,
  tune,
  useTuning,
  valueOf,
} from "./tuning.ts";
import "./motion.css";

const groups = [...new Set(settingNames.map((name) => settings[name].group))];

const shared: Record<string, Setting> = {
  open: "Sheet: open",
  close: "Sheet: close",
  alert: "Alert: enter",
  control: "Control: settle",
};

function useSharedCurves() {
  const tuning = useTuning();
  useLayoutEffect(() => {
    const { style, dataset } = document.documentElement;
    dataset.motionLab = isInstant() ? "instant" : "on";
    for (const [name, setting] of Object.entries(shared)) {
      const bounce = name === "control" ? valueOf("Control: bounce") / 100 : 0;
      const { easing, seconds } = easingOf(springOf(setting, bounce));
      style.setProperty(`--lab-${name}`, easing);
      style.setProperty(`--lab-${name}-time`, `${String(seconds)}s`);
    }
  }, [tuning]);
  return tuning;
}

const shownValue = (name: Setting, value: number) => {
  const { step, unit } = settings[name];
  return `${step < 0.1 ? value.toFixed(2) : String(value)} ${unit}`;
};

const chip =
  "flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-extrabold";

function Choice({
  name,
  isOn,
  onPress,
}: {
  readonly name: string;
  readonly isOn: boolean;
  readonly onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      className={cn(
        chip,
        isOn ? "bg-primary text-primary-foreground" : "bg-secondary",
      )}
      onClick={onPress}
    >
      {name}
    </button>
  );
}

function Stepper({
  name,
  value,
}: {
  readonly name: Setting;
  readonly value: number;
}) {
  const { step } = settings[name];
  const turn = (by: number) => () => {
    const next = Math.max(0, Number((value + by).toFixed(2)));
    tune({
      values: {
        ...Object.fromEntries(
          settingNames.map((other) => [other, valueOf(other)]),
        ),
        [name]: next,
      } as Record<Setting, number>,
    });
  };
  return (
    <div className="flex items-center gap-1">
      <span className="flex-1 text-sm font-bold">{name}</span>
      <button
        type="button"
        className={chip}
        aria-label={`Less, ${name}`}
        onClick={turn(-step)}
      >
        −
      </button>
      <output className="w-16 text-center text-sm font-black tabular-nums">
        {shownValue(name, value)}
      </output>
      <button
        type="button"
        className={chip}
        aria-label={`More, ${name}`}
        onClick={turn(step)}
      >
        +
      </button>
    </div>
  );
}

export function Tuner() {
  const { values, isSlow, isInstant: isOff, lastBack } = useSharedCurves();
  const [isOpen, setIsOpen] = useState(false);
  const [group, setGroup] = useState<string>("Tabs");
  if (!isOpen)
    return (
      <button
        type="button"
        className={cn(
          chip,
          "fixed right-3 bottom-[calc(var(--tab-bar-gap)+4.5rem)] z-50 bg-foreground text-card",
        )}
        onClick={() => {
          setIsOpen(true);
        }}
      >
        Tune
      </button>
    );
  return (
    <section
      aria-label="Tune the motion"
      className="fixed inset-x-3 top-(--header-gap) z-50 mx-auto flex max-w-md flex-col gap-2 rounded-2xl bg-card p-3 text-card-foreground shadow-floating"
    >
      <div className="flex flex-wrap gap-1">
        {groups.map((name) => (
          <Choice
            key={name}
            name={name}
            isOn={name === group}
            onPress={() => {
              setGroup(name);
            }}
          />
        ))}
      </div>
      {settingNames
        .filter((name) => settings[name].group === group)
        .map((name) => (
          <Stepper key={name} name={name} value={values[name]} />
        ))}
      <p className="text-xs font-bold text-muted-foreground">{lastBack}</p>
      <div className="flex flex-wrap gap-1">
        <Choice
          name="Slow"
          isOn={isSlow}
          onPress={() => {
            tune({ isSlow: !isSlow });
          }}
        />
        <Choice
          name="Reduced motion"
          isOn={isOff}
          onPress={() => {
            tune({ isInstant: !isOff });
          }}
        />
        <Choice name="Reset" isOn={false} onPress={resetTuning} />
        <Choice
          name="Close"
          isOn={false}
          onPress={() => {
            setIsOpen(false);
          }}
        />
      </div>
    </section>
  );
}
