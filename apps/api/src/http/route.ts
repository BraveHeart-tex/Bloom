import type {
  ApiErrorCode,
  RequestSchema,
  SignInFailure,
} from "@bloom/contracts";
import { withSecurityHeaders } from "../security-headers";
import { clearCookie, signInCookie } from "./cookies";

export type Reply = { cookies?: string[] } & (
  { json: object } | { redirect: string }
);

export interface Call {
  request: Request;
  env: Cloudflare.Env;
}

type Operation = (request: Request, env: Cloudflare.Env) => Promise<Response>;

const statuses: Record<ApiErrorCode, number> = {
  "invalid-request": 400,
  "forbidden-origin": 403,
  "not-found": 404,
  "too-large": 413,
  "unsupported-media-type": 415,
  "rate-limited": 429,
  internal: 500,
};

const maxBodyBytes = 16_384;

class RequestError extends Error {
  readonly code: ApiErrorCode;
  constructor(code: ApiErrorCode) {
    super(code);
    this.code = code;
  }
}

export class SignInRefused extends Error {}

function respond(reply: Reply, status = 200): Response {
  const response =
    "json" in reply
      ? Response.json(reply.json, { status })
      : new Response(null, {
          status: 303,
          headers: { Location: reply.redirect },
        });
  for (const cookie of reply.cookies ?? []) {
    response.headers.append("Set-Cookie", cookie);
  }
  return withSecurityHeaders(response, { noStore: true });
}

function jsonFailure(error: unknown): Response {
  const code = error instanceof RequestError ? error.code : "internal";
  return respond({ json: { error: code } }, statuses[code]);
}

function navigationFailure(error: unknown): Response {
  const outcome: SignInFailure =
    error instanceof SignInRefused ? "refused" : "failed";
  return respond({
    redirect: `/?sign-in=${outcome}`,
    cookies: [clearCookie(signInCookie)],
  });
}

async function limitRate(request: Request, env: Cloudflare.Env) {
  const client = request.headers.get("cf-connecting-ip") ?? "unknown";
  const { success } = await env.RATE_LIMITER.limit({
    key: `${client} ${new URL(request.url).pathname}`,
  });
  if (!success) throw new RequestError("rate-limited");
}

function readQuery(request: Request): unknown {
  const params = [...new URL(request.url).searchParams];
  const query = new Map(params);
  if (query.size !== params.length) throw new RequestError("invalid-request");
  return Object.fromEntries(query);
}

async function readBody(request: Request): Promise<string> {
  if (request.body === null) return "";
  const body: AsyncIterable<Uint8Array> = request.body;
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > maxBodyBytes) throw new RequestError("too-large");
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

async function readJson(request: Request): Promise<unknown> {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    throw new RequestError("forbidden-origin");
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(contentType)) {
    throw new RequestError("unsupported-media-type");
  }
  const body = await readBody(request);
  try {
    return JSON.parse(body);
  } catch {
    throw new RequestError("invalid-request");
  }
}

export function route<Input>(
  schema: RequestSchema<Input>,
  handler: (input: Input, call: Call) => Promise<Reply>,
): Operation {
  return async (request, env) => {
    const isNavigation = request.method === "GET";
    try {
      await limitRate(request, env);
      const input = schema.safeParse(
        isNavigation ? readQuery(request) : await readJson(request),
      );
      if (!input.success) throw new RequestError("invalid-request");
      return respond(await handler(input.data, { request, env }));
    } catch (error) {
      return isNavigation ? navigationFailure(error) : jsonFailure(error);
    }
  };
}

export function serve(operations: ReadonlyMap<string, Operation>): Operation {
  return async (request, env) => {
    const { pathname } = new URL(request.url);
    const operation = operations.get(`${request.method} ${pathname}`);
    return operation === undefined
      ? jsonFailure(new RequestError("not-found"))
      : operation(request, env);
  };
}
