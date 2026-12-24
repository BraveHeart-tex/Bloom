import { errorReply, sessionStatusReply, signOutReply } from "@bloom/contracts";
import type {
  ApiErrorCode,
  ReplySchema,
  SessionStatus,
} from "@bloom/contracts";

export type ApiFailure =
  | { readonly kind: "rejected"; readonly code: ApiErrorCode }
  | { readonly kind: "unreachable" }
  | { readonly kind: "invalid-response" };

type ApiResult<T> =
  { readonly kind: "answered"; readonly value: T } | ApiFailure;

export interface ApiClient {
  readonly sessionStatus: () => Promise<ApiResult<SessionStatus>>;
  readonly signOut: () => Promise<ApiResult<{ state: "signed-out" }>>;
}

type Send = (path: string, init: RequestInit) => Promise<Response>;

export const signInPage = "/api/auth/start";

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function apiClient(send: Send = fetch): ApiClient {
  async function post<T>(
    path: string,
    schema: ReplySchema<T>,
  ): Promise<ApiResult<T>> {
    let ok: boolean;
    let text: string;
    try {
      const response = await send(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      ok = response.ok;
      text = await response.text();
    } catch {
      return { kind: "unreachable" };
    }
    const body = parseJson(text);
    if (!ok) {
      const failure = errorReply.safeParse(body);
      return failure.success
        ? { kind: "rejected", code: failure.data.error }
        : { kind: "invalid-response" };
    }
    const reply = schema.safeParse(body);
    return reply.success
      ? { kind: "answered", value: reply.data }
      : { kind: "invalid-response" };
  }

  return {
    sessionStatus: () => post("/api/session/status", sessionStatusReply),
    signOut: () => post("/api/session/sign-out", signOutReply),
  };
}
