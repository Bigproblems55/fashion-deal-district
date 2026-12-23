import { wooProducts } from '@/lib/supplier-checkout';
import { quoteCheckout, shippingSnapshot } from '@/lib/cart-shipping';
import ShippingPicker from '@/components/shared/product/shipping-picker';
import { variationLabel } from '@/lib/product-styles';
import { auth } from "@/auth";
import { getMyCart } from "@/lib/actions/cart.actions";
import { getUserById } from "@/lib/actions/user.actions";
import { ShippingAddress } from "@/types";

import {redirect} from 'next/navigation';
import CheckoutSteps from "@/components/shared/checkout-steps";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Image from "next/image";
import { formatCurrency, formatError } from "@/lib/utils";
import PlaceOrderForm from "./place-order-form";
import { cookies } from 'next/headers';
import { prisma } from '@/db/prisma';
import { BITCOIN_TESTNET_ENABLED } from '@/lib/constants';
import { BITCOIN_TESTNET_METHOD, isBitcoinTestnetMethod } from '@/lib/bitcoin-testnet-method';


const PlaceOrderPage = async({ woo }: { woo: boolean }) => {
    const cart = await getMyCart();
    const session = await auth();
    const userId = session?.user?.id;

    const user = userId ? await getUserById(userId) : null;
    const guest = user ? null : JSON.parse((await cookies()).get('guestCheckout')?.value || '{}');

    if(!cart || cart.items.length === 0) redirect('/cart')
    const hasWoo = (await wooProducts(cart.items.map(item => item.productId))).length > 0;
    if (woo !== hasWoo) redirect(hasWoo ? '/woocommerce-checkout' : '/place-order');
    if(!(user?.address || guest?.address)) redirect('/shipping-address');
    const paymentMethod = user?.paymentMethod || guest?.paymentMethod;
    if (!paymentMethod) redirect('/payment-method');
    const isBitcoin = isBitcoinTestnetMethod(paymentMethod);
    if (isBitcoin && !BITCOIN_TESTNET_ENABLED) redirect('/payment-method');
    const costProducts = await prisma.product.findMany({
        where: { id: { in: cart.items.map((item) => item.productId) } },
        select: { id: true, name: true, originalPrice: true },
    });
    const originalPriceByProduct = new Map(costProducts.map((product) => [product.id, Number(product.originalPrice)]));
    const supplierCost = cart.items.reduce((total, item) => total + (originalPriceByProduct.get(item.productId) || 0) * item.qty, 0);
    const productNameById = new Map(costProducts.map((product) => [product.id, product.name]));
    const underCostItems = cart.items.flatMap((item) => {
        const originalPrice = originalPriceByProduct.get(item.productId) || 0;
        return Number(item.price) < originalPrice
            ? [{ name: productNameById.get(item.productId) || item.name, originalPrice }]
            : [];
    });
    const userAddress = (user?.address || guest.address) as ShippingAddress;
    try {
        await quoteCheckout(cart,userAddress.country);
    } catch (error) {
        return <section className="space-y-4 py-8">
            <h1 className="text-xl font-semibold">Shipping unavailable</h1>
            <p>{formatError(error)}</p>
            <Link className="underline" href="/cart">Review cart</Link>{' · '}
            <Link className="underline" href="/shipping-address">Edit address</Link>
        </section>;
    }
    return <>
    <CheckoutSteps current={3} />
    <h1 className='py-4 text-2xl'>Place Order</h1>
    <div className="grid md:grid-cols-3 md:gap-5">
        <div className="md:col-span-2 overflow-x-auto space-y-4">
            <Card>
                <CardContent className="p-4 gap-4">
                    <h2 className="text-xl pb-4">Shipping Address</h2>
                    <p>{userAddress.fullName}</p>
                    <p>
                        {userAddress.streetAddress}
                    </p>
                    <p>
                    {userAddress.city},{' '}{userAddress.postalCode}
                    </p>
                    <p>
                        {userAddress.country}
                    </p>
                    <div className="mt-3">
                        <Link href='/shipping-address'>
                            <Button variant='outline'>Edit</Button>
                        </Link>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="p-4 gap-4">
                    <h2 className="text-xl pb-4">Payment Method</h2>
                    <p>{isBitcoin ? BITCOIN_TESTNET_METHOD : paymentMethod}</p>
                    <div className="mt-3">
                        <Link href='/payment-method'>
                            <Button variant='outline'>Edit</Button>
                        </Link>
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="p-4 gap-4">
                    <h2 className="text-xl pb-4">Order Items</h2>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Item</TableHead>
                                <TableHead>Quantity</TableHead>
                                <TableHead>Price</TableHead>
                                <TableHead>Original Price</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {cart.items.map((item) =>(
                                <TableRow key={`${item.slug}-${item.styleNumber ?? 0}-${item.color ?? ''}-${item.variation ?? ''}`}>
                                    <TableCell>
                                        <Link href={`/product/${item.slug}`}
                                        className="flex items-center"
                                        >
                                        <Image src={item.image} 
                                        alt={item.name} 
                                        width={50} 
                                        height={50} 
                                        />
                                        <span className="px-2 ">{item.name}</span>
                                        </Link>
                                        {(item.styleNumber || item.color) && <p className="px-2 text-xs text-muted-foreground">{variationLabel(item)}</p>}
                                        <ShippingPicker item={item} saved />
                                    </TableCell>
                                    <TableCell>
                                        <span className='px-2'>{item.qty}</span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        ${item.price}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {formatCurrency(originalPriceByProduct.get(item.productId) || 0)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                        
                </CardContent>
            </Card>
        </div>
        <div>
            <Card>
                <CardContent className="p-4 gap-4 space-y-4">
                    <div className="flex justify-between">
                        <div>Items</div>
                        <div>{formatCurrency(cart.itemsPrice)}</div>
                    </div>
                    <div className="flex justify-between">
                        <div>Shipping</div>
                        <div>{formatCurrency(cart.shippingPrice)}</div>
                    </div>
                    {isBitcoin ? (
                        <p className="bg-muted p-3 text-xs text-muted-foreground">Testnet4 orders use test coins and skip fulfillment, coupons, and rewards.</p>
                    ) : <div className="rounded-none bg-muted p-3 text-xs text-muted-foreground">
                        Earn {Math.floor(Number(cart.itemsPrice) / 10) + Math.floor(Number(cart.itemsPrice) / 100)} points from this purchase after the return period. Every point is worth $1 off.
                    </div>}
                    <PlaceOrderForm
                        expectedShipping={shippingSnapshot(cart.items)}
                        isTestOrder={isBitcoin}
                        availablePoints={isBitcoin ? 0 : user?.rewardPoints || 0}
                        accountCredit={isBitcoin ? 0 : Number(user?.accountCredit || 0)}
                        orderTotal={Number(cart.totalPrice)}
                        itemsPrice={Number(cart.itemsPrice)}
                        supplierCost={supplierCost}
                        underCostItems={underCostItems}
                    />
                </CardContent>
            </Card>
        </div>
    </div>
    </>;

}
 
export default PlaceOrderPage;
