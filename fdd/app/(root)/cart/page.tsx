import CartTable from "./cart-table";
import { getMyCart } from "@/lib/actions/cart.actions";
import { getMyWishlistPreference } from "@/lib/actions/wishlist.actions";


export const metadata= {
    title: 'Shopping Cart',
}

const CartPage = async () => {

    const [cart, wishlist] = await Promise.all([getMyCart(), getMyWishlistPreference()]);

    return (<>
    <CartTable cart={cart} wishlistAvailable={wishlist.signedIn && wishlist.enabled} />
    </>);
}
 
export default CartPage;
