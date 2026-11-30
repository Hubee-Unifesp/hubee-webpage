export const REDIRECT_PARAM = "redirect";

const AUTH_PATHS = ["/login", "/cadastro"];

export function safeRedirectPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return null;
  }

  const pathname = value.split(/[?#]/, 1)[0];
  if (AUTH_PATHS.includes(pathname)) return null;

  return value;
}

export function withRedirect(path: string, redirect: string | null | undefined): string {
  const target = safeRedirectPath(redirect);
  if (!target) return path;

  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${REDIRECT_PARAM}=${encodeURIComponent(target)}`;
}
