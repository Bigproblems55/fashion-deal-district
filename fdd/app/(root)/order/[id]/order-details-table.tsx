'use client';
import {rateLabel, type ShippingRate} from '@/lib/shipping-rates';
import { variationLabel } from '@/lib/product-styles';
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type { Order, OrderDetails, ShippingAddress } from "@/types";
import Link from "next/link";
import Image from "next/image";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import {PayPalButtons, 
    PayPalScriptProvider, 
    usePayPalScriptReducer,} 
    from '@paypal/react-paypal-js'
import { createPayPalOrder,
    approvePayPalOrder,
    completeZeroTotalOrder,
    updateOrderToPaidCOD,  
    deliverOrder,
 } from "@/lib/actions/order.actions";
import { toast } from "sonner";
import StripePayment from "./stripe-payment";
import ReturnPanel from "./return-panel";
import AdminReturnPanel from "./admin-return-panel";
import FeedbackForm from "./feedback-form";
import BitcoinTestnetPayment from './bitcoin-testnet-payment';
import { isBitcoinTestnetMethod } from '@/lib/bitcoin-testnet-method';


const PrintLoadingState = () => {
    const [{ isPending, isRejected }] = usePayPalScriptReducer();

    if (isPending) {
        return <p role="status">Loading PayPal...</p>;
    }

    if (isRejected) {
        return <p role="alert">Error loading PayPal. Please refresh and try again.</p>;
    }

    return null;
};

const OrderDetailsTable = ({ order, 
    paypalClientId,
    isAdmin,
    startReturn,
    hasFeedback,
    bitcoinInvoice,
}: 
    { order: Order; // if email dont work <Order, 'paymentResult'>;
      paypalClientId: string;
      isAdmin: boolean;
      startReturn: boolean;
      hasFeedback: boolean;
      bitcoinInvoice?: { address: string; sats: number };
 }) => {
    const router = useRouter();
    const [isMarkingDelivered, startMarkingDeliveredTransition] = useTransition();
    const [isMarkingPaid, startMarkingPaidTransition] = useTransition();
    const [isCompletingFree, startCompletingFreeTransition] = useTransition();
    const orderDetails: OrderDetails = order;
    const shipping = order.shippingAddress as ShippingAddress & {
        deliveries?: (ShippingRate & {name:string; variation:string; qty:number})[];
    };
     const {
        items,
        itemsPrice,
        shippingPrice,
        taxPrice,
        totalPrice,
        paymentMethod,
        isDelivered,
        isPaid,
        deliveredAt,
        createdAt
    } = order;
    const isBitcoin = isBitcoinTestnetMethod(paymentMethod);

    const handleCreatePayPalOrder = async () =>{
        const res = await createPayPalOrder(order.id);

        if(!res.success){
            toast.error(res.message);
            throw new Error(res.message);
        }
        return res.data;
    }
    const handleApprovePayPalOrder = async (data: { orderID: string;}) =>{
        const res = await approvePayPalOrder(order.id, data);
        if(res.success){
            toast.success(res.message)
            router.push(`/order/${order.id}`);
        }else{
            toast.error(res.message);
        }

    }

    const handleMarkAsPaid = () => {
        startMarkingPaidTransition(async () => {
            const res = await updateOrderToPaidCOD(order.id);

            if (!res.success) {
                toast.error(res.message);
                return;
            }

            toast.success(res.message);
            router.refresh();
        });
    };

    const handleCompleteFreeOrder = () => {
        startCompletingFreeTransition(async () => {
            const result = await completeZeroTotalOrder(order.id);
            if (!result.success) {
                toast.error(result.message);
                return;
            }
            toast.success(result.message);
            router.refresh();
        });
    };
    

    const handleMarkAsDelivered = () => {
        startMarkingDeliveredTransition(async () => {
            const res = await deliverOrder(order.id);

            if (!res.success) {
                toast.error(res.message);
                return;
            }

            toast.success(res.message);
            router.refresh();
        });
    };
    return (
        <div className="space-y-6 py-8">
            <div className="grid md:grid-cols-3 md:gap-5">
                <h1 className="text-2xl font-bold">Order placed</h1>
                <p className="text-muted-foreground col-span-2 space-4-y overflow-x-auto">
                    Your order has been created successfully.
                </p>
            </div>

            <div className="grid md:grid-cols-3 md:items-start md:gap-5">
                <div className="space-y-4 md:col-span-2 overflow-x-auto">
            <Card>
                <CardContent className="space-y-4 p-6">
                    <p>
                        <span className="font-medium">Order number:</span>{" "}
                        {orderDetails.id}
                    </p>
                    <h2 className="text-xl ">Payment Method</h2>
                    <p>{paymentMethod}</p>
                    
                        {
                        isPaid ?( 
                            <Badge variant='secondary'>
                                {isBitcoin ? 'Testnet payment confirmed' : `Paid on ${formatDateTime(createdAt!).dateTime}`}
                            </Badge>
                        ) : ( 
                            <Badge variant='destructive'>
                                Not paid
                            </Badge>
                        )
                    }
                    {/* Cash on Delivery*/}
                    {
                        isAdmin && !isPaid && paymentMethod === 'CashOnDelivery' && (
                            <Button
                                type="button"
                                disabled={isMarkingPaid}
                                onClick={handleMarkAsPaid}
                            >
                                {isMarkingPaid ? 'Processing...' : 'Mark as Paid'}
                            </Button>
                        )
                    }
                    {
                        isAdmin && order.shipmentTracking && isPaid && !isDelivered && !isBitcoin && (
                            <Button
                                type="button"
                                disabled={isMarkingDelivered}
                                onClick={handleMarkAsDelivered}
                            >
                                {isMarkingDelivered ? 'Processing...' : 'Mark as Delivered'}
                            </Button>
                        )
                    }
                    </CardContent>
                    </Card>
                    <Card className="my-2">
                <CardContent className="p-4 gap-4">
                   <h2 className="text-xl pb-4">Shipping Address</h2>
                    <p>{shipping.fullName}</p>
                    <p>
                        {shipping.streetAddress}
                    </p>
                    <p>
                        {shipping.city}{' '}{shipping.postalCode}
                    </p>
                    <p>
                        {shipping.country}
                        {shipping.deliveries?.map((service,index) => (
                            <span key={index} className="mt-2 block text-sm">
                                {service.name} {service.variation} × {service.qty} — {rateLabel(service)}
                            </span>
                        ))}
                    </p>
                    {isDelivered?(
                        <Badge variant='secondary'>
                            Delivered at {formatDateTime(deliveredAt!).dateTime}
                        </Badge>
                    ) : null}
                    </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-4 gap-4">
                        <h2 className="text-xl pb-4">Order Items</h2>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Item</TableHead>
                                    {isAdmin && <TableHead>Supplier</TableHead>}
                                    <TableHead>Quantity</TableHead>
                                    <TableHead>Price</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.map((item)=>(
                                    <TableRow key={item.id}>
                                        <TableCell>
                                        <Link 
                                        href={`/product/${item.slug}`}>
                                            <Image
                                            src={item.image}
                                            alt={item.name}
                                            width={50}
                                            height={50}
                                            />
                                            <span className="px-2">{item.name}</span>
                                        </Link>
                                        {(item.styleNumber || item.color) && <p className="px-2 text-xs text-muted-foreground">{variationLabel(item)}</p>}
                                        </TableCell>
                                        {isAdmin && <TableCell>{item.supplier ?? 'Unassigned'}</TableCell>}
                                        <TableCell>
                                            <span className="px-2">{item.qty}</span>
                                        </TableCell>
                                            <TableCell className="text-right">
                                                ${item.price}
                                            </TableCell>
                                        
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                
                   
                </CardContent>
            </Card>
                </div>
            <Card>
                <CardContent className="p-4 gap-4 space-y-4">
                    <div className="flex justify-between">
                        <div>Items</div>
                        <div>{formatCurrency(itemsPrice)}</div>
                    </div>
                    <div className="flex justify-between">
                        <div>Tax</div>
                        <div>{formatCurrency(taxPrice)}</div>
                    </div>
                    <div className="flex justify-between">
                        <div>Shipping</div>
                        <div>{formatCurrency(shippingPrice)}</div>
                    </div>
                    {Number(order.couponDiscount) > 0 && (
                        <div className="flex justify-between text-green-700 dark:text-green-400">
                            <div>Coupon ({order.couponCode}, {order.couponPercentOff}% off)</div>
                            <div>-{formatCurrency(order.couponDiscount)}</div>
                        </div>
                    )}
                    {Number(order.pointsDiscount) > 0 && (
                        <div className="flex justify-between text-green-700 dark:text-green-400">
                            <div>Points discount ({order.pointsRedeemed} points)</div>
                            <div>-{formatCurrency(order.pointsDiscount)}</div>
                        </div>
                    )}
                    {Number(order.accountCreditDiscount) > 0 && (
                        <div className="flex justify-between text-green-700 dark:text-green-400">
                            <div>Account credit</div>
                            <div>-{formatCurrency(order.accountCreditDiscount)}</div>
                        </div>
                    )}
                    <div className="flex justify-between">
                        <div>Total</div>
                        <div>{formatCurrency(totalPrice)}</div>
                    </div>
                    {isBitcoin && !isPaid && (bitcoinInvoice
                        ? <BitcoinTestnetPayment orderId={order.id} {...bitcoinInvoice} />
                        : <p className="text-sm">This order has no Testnet4 payment address. Start a new checkout to pay with Bitcoin Testnet.</p>)}
                    {!isPaid &&
                        paymentMethod.toLowerCase() === 'stripe' &&
                        (
                            <StripePayment
                                priceInCents={Number(order.totalPrice) * 100}
                                orderId={order.id}
                            />
                        )}
                </CardContent>
                { 
                
                !isPaid && paymentMethod.toLowerCase() === 'paypal' && Number(totalPrice) > 0 && (
                    <div>
                        
                        <PayPalScriptProvider options={{clientId: paypalClientId}}>
                           <PrintLoadingState /> 
                            <PayPalButtons createOrder ={handleCreatePayPalOrder} 
                            onApprove={handleApprovePayPalOrder}
                            />
                        </PayPalScriptProvider>
                    </div>
                )}
                {!isPaid && !isBitcoin && Number(totalPrice) === 0 && (
                    <div className="p-4 pt-0">
                        <p className="mb-3 text-sm text-muted-foreground">Your discounts covered the full order. No PayPal payment is required.</p>
                        <Button type="button" className="w-full" disabled={isCompletingFree} onClick={handleCompleteFreeOrder}>
                            {isCompletingFree ? 'Completing order…' : 'Complete order'}
                        </Button>
                    </div>
                )}
            </Card>
            </div>
            {!isAdmin && isDelivered && deliveredAt && (
                <div id="returns" className="scroll-mt-24">
                  <ReturnPanel
                    orderId={order.id}
                    deliveredAt={deliveredAt}
                    items={items.map((item) => ({
                        productId: item.productId,
                        name: item.name,
                        qty: item.qty,
                        price: item.price,
                    }))}
                    existingReturn={order.returnRequest ? {
                        status: order.returnRequest.status,
                        refundSubtotal: order.returnRequest.refundSubtotal,
                        shippingDeduction: order.returnRequest.shippingDeduction,
                        trackingNumber: order.returnRequest.trackingNumber,
                        returnAddress: order.returnRequest.returnAddress,
                        createdAt: order.returnRequest.createdAt,
                    } : null}
                    returnDeclinedAt={order.returnDeclinedAt}
                    startOpen={startReturn}
                  />
                </div>
            )}
            {isAdmin && order.returnRequest && (
                <AdminReturnPanel
                    orderId={order.id}
                    status={order.returnRequest.status}
                    refundSubtotal={order.returnRequest.refundSubtotal}
                    shippingDeduction={order.returnRequest.shippingDeduction}
                    returnAddress={order.returnRequest.returnAddress}
                />
            )}
            {!isAdmin && isPaid && !hasFeedback && (
                <div id="feedback" className="scroll-mt-24">
                    <FeedbackForm orderId={order.id} />
                </div>
            )}
        </div>
        
    );
}
 
export default OrderDetailsTable;
