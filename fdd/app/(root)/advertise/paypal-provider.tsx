'use client';

import { PayPalScriptProvider } from '@paypal/react-paypal-js';

export default function PayPalProvider({
  children,
  clientId,
}: {
  children: React.ReactNode;
  clientId: string;
}) {
  return (
    <PayPalScriptProvider
      options={{ clientId, currency: 'USD', intent: 'capture', components: 'buttons' }}
    >
      {children}
    </PayPalScriptProvider>
  );
}
