export const BITCOIN_TESTNET_METHOD = 'Bitcoin Testnet';

export function isBitcoinTestnetMethod(method: string) {
  return ['bitcoin testnet', 'crypto currency', 'cryptocurrency'].includes(method.trim().toLowerCase());
}
