export const DEFAULT_BACKEND_PORT = 5000;

export function getIpv4SubnetPrefix(ipAddress) {
  if (typeof ipAddress !== 'string') return null;
  const parts = ipAddress.trim().split('.').map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }

  const [a, b, c] = parts;
  const isPrivate = a === 10
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168);
  return isPrivate ? `${a}.${b}.${c}` : null;
}

export function buildLanCandidates(ipAddress, port = DEFAULT_BACKEND_PORT) {
  const prefix = getIpv4SubnetPrefix(ipAddress);
  if (!prefix) return [];

  const ownHost = Number(ipAddress.split('.')[3]);
  const priorityHosts = [1, 2, 10, 14, 39, 100, 111, 178, 200];
  const remainingHosts = Array.from({ length: 254 }, (_, index) => index + 1);
  const hosts = [...new Set([...priorityHosts, ...remainingHosts])]
    .filter(host => host !== ownHost);

  return hosts.map(host => `http://${prefix}.${host}:${port}`);
}

