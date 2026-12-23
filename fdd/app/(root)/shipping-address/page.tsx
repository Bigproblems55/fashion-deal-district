import {auth } from "@/auth";
import { getMyCart } from "@/lib/actions/cart.actions";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShippingAddress } from "@/types";
import { getUserById } from "@/lib/actions/user.actions";
import ShippingAddressForm from "./shipping-address-form";
import CheckoutSteps from "@/components/shared/checkout-steps";

export const metadata: Metadata = {
    title: 'shipping Address'
}

const ShippingAddressPage = async() =>{
    const session = await auth();
    const userId = session?.user?.id;

    const cart = await getMyCart();
    if(!cart || cart.items.length === 0 ) redirect('/cart');
    const user = userId ? await getUserById(userId) : null;

    return <>
        <CheckoutSteps current={1}/>
        <ShippingAddressForm address={user?.address as Partial<ShippingAddress> | null} isGuest={!userId}/>
    </>
}
 
export default ShippingAddressPage;
