import Checkout from '../place-order/checkout';

export const metadata = { title: 'Place Order' };
export default function Page() {
  return <Checkout woo={false} />;
}
