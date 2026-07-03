export type WorkspaceUrlError = 'empty' | 'invalid' | 'unsupported_scheme' | 'https_required';

export type WorkspaceUrlResult =
  | { ok: true; url: string; originPattern: string }
  | { ok: false; reason: WorkspaceUrlError };

export function parseWorkspaceUrl(input: string): WorkspaceUrlResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, reason: 'empty' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: parsed.protocol === 'http:' ? 'https_required' : 'unsupported_scheme' };
  }

  const path = parsed.pathname.replace(/\/+$/, '');
  const url = `${parsed.origin}${path}`;

  return { ok: true, url, originPattern: `${parsed.origin}/*` };
}

export function workspaceUrlErrorKey(reason: WorkspaceUrlError): string {
  const keys: Record<WorkspaceUrlError, string> = {
    empty: 'options.invalidUrlEmpty',
    invalid: 'options.invalidUrl',
    unsupported_scheme: 'options.unsupportedUrlScheme',
    https_required: 'options.httpsRequired',
  };
  return keys[reason];
}
