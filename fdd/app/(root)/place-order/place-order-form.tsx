'use client'
import { useEffect, useState, useTransition } from 'react';
import { createOrder, getCheckoutQuote } from '@/lib/actions/order.actions';
import { Check,Loader } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { validateCoupon } from '@/lib/actions/coupon.actions';
import Link from 'next/link';

const PlaceOrderForm = ({ expectedShipping, availablePoints, accountCredit, orderTotal, itemsPrice, supplierCost, underCostItems, isTestOrder }: { expectedShipping: string; availablePoints: number; accountCredit: number; orderTotal: number; itemsPrice: number; supplierCost: number; underCostItems: { name: string; originalPrice: number }[]; isTestOrder: boolean }) => {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [points, setPoints] = useState(0);
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; percentOff: number; discount: number } | null>(null);
    const totalAfterCoupon = Math.max(0, orderTotal - (appliedCoupon?.discount ?? 0));
    const automaticCredit = Math.min(accountCredit, Math.max(0, totalAfterCoupon - supplierCost));
    const discountedTotal = Math.max(0, totalAfterCoupon - automaticCredit);
    const maximumPoints = Math.min(availablePoints, Math.floor(Math.max(0, discountedTotal - supplierCost)));
    const finalTotal = Math.max(0, discountedTotal - points);
    const coversSupplierCost = finalTotal >= supplierCost && underCostItems.length === 0;

    const [retry, setRetry] = useState(0);
    const code = appliedCoupon?.code ?? '';
    const key = JSON.stringify([points, code, orderTotal, accountCredit, expectedShipping, retry]);
    const [quote,setQuote] = useState<{key:string; taxPrice?:string; totalPrice?:string; error?:string}>();
    const current = quote?.key === key ? quote : undefined;
    useEffect(() => {
        if (!coversSupplierCost) return;
        let active = true;
        const timer = setTimeout(async () => {
            try {
                const result = await getCheckoutQuote(points,code,expectedShipping);
                if (active) setQuote({key,...result});
            } catch {
                if (active) setQuote({key,error:'Unable to calculate tax. Please try again.'});
            }
        }, 300);
        return () => { active = false; clearTimeout(timer); };
    }, [key, points, code, coversSupplierCost, expectedShipping]);

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        const total = current?.totalPrice;
        if (!total || !coversSupplierCost || isPending) return;
        startTransition(async () => {
            const result = await createOrder(points, code, total, expectedShipping);

            if ('redirectTo' in result && result.redirectTo) {
                router.push(result.redirectTo);
                return;
            }

            setRetry(value => value + 1);
            toast.error(result?.message ?? 'Unable to create your order.');
        });
    }

    return (
        <form onSubmit={handleSubmit} className="w-full space-y-4">
            {!isTestOrder && <div className="space-y-2 border-y py-4">
                <label htmlFor="coupon-code" className="text-sm font-medium">Coupon code</label>
                <div className="flex gap-2">
                    <input
                        id="coupon-code"
                        value={couponCode}
                        onChange={(event) => {
                            setCouponCode(event.target.value.toUpperCase());
                            setAppliedCoupon(null);
                        }}
                        placeholder="Enter code"
                        className="h-10 min-w-0 flex-1 border-b bg-transparent px-2 uppercase"
                    />
                    <Button
                        type="button"
                        variant="outline"
                        disabled={isPending || !couponCode.trim()}
                        onClick={() => startTransition(async () => {
                            const result = await validateCoupon(couponCode, itemsPrice);
                            if (!result.success || !result.code || result.percentOff === undefined || result.discount === undefined) {
                                setAppliedCoupon(null);
                                toast.error(result.message);
                                return;
                            }
                            setAppliedCoupon({ code: result.code, percentOff: result.percentOff, discount: result.discount });
                            setCouponCode(result.code);
                            setPoints(0);
                            toast.success(result.message);
                        })}
                    >
                        Apply
                    </Button>
                </div>
                {appliedCoupon && (
                    <p className="text-xs text-green-700">
                        {appliedCoupon.code}: {appliedCoupon.percentOff}% off · -${appliedCoupon.discount.toFixed(2)}
                    </p>
                )}
                <p className="text-xs text-muted-foreground">Discounts apply to the merchandise subtotal. See your available codes in the user panel.</p>
            </div>}
            {automaticCredit > 0 && (
                <div className="flex items-center justify-between text-sm text-green-700">
                    <span>Automatic account credit</span>
                    <span>-${automaticCredit.toFixed(2)}</span>
                </div>
            )}
            {availablePoints > 0 && (
                <div className="space-y-2 border-y py-4">
                    <div className="flex items-center justify-between text-sm">
                        <label htmlFor="points-to-redeem">Use discount points</label>
                        <span>{availablePoints} available · $1 each</span>
                    </div>
                    <input
                        id="points-to-redeem"
                        type="number"
                        min={0}
                        max={maximumPoints}
                        step={1}
                        value={points}
                        onChange={(event) => {
                            const value = Number(event.target.value);
                            setPoints(Math.min(maximumPoints, Math.max(0, Number.isFinite(value) ? Math.floor(value) : 0)));
                        }}
                        className="h-10 w-full border-b bg-transparent"
                    />
                    <p className="text-xs text-muted-foreground">
                        Discount: ${points.toFixed(2)} · Before tax: ${finalTotal.toFixed(2)}
                    </p>
                </div>
            )}
            {!coversSupplierCost && (
                <div className="border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
                    <p className="font-semibold">Does not cover supplier cost.</p>
                    {underCostItems.map((item) => <p key={item.name}>{item.name} — Original price: ${item.originalPrice.toFixed(2)}</p>)}
                    <p>Required original price total: ${supplierCost.toFixed(2)}</p>
                    <p>Before tax: ${finalTotal.toFixed(2)}</p>
                </div>
            )}
            {coversSupplierCost && <div aria-live="polite" className="space-y-2">
                {current?.error ? <>
                    <p role="alert">{current.error}</p>
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" render={<Link href="/shipping-address" />}>Edit shipping address</Button>
                        <Button type="button" variant="ghost" onClick={() => { router.refresh(); setRetry(value => value + 1); }}>Retry tax calculation</Button>
                    </div>
                </> : current?.totalPrice ? <>
                    <div className="flex justify-between"><span>Tax</span><span>${current.taxPrice}</span></div>
                    <div className="flex justify-between font-semibold"><span>Total</span><span>${current.totalPrice}</span></div>
                </> : <p>Calculating tax…</p>}
            </div>}
            <Button type="submit" disabled={isPending || !coversSupplierCost || !current?.totalPrice} className="w-full">
                {isPending ? (
                    <Loader className="w-4 animate-spin" />
                ) : (
                    <Check className="w-4 h-4" />
                )}
                {' '}Place Order
            </Button>
        </form>
    );
}
 
export default PlaceOrderForm;
