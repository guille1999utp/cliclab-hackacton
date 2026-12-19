/** Error del API con el mensaje en español que ya viene listo para mostrar. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const OFFLINE = "No pudimos conectarnos. Revisa tu internet e intenta otra vez.";

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": body instanceof Blob ? body.type || "application/octet-stream" : "application/json" },
      body: body === undefined || body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "OFFLINE", OFFLINE);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "UNKNOWN", data?.error?.message ?? OFFLINE);
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown = {}) => request<T>("POST", path, body),
  upload: <T>(path: string, file: Blob) => request<T>("POST", path, file),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  put: (path: string, body: unknown) => request<void>("PUT", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

export const errorText = (err: unknown) => (err instanceof Error ? err.message : OFFLINE);
