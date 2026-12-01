// Checks for values that come from other people (room members, invite links) before the
// browser loads or connects to them.

const isPlexHost = (hostname) => hostname === 'plex.tv' || hostname.endsWith('.plex.tv');

// Plex avatars are served from plex.tv. Room members choose their own avatar URL, so showing
// any other URL would let a member log the IP address of everyone in the room.
export const safeAvatarUrl = (url) => {
  if (typeof url !== 'string') {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    return null;
  }

  return parsed.protocol === 'https:'
    && parsed.port === ''
    && parsed.username === ''
    && parsed.password === ''
    && isPlexHost(parsed.hostname)
    ? url
    : null;
};

// Resolves a socket server URL the same way ESTABLISH_SOCKET_CONNECTION does
const resolveServerUrl = (server) => {
  const currentUrl = new URL(window.location.pathname, window.location.origin);
  return new URL(server || '', currentUrl.toString());
};

const normalize = (url) => url.href.replace(/\/+$/, '');

// Invite links can name any socket server. Joining sends that server the user's display name,
// avatar and what they're watching, so servers that aren't this site or listed in its config
// need the user's confirmation. Returns the server's host if it is untrusted, otherwise null.
export const getUntrustedServerHost = (server, config) => {
  let resolved;
  try {
    resolved = resolveServerUrl(server);
  } catch (e) {
    return String(server);
  }

  if (resolved.origin === window.location.origin) {
    return null;
  }

  const trustedServers = [
    ...(config?.servers ?? []).map(({ url }) => url),
    config?.autojoin?.server,
  ].filter((url) => typeof url === 'string');

  const isTrusted = trustedServers.some((url) => {
    try {
      return normalize(resolveServerUrl(url)) === normalize(resolved);
    } catch (e) {
      return false;
    }
  });

  return isTrusted ? null : resolved.host;
};
