// Browser version names can identify a build only when the server has excluded
// names reused across distinct version codes (including nonpublic channels).
export function deviceStatus(version: string | undefined, latestCode: number, versions: { name: string; code: number }[]): "unknown" | "current" | "update" {
  const matches = versions.filter(item => item.name === version);
  const codes = new Set(matches.map(item => item.code));
  if (codes.size !== 1 || !Number.isSafeInteger(latestCode)) return "unknown";
  const code = matches[0].code;
  if (!Number.isSafeInteger(code) || code < 1) return "unknown";
  return code >= latestCode ? "current" : "update";
}
