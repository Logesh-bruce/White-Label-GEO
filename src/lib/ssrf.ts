export type SsrfErrorCode =
  | "INVALID_URL"
  | "BLOCKED_PROTOCOL"
  | "BLOCKED_HOST"
  | "REDIRECT_LIMIT"
  | "RESPONSE_TOO_LARGE"
  | "FETCH_TIMEOUT"
  | "FETCH_ERROR";

export class SsrfError extends Error {
  public readonly code: SsrfErrorCode;

  constructor(code: SsrfErrorCode, message: string) {
    super(message);
    this.name = "SsrfError";
    this.code = code;
  }
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  headers?: Record<string, string>;
}

export interface SafeFetchResult {
  url: string;
  status: number;
  contentType: string;
  body: string;
  byteLength: number;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "0.0.0.0",
  "ip6-localhost",
  "ip6-loopback",
]);

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localdomain",
];

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (compatible; WhiteLabelGEOBot/1.0; +https://whitelabelgeo.dev)";

/**
 * Parses an IPv4 literal (dotted-decimal, or normalized decimal/octal/hex/short forms)
 * into an unsigned 32-bit integer, or returns null if not an IPv4 literal.
 */
function parseIpv4ToUint32(host: string): number | null {
  if (!host) return null;

  // Single-number form (e.g. "2130706433", "0x7f000001", "017700000001")
  if (/^(0x[0-9a-f]+|0[0-7]*|[1-9][0-9]*)$/i.test(host)) {
    const num = parseIntPart(host);
    if (num === null || num < 0 || num > 0xffffffff) return null;
    return num >>> 0;
  }

  const parts = host.split(".");
  if (parts.length < 2 || parts.length > 4) return null;

  const parsed: number[] = [];
  for (const part of parts) {
    const val = parseIntPart(part);
    if (val === null || val < 0) return null;
    parsed.push(val);
  }

  // Standard 4-part a.b.c.d
  if (parsed.length === 4) {
    if (parsed.some((n) => n > 255)) return null;
    return (
      ((parsed[0] << 24) |
        (parsed[1] << 16) |
        (parsed[2] << 8) |
        parsed[3]) >>>
      0
    );
  }

  // 3-part a.b.c (c is 16-bit)
  if (parsed.length === 3) {
    if (parsed[0] > 255 || parsed[1] > 255 || parsed[2] > 0xffff) return null;
    return ((parsed[0] << 24) | (parsed[1] << 16) | parsed[2]) >>> 0;
  }

  // 2-part a.b (b is 24-bit)
  if (parsed[0] > 255 || parsed[1] > 0xffffff) return null;
  return ((parsed[0] << 24) | parsed[1]) >>> 0;
}

function parseIntPart(part: string): number | null {
  if (!part) return null;
  if (/^0x[0-9a-f]+$/i.test(part)) {
    return Number.parseInt(part, 16);
  }
  if (/^0[0-7]+$/.test(part)) {
    return Number.parseInt(part, 8);
  }
  if (/^[0-9]+$/.test(part)) {
    return Number.parseInt(part, 10);
  }
  return null;
}

function isBlockedIpv4Uint32(ip: number): boolean {
  const b0 = (ip >>> 24) & 0xff;
  const b1 = (ip >>> 16) & 0xff;

  // 0.0.0.0/8 (current network)
  if (b0 === 0) return true;
  // 10.0.0.0/8 (RFC 1918)
  if (b0 === 10) return true;
  // 100.64.0.0/10 (CGNAT)
  if (b0 === 100 && b1 >= 64 && b1 <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (b0 === 127) return true;
  // 169.254.0.0/16 (link-local / cloud metadata)
  if (b0 === 169 && b1 === 254) return true;
  // 172.16.0.0/12 (RFC 1918)
  if (b0 === 172 && b1 >= 16 && b1 <= 31) return true;
  // 192.168.0.0/16 (RFC 1918)
  if (b0 === 192 && b1 === 168) return true;
  // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved/broadcast)
  if (b0 >= 224) return true;

  return false;
}

/**
 * Parses an IPv6 literal (with or without brackets / zone ID) into 16 bytes,
 * or returns null if not a valid IPv6 literal.
 */
function parseIpv6ToBytes(rawHost: string): Uint8Array | null {
  let host = rawHost.trim();
  if (host.startsWith("[") && host.endsWith("]")) {
    host = host.slice(1, -1);
  }
  // Strip zone ID (e.g. %eth0 or %25eth0)
  const zoneIdx = host.indexOf("%");
  if (zoneIdx !== -1) {
    host = host.slice(0, zoneIdx);
  }
  if (!host.includes(":")) return null;

  const doubleColonParts = host.split("::");
  if (doubleColonParts.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(":");
    const hextets: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (!token) return null;
      if (token.includes(".")) {
        // Embedded IPv4 must be the last token
        if (i !== tokens.length - 1) return null;
        const ipv4 = parseIpv4ToUint32(token);
        if (ipv4 === null) return null;
        hextets.push((ipv4 >>> 16) & 0xffff, ipv4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/i.test(token)) return null;
        hextets.push(Number.parseInt(token, 16));
      }
    }
    return hextets;
  };

  let allHextets: number[];
  if (doubleColonParts.length === 2) {
    const left = parseSide(doubleColonParts[0]);
    const right = parseSide(doubleColonParts[1]);
    if (!left || !right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    allHextets = [...left, ...new Array<number>(missing).fill(0), ...right];
  } else {
    const full = parseSide(host);
    if (!full || full.length !== 8) return null;
    allHextets = full;
  }

  const bytes = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    bytes[i * 2] = (allHextets[i] >>> 8) & 0xff;
    bytes[i * 2 + 1] = allHextets[i] & 0xff;
  }
  return bytes;
}

function isBlockedIpv6Bytes(bytes: Uint8Array): boolean {
  // :: (unspecified)
  let allZero = true;
  for (let i = 0; i < 16; i++) {
    if (bytes[i] !== 0) {
      allZero = false;
      break;
    }
  }
  if (allZero) return true;

  // ::1 (loopback)
  let isLoopback = bytes[15] === 1;
  for (let i = 0; i < 15; i++) {
    if (bytes[i] !== 0) {
      isLoopback = false;
      break;
    }
  }
  if (isLoopback) return true;

  // fc00::/7 (Unique Local Address)
  if ((bytes[0] & 0xfe) === 0xfc) return true;

  // fe80::/10 (Link-local)
  if (bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0x80) return true;

  // ff00::/8 (Multicast)
  if (bytes[0] === 0xff) return true;

  // 100::/64 (Discard-Only Address Block)
  if (
    bytes[0] === 0x01 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0 &&
    bytes[3] === 0 &&
    bytes[4] === 0 &&
    bytes[5] === 0 &&
    bytes[6] === 0 &&
    bytes[7] === 0
  ) {
    return true;
  }

  // 64:ff9b::/96 (NAT64) - check embedded IPv4 in last 4 bytes
  if (
    bytes[0] === 0x00 &&
    bytes[1] === 0x64 &&
    bytes[2] === 0xff &&
    bytes[3] === 0x9b &&
    bytes[4] === 0 &&
    bytes[5] === 0 &&
    bytes[6] === 0 &&
    bytes[7] === 0 &&
    bytes[8] === 0 &&
    bytes[9] === 0 &&
    bytes[10] === 0 &&
    bytes[11] === 0
  ) {
    const embeddedIpv4 =
      ((bytes[12] << 24) |
        (bytes[13] << 16) |
        (bytes[14] << 8) |
        bytes[15]) >>>
      0;
    if (isBlockedIpv4Uint32(embeddedIpv4)) return true;
  }

  // 2002::/16 (6to4) - check embedded IPv4 in bytes 2..5
  if (bytes[0] === 0x20 && bytes[1] === 0x02) {
    const embeddedIpv4 =
      ((bytes[2] << 24) |
        (bytes[3] << 16) |
        (bytes[4] << 8) |
        bytes[5]) >>>
      0;
    if (isBlockedIpv4Uint32(embeddedIpv4)) return true;
  }

  // ::/96 (Deprecated IPv4-compatible IPv6)
  let isIpv4Compat = true;
  for (let i = 0; i < 12; i++) {
    if (bytes[i] !== 0) {
      isIpv4Compat = false;
      break;
    }
  }
  if (isIpv4Compat) return true;

  // ::ffff:0:0/96 (IPv4-mapped IPv6)
  let isIpv4Mapped = bytes[10] === 0xff && bytes[11] === 0xff;
  for (let i = 0; i < 10; i++) {
    if (bytes[i] !== 0) {
      isIpv4Mapped = false;
      break;
    }
  }
  if (isIpv4Mapped) {
    const embeddedIpv4 =
      ((bytes[12] << 24) |
        (bytes[13] << 16) |
        (bytes[14] << 8) |
        bytes[15]) >>>
      0;
    return isBlockedIpv4Uint32(embeddedIpv4);
  }

  return false;
}

function isBlockedIpString(ip: string): boolean {
  const ipv4 = parseIpv4ToUint32(ip);
  if (ipv4 !== null) {
    return isBlockedIpv4Uint32(ipv4);
  }
  const ipv6 = parseIpv6ToBytes(ip);
  if (ipv6 !== null) {
    return isBlockedIpv6Bytes(ipv6);
  }
  return false;
}

function isIpLiteral(hostname: string): boolean {
  return (
    parseIpv4ToUint32(hostname) !== null || parseIpv6ToBytes(hostname) !== null
  );
}

/**
 * Prepends `https://` to bare domain inputs (e.g. `example.com`) while leaving
 * explicit schemes (`http://`, `https://`, `ftp://`, `javascript:`, etc.) intact
 * so `validateTargetUrl` can enforce protocol checks.
 */
export function normalizeHttpUrlInput(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Validates that a target URL is safe to fetch (HTTP/HTTPS only, no credentials,
 * no private/loopback/link-local/reserved IPs or internal hostnames, and DNS-checked
 * when `node:dns/promises` is available).
 */
export async function validateTargetUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new SsrfError("INVALID_URL", `Invalid URL: ${rawUrl}`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfError(
      "BLOCKED_PROTOCOL",
      `Blocked protocol "${parsed.protocol}". Only http: and https: are allowed.`
    );
  }

  if (parsed.username || parsed.password) {
    throw new SsrfError(
      "BLOCKED_HOST",
      "Credentials in URL are not allowed."
    );
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (!hostname) {
    throw new SsrfError("BLOCKED_HOST", "URL hostname is empty.");
  }

  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new SsrfError("BLOCKED_HOST", `Blocked hostname: ${hostname}`);
  }

  for (const suffix of BLOCKED_SUFFIXES) {
    if (hostname.endsWith(suffix)) {
      throw new SsrfError("BLOCKED_HOST", `Blocked internal hostname: ${hostname}`);
    }
  }

  if (isBlockedIpString(hostname)) {
    throw new SsrfError(
      "BLOCKED_HOST",
      `Blocked private or reserved IP address: ${hostname}`
    );
  }

  // Perform DNS resolution check if running in a Node-compatible runtime.
  if (!isIpLiteral(hostname)) {
    try {
      const dnsSpecifier = "node:dns/promises";
      const dns = (await import(
        /* webpackIgnore: true */ dnsSpecifier
      )) as typeof import("node:dns/promises");

      if (typeof dns.lookup === "function") {
        const records = await dns.lookup(hostname, { all: true });
        for (const record of records) {
          if (isBlockedIpString(record.address)) {
            throw new SsrfError(
              "BLOCKED_HOST",
              `Hostname "${hostname}" resolved to blocked IP address: ${record.address}`
            );
          }
        }
      }
    } catch (err) {
      if (err instanceof SsrfError) {
        throw err;
      }
      // Ignore if `node:dns/promises` is unavailable (e.g. Cloudflare Workers)
      // or if DNS resolution fails here (fetch will surface network errors).
    }
  }

  return parsed;
}

/**
 * Fetches a URL safely with SSRF validation on the initial URL and every redirect hop,
 * strict timeout enforcement, and streaming byte-limit protection.
 */
export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult> {
  const timeoutMs = Math.min(Math.max(options.timeoutMs ?? 5000, 100), 15000);
  const maxBytes = Math.min(
    Math.max(options.maxBytes ?? 2 * 1024 * 1024, 1024),
    5 * 1024 * 1024
  );
  const maxRedirects = Math.min(Math.max(options.maxRedirects ?? 5, 0), 10);

  let currentUrl = (await validateTargetUrl(rawUrl)).toString();
  let redirects = 0;

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    while (true) {
      let response: Response;
      try {
        response = await fetch(currentUrl, {
          method: "GET",
          redirect: "manual",
          signal: controller.signal,
          headers: {
            "User-Agent": DEFAULT_USER_AGENT,
            Accept:
              "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5",
            ...options.headers,
          },
        });
      } catch (err) {
        if (controller.signal.aborted) {
          throw new SsrfError(
            "FETCH_TIMEOUT",
            `Request timed out after ${timeoutMs}ms for ${currentUrl}`
          );
        }
        throw new SsrfError(
          "FETCH_ERROR",
          `Network error fetching ${currentUrl}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }

      if (REDIRECT_STATUSES.has(response.status)) {
        // Drain/cancel redirect body to free resources
        await response.body?.cancel().catch(() => undefined);

        const location = response.headers.get("location");
        if (!location) {
          throw new SsrfError(
            "FETCH_ERROR",
            `Redirect status ${response.status} without Location header from ${currentUrl}`
          );
        }

        redirects += 1;
        if (redirects > maxRedirects) {
          throw new SsrfError(
            "REDIRECT_LIMIT",
            `Exceeded maximum redirects (${maxRedirects}) starting from ${rawUrl}`
          );
        }

        let nextUrl: URL;
        try {
          nextUrl = new URL(location, currentUrl);
        } catch {
          throw new SsrfError(
            "INVALID_URL",
            `Invalid redirect Location "${location}" from ${currentUrl}`
          );
        }

        currentUrl = (await validateTargetUrl(nextUrl.toString())).toString();
        continue;
      }

      const contentLengthHeader = response.headers.get("content-length");
      if (contentLengthHeader) {
        const declaredLength = Number.parseInt(contentLengthHeader, 10);
        if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
          await response.body?.cancel().catch(() => undefined);
          throw new SsrfError(
            "RESPONSE_TOO_LARGE",
            `Response Content-Length (${declaredLength} bytes) exceeds limit of ${maxBytes} bytes.`
          );
        }
      }

      const contentType = response.headers.get("content-type") ?? "";
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      if (response.body) {
        const reader = response.body.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              totalBytes += value.byteLength;
              if (totalBytes > maxBytes) {
                await reader.cancel().catch(() => undefined);
                throw new SsrfError(
                  "RESPONSE_TOO_LARGE",
                  `Response exceeded max size of ${maxBytes} bytes.`
                );
              }
              chunks.push(value);
            }
          }
        } catch (err) {
          if (err instanceof SsrfError) throw err;
          if (controller.signal.aborted) {
            throw new SsrfError(
              "FETCH_TIMEOUT",
              `Stream read timed out after ${timeoutMs}ms for ${currentUrl}`
            );
          }
          throw new SsrfError(
            "FETCH_ERROR",
            `Error reading response stream from ${currentUrl}: ${
              err instanceof Error ? err.message : String(err)
            }`
          );
        }
      }

      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }

      const body = new TextDecoder("utf-8", { fatal: false }).decode(combined);

      return {
        url: currentUrl,
        status: response.status,
        contentType,
        body,
        byteLength: totalBytes,
      };
    }
  } finally {
    clearTimeout(timer);
  }
}
