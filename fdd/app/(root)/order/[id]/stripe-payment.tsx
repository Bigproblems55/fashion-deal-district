'use client';

import {loadStripe} from '@stripe/stripe-js';
import {Elements, LinkAuthenticationElement, PaymentElement, useElements, useStripe} from '@stripe/react-stripe-js';
import { isDarkTheme } from "@/lib/themes"
import { useTheme } from 'next-themes';
import {type SubmitEvent, useState} from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils';
import { createStripePaymentIntent } from '@/lib/actions/order.actions';

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim();
const stripePromise = publishableKey && /^pk_(test|live)_\S+$/.test(publishableKey) ? loadStripe(publishableKey) : null;

const StripeForm = ({
    priceInCents,
    orderId,
}: {
    priceInCents: number;
    orderId: string;
}) => {
    const stripe = useStripe();
    const elements = useElements();
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [paymentReady, setPaymentReady] = useState(false);
    const [linkReady, setLinkReady] = useState(false);
    const canSubmit = stripe && elements && paymentReady && linkReady && !isLoading;
    const handleLoadError = () => {
        setErrorMessage('Stripe could not load the payment form. Refresh the page to try again.');
    };

    const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!canSubmit) return;

        setIsLoading(true);

        setErrorMessage('');
        try {
            const { error, paymentIntent } = await stripe.confirmPayment({
                elements,
                confirmParams: {
                    return_url: `${window.location.origin}/order/${orderId}/stripe-payment-success`
                },
                redirect: 'if_required',
            });

            if (error?.type === 'card_error' || error?.type === 'validation_error') {
                setErrorMessage(error.message ?? 'An unknown error occurred');
            } else if (error) {
                setErrorMessage('An unknown error occurred');
            } else if (paymentIntent?.status === 'succeeded') {
                router.push(
                    `/order/${orderId}/stripe-payment-success?payment_intent=${paymentIntent.id}`
                );
                return;
            } else {
                setErrorMessage('Payment is still processing. Please try again.');
            }
        } catch {
            setErrorMessage('We couldn’t confirm the payment. Refresh the page to check your order before trying again.');
        }

        setIsLoading(false);

    }
    return (
        <form className='space-y-4' onSubmit={handleSubmit}>
            <div className="text-xl">Stripe Checkout</div>
            {errorMessage && <div role="alert" className="text-red-500">{errorMessage}</div>}
            <PaymentElement onReady={() => setPaymentReady(true)} onLoadError={handleLoadError} />
            <div>
                <LinkAuthenticationElement onReady={() => setLinkReady(true)} onLoadError={handleLoadError} />
            </div>
            <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={!canSubmit}
            >
                {isLoading ? 'Purchasing...' : `Purchase ${formatCurrency(priceInCents / 100)}`}
            </Button>
        </form>
    );
};

const StripePayment = ({priceInCents, orderId}:{
    priceInCents: number;
    orderId: string;
}) => {
    const { resolvedTheme } = useTheme();
    const router = useRouter();
    const [clientSecret, setClientSecret] = useState<string | null>(null);
    const [isStarting, setIsStarting] = useState(false);
    const [startError, setStartError] = useState('');

    const handleStartPayment = async () => {
        setIsStarting(true);
        setStartError('');

        const result = await createStripePaymentIntent(orderId);

        if (!result.success) {
            setStartError(result.message);
        } else if (result.isPaid) {
            const paymentIntentId =
                'paymentIntentId' in result ? result.paymentIntentId : null;

            if (paymentIntentId) {
                router.push(
                    `/order/${orderId}/stripe-payment-success?payment_intent=${paymentIntentId}`
                );
                return;
            }

            window.location.reload();
        } else if (result.clientSecret) {
            setClientSecret(result.clientSecret);
        }

        setIsStarting(false);
    };

    if (!stripePromise) {
        return <p role="alert">Stripe payments are temporarily unavailable. Please try again later.</p>;
    }

    if (!clientSecret) {
        return (
            <div className="space-y-2">
                {startError && <div className="text-red-500">{startError}</div>}
                <Button
                    type="button"
                    className="w-full"
                    size="lg"
                    disabled={isStarting}
                    onClick={handleStartPayment}
                >
                    {isStarting ? 'Starting...' : 'Pay with Stripe'}
                </Button>
            </div>
        );
    }

    return <Elements options={{
        clientSecret,
        appearance:{
            theme: isDarkTheme(resolvedTheme) ? 'night' : 'stripe'
        },

    }}
        stripe={stripePromise}>
            <StripeForm priceInCents={priceInCents} orderId={orderId} />
            </Elements>
}
 
export default StripePayment;
