'use client'
import ShippingPicker from '@/components/shared/product/shipping-picker';
import { variationLabel } from '@/lib/product-styles';
import {Cart} from "@/types";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner"
import { addItemToCart, moveCartItemToWishlist, removeItemFromCart } from "@/lib/actions/cart.actions";
import {Heart, Loader,Minus, Plus}from "lucide-react";
import Link from 'next/link';
import Image from 'next/image';
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from '@/components/ui/card';
import {formatCurrency} from '@/lib/utils';


const CartTable = ({cart, wishlistAvailable}:{cart?: Cart; wishlistAvailable: boolean}) => {
    const router = useRouter();
    const [isPending,startTransition] = useTransition();

    return <>
        <h1 className="py-4 h2-bold">Shopping Cart</h1>
        { !cart || cart.items.length === 0 ? (
            <div>
                Cart is empty. <Link href='/'>Go Shopping</Link>
            </div>
        ) : (
            <div className="grid md:grid-cols-4 md:gap-5">
                <div className="overflow-x-auto md:col-span-3">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Item</TableHead>
                                <TableHead className='text-center'>Quantity</TableHead>
                                <TableHead className='text-right'>Price</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {cart.items.map((item) =>(
                                <TableRow key={`${item.slug}-${item.styleNumber ?? 0}-${item.color ?? ''}-${item.variation ?? ''}`}>
                                    <TableCell>
                                        <Link href={`/product/${item.slug}`} className='flex items-center'>
                                            <Image src={item.image} alt={item.name} width={50} height={50} />
                                            <span className="px-2">{item.name}</span>
                                        </Link>
                                        <ShippingPicker key={item.qty} item={item} saved />
                                        {(item.styleNumber || item.color) && (
                                            <p className="px-2 text-xs text-muted-foreground">
                                                {variationLabel(item)}
                                            </p>
                                        )}
                                        {wishlistAvailable && (
                                            <Button type="button" variant="link" size="sm" className="mt-1 h-auto px-2 text-xs"
                                                disabled={isPending} onClick={() => startTransition(async () => {
                                                    const res = await moveCartItemToWishlist(item.productId, item.styleNumber, item.color, item.variation);
                                                    if (res.success) toast.success(res.message);
                                                    else toast.error(res.message);
                                                })}>
                                                <Heart className="size-3" /> Move to wishlist
                                            </Button>
                                        )}
                                    </TableCell>
                                    <TableCell className="flex-center gap-2">
                                        <Button disabled={isPending} variant='outline' type='button'
                                            onClick={ () => startTransition(async ()=>{
                                                const res = await removeItemFromCart(item.productId, item.styleNumber, item.color, item.variation);
                                                if(!res.success){
                                                    toast.error(res.message);
                                                }
                                            })}
                                        >
                                            {isPending ? (
                                                <Loader className="w-4 h-4 animate-spin"/>
                                            ) : (
                                                <Minus className="w-4 h-4" />
                                            )
                                        }
                                        </Button>
                                        <span>{item.qty}</span>
                                        <Button disabled={isPending} variant='outline' type='button'
                                            onClick={ () => startTransition(async ()=>{
                                                const res = await addItemToCart(item);
                                                if(!res.success){
                                                    toast.error(res.message);
                                                }
                                            })}
                                        >
                                            {isPending ? (
                                                <Loader className="w-4 h-4 animate-spin"/>
                                            ) : (
                                                <Plus className="w-4 h-4" />
                                            )
                                        }
                                        </Button>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        ${item.price}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>

                    </Table>
                </div>
                <Card>
                    <CardContent className="p-4 gap-4">
                        <div className="flex flex-col items-center text-center pb-3 text-xl">
                            Subtotal ({cart.items.reduce((a,c) => a+c.qty, 0)})
                            <p>
                                <span className="font-bold">
                                {formatCurrency(cart.itemsPrice)}
                            </span>
                            </p>
                        </div>
                        <p className="mb-3 text-center text-sm">Shipping {cart.items.every(item => item.shipping) ? formatCurrency(cart.shippingPrice) : 'calculated at checkout'}</p>
                        <Button aria-label="Proceed to Checkout" className="w-full h-auto bg-transparent hover:bg-transparent p-0" disabled={isPending} onClick={()=>
                            startTransition(() => router.push ('/shipping-address'))}>
                                {
                                    isPending ? (
                                        <Loader className="w-4 h-4 animate-spin" />
                                    ): (
                                        <Image src="/images/checkout.webp" width={708} height={176} alt="" className="w-full max-w-60 h-auto" />
                                    )
                                }
                            </Button>
                        
                    </CardContent>
                </Card>
            </div>
        )}
    </> ;
}
 
export default CartTable;
