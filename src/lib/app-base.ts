export function glueViteBase(mode: string): string {
  return mode === "development" ? "/glue/" : "/";
}

export function glueRouterBasename(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/$/, "");
  return trimmed.length > 0 ? trimmed : "/";
}
