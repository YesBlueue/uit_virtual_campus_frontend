"use client";

import { getSupabaseClient } from "@/lib/auth/supabase";

export type BackendErrorBody = {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  fieldErrors?: Record<string, string>;
};

export class ApiError extends Error {
  status: number;
  error?: string;
  path?: string;
  fieldErrors?: Record<string, string>;

  constructor(status: number, message: string, body?: BackendErrorBody) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.error = body?.error;
    this.path = body?.path;
    this.fieldErrors = body?.fieldErrors;
  }
}

type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: BodyInit | Record<string, unknown> | unknown[];
  accessToken?: string;
};

function getApiBaseUrl(): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl) {
    throw new Error("Missing required environment variable: NEXT_PUBLIC_API_BASE_URL");
  }
  return baseUrl.replace(/\/+$/, "");
}

function isJsonBody(body: ApiRequestOptions["body"]): body is Record<string, unknown> | unknown[] {
  return !!body && typeof body === "object" && !(body instanceof FormData) && !(body instanceof Blob);
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null;

  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorMessage(status: number, body: unknown): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as BackendErrorBody).message;
    if (message) return message;
  }
  return `Request failed with status ${status}`;
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { accessToken: explicitAccessToken, ...requestOptions } = options;
  let accessToken = explicitAccessToken;
  if (!accessToken) {
    const supabase = getSupabaseClient();
    const { data } = await supabase.auth.getSession();
    accessToken = data.session?.access_token;
  }

  // Guests have no session: the request goes out without a token, and the backend
  // answers public (read-only) endpoints and returns 401 for everything else.
  const headers = new Headers(requestOptions.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  let body = requestOptions.body;
  if (isJsonBody(body)) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...requestOptions,
    headers,
    body: body as BodyInit | null | undefined,
  });

  const parsed = await parseResponseBody(response);

  if (!response.ok) {
    const backendBody = parsed && typeof parsed === "object" ? (parsed as BackendErrorBody) : undefined;
    throw new ApiError(response.status, errorMessage(response.status, parsed), backendBody);
  }

  return parsed as T;
}

export async function publicApiFetch<T>(
  path: string,
  options: Omit<ApiRequestOptions, "accessToken"> = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  let body = options.body;
  if (isJsonBody(body)) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(body);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
    body: body as BodyInit | null | undefined,
  });
  const parsed = await parseResponseBody(response);

  if (!response.ok) {
    const backendBody = parsed && typeof parsed === "object" ? (parsed as BackendErrorBody) : undefined;
    throw new ApiError(response.status, errorMessage(response.status, parsed), backendBody);
  }

  return parsed as T;
}
