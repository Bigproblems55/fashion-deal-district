import { z } from 'zod';

const addressSchema = z.string().regex(/^tb1q[023456789acdefghjklmnpqrstuvwxyz]{38}$/);
export const bitcoinInvoiceSchema = z.object({
  network: z.literal('testnet4'),
  address: addressSchema,
  sats: z.number().int().positive().max(2_100_000_000_000_000),
});

async function rpc(method: string, params: unknown[] = [], wallet = false) {
  const { BITCOIN_TESTNET_RPC_URL, BITCOIN_TESTNET_RPC_USER, BITCOIN_TESTNET_RPC_PASSWORD, BITCOIN_TESTNET_WALLET } = process.env;
  if (!BITCOIN_TESTNET_RPC_URL || !BITCOIN_TESTNET_RPC_USER || !BITCOIN_TESTNET_RPC_PASSWORD || !BITCOIN_TESTNET_WALLET) {
    throw new Error('Bitcoin Testnet is unavailable');
  }
  const url = new URL(BITCOIN_TESTNET_RPC_URL);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!(url.protocol === 'https:' || (local && url.protocol === 'http:')) || url.username || url.password) {
    throw new Error('Invalid Bitcoin RPC endpoint');
  }
  if (wallet) url.pathname = `/wallet/${encodeURIComponent(BITCOIN_TESTNET_WALLET)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      headers: {
        Authorization: `Basic ${Buffer.from(`${BITCOIN_TESTNET_RPC_USER}:${BITCOIN_TESTNET_RPC_PASSWORD}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 'checkout', method, params }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error();
    const result = await response.json();
    if (result.error || !('result' in result)) throw new Error();
    return result.result as unknown;
  } catch {
    throw new Error('Unable to reach the Bitcoin Testnet wallet. Try again shortly.');
  }
}

async function requireTestnet() {
  const state = z.object({ chain: z.string(), initialblockdownload: z.boolean() }).parse(await rpc('getblockchaininfo'));
  if (state.chain !== 'testnet4' || state.initialblockdownload) {
    throw new Error('Bitcoin checkout requires a synced Testnet4 node');
  }
}

export async function createBitcoinTestnetInvoice(totalUsd: string) {
  const cents = Math.round(Number(totalUsd) * 100);
  const satsPerUsd = Number(process.env.BITCOIN_TESTNET_SATS_PER_USD ?? 1000);
  if (!Number.isSafeInteger(satsPerUsd) || satsPerUsd <= 0) throw new Error('Invalid Bitcoin test conversion rate');
  const sats = bitcoinInvoiceSchema.shape.sats.parse(Math.ceil(cents * satsPerUsd / 100));
  await requireTestnet();
  const address = addressSchema.parse(await rpc('getnewaddress', ['', 'bech32'], true));
  return { network: 'testnet4' as const, address, sats };
}

export async function getConfirmedTestnetSats(address: string) {
  await requireTestnet();
  const btc = z.number().nonnegative().parse(await rpc('getreceivedbyaddress', [addressSchema.parse(address), 1], true));
  return Math.round(btc * 100_000_000);
}
