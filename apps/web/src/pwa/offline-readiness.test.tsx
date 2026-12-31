import { expect, onTestFinished, test, vi } from "vitest";
import { offlineReadiness } from "./offline-readiness.ts";

class FakeWorker extends EventTarget {
  state: ServiceWorkerState = "installing";
  readonly asked: unknown[] = [];
  readonly answers: ((isComplete: boolean) => void)[] = [];
  postMessage(message: unknown, [port]: readonly MessagePort[]) {
    this.asked.push(message);
    this.answers.push((isComplete) => port?.postMessage(isComplete));
  }
  become(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

function device({ controller }: { controller?: FakeWorker } = {}) {
  const registration = {
    installing: null as FakeWorker | null,
    active: controller ?? null,
    update: () => Promise.resolve(),
  };
  const register = vi.fn(() => Promise.resolve(registration));
  const workers = Object.assign(new EventTarget(), {
    controller: controller ?? null,
    register,
  });
  const readiness = offlineReadiness(
    workers as unknown as ServiceWorkerContainer,
  );
  const reached = (state: string) =>
    new Promise<void>((resolve) => {
      const stop = readiness.subscribe(() => {
        if (readiness.current() !== state) return;
        stop();
        resolve();
      });
      onTestFinished(stop);
    });
  const control = (worker: FakeWorker | null) => {
    workers.controller = worker;
    workers.dispatchEvent(new Event("controllerchange"));
  };
  return { readiness, registration, register, reached, control };
}

function controlled() {
  const worker = new FakeWorker();
  worker.state = "activated";
  return { worker, ...device({ controller: worker }) };
}

test("a first install is being prepared until its worker controls the page with every asset", async () => {
  const { readiness, registration, reached, control } = device();
  const worker = new FakeWorker();
  registration.installing = worker;
  expect(readiness.current()).toBe("not-yet");
  await readiness.prepare();
  expect(readiness.current()).toBe("preparing");

  worker.become("installed");
  worker.become("activating");
  control(worker);
  expect(readiness.current()).toBe("preparing");
  const ready = reached("ready");
  worker.answers[0]?.(true);
  await ready;
});

test("incomplete precaching has failed, and trying again prepares anew", async () => {
  const { readiness, registration, register } = device();
  const worker = new FakeWorker();
  registration.installing = worker;
  await readiness.prepare();
  worker.become("redundant");
  expect(readiness.current()).toBe("failed");

  registration.installing = new FakeWorker();
  readiness.tryAgain();
  expect(readiness.current()).toBe("preparing");
  expect(register).toHaveBeenCalledTimes(2);
});

test("a worker that cannot be downloaded has failed", async () => {
  const { readiness, register } = device();
  register.mockRejectedValue(new TypeError("offline"));
  await readiness.prepare();
  expect(readiness.current()).toBe("failed");
});

test("an active worker that does not control this page is not ready yet", async () => {
  const { readiness, registration } = device();
  registration.active = new FakeWorker();
  registration.active.state = "activated";
  await readiness.prepare();
  expect(readiness.current()).toBe("not-yet");
});

test("a missing asset has failed, and trying again asks the worker to restore it", async () => {
  const { worker, readiness, reached } = controlled();
  const failed = reached("failed");
  void readiness.prepare();
  worker.answers[0]?.(false);
  await failed;

  readiness.tryAgain();
  expect(readiness.current()).toBe("preparing");
  expect(worker.asked).toEqual(["check-assets", "restore-assets"]);
  const ready = reached("ready");
  worker.answers[1]?.(true);
  await ready;
});

test("a resume during a restore asks for it again, because a suspended worker never answers", async () => {
  const { worker, readiness, reached } = controlled();
  readiness.tryAgain();
  void readiness.prepare();
  expect(worker.asked).toEqual(["restore-assets", "restore-assets"]);
  const ready = reached("ready");
  worker.answers[1]?.(true);
  await ready;
});

test("losing control ends readiness, and a late answer does not bring it back", async () => {
  const { worker, readiness, reached, control } = controlled();
  const ready = reached("ready");
  void readiness.prepare();
  worker.answers[0]?.(true);
  await ready;

  void readiness.prepare();
  control(null);
  expect(readiness.current()).toBe("not-yet");
  const { port1, port2 } = new MessageChannel();
  const delivered = new Promise((resolve) => {
    port1.onmessage = resolve;
  });
  worker.answers[1]?.(true);
  port2.postMessage(true);
  await delivered;
  port1.close();
  expect(readiness.current()).toBe("not-yet");
});

test("each check registers the worker past the HTTP cache and asks for an update, which may fail offline", async () => {
  const { readiness, registration, register } = controlled();
  const update = vi.fn(() => Promise.reject(new TypeError("offline")));
  registration.update = update;
  await readiness.prepare();
  await readiness.prepare();
  expect(register).toHaveBeenCalledWith("/service-worker.js", {
    updateViaCache: "none",
  });
  expect(update).toHaveBeenCalledTimes(2);
  expect(readiness.current()).toBe("not-yet");
});
