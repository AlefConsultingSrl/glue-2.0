export const studioSessionMessageType = "alta-glue-session";

export type StudioSessionTokens = {
  access_token: string;
  refresh_token: string;
};

export function studioOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function readLaunchSession(hash: string): StudioSessionTokens | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (!accessToken || !refreshToken) return null;
  return { access_token: accessToken, refresh_token: refreshToken };
}

export function readStudioSessionMessage(data: unknown): StudioSessionTokens | null {
  if (!data || typeof data !== "object" || !("type" in data) || data.type !== studioSessionMessageType) {
    return null;
  }
  if (!("accessToken" in data) || typeof data.accessToken !== "string" || data.accessToken.length === 0) {
    return null;
  }
  if (!("refreshToken" in data) || typeof data.refreshToken !== "string" || data.refreshToken.length === 0) {
    return null;
  }
  return { access_token: data.accessToken, refresh_token: data.refreshToken };
}

export function acceptStudioHandoff(input: {
  studioOrigin: string | null;
  opener: { postMessage: (message: unknown, targetOrigin: string) => void } | null;
  listen: (listener: (event: { origin: string; source: unknown; data: unknown }) => void) => void;
  setSession: (tokens: StudioSessionTokens) => void;
}): void {
  if (!input.studioOrigin || !input.opener) return;
  try {
    input.opener.postMessage({ type: "alta-glue-ready" }, input.studioOrigin);
  } catch {
    return;
  }
  input.listen((event) => {
    if (event.origin !== input.studioOrigin) return;
    const tokens = readStudioSessionMessage(event.data);
    if (!tokens) return;
    input.setSession(tokens);
  });
}
