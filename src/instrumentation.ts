export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' || typeof process.env.NEXT_RUNTIME === 'undefined') {
    const dns = await import('node:dns');
    const net = await import('node:net');
    dns.setDefaultResultOrder('ipv4first');
    if (typeof net.setDefaultAutoSelectFamily === 'function') {
      net.setDefaultAutoSelectFamily(false);
    }
  }
}
