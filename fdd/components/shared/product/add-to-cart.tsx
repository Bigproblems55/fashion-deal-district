'use client';
import CartArtwork from './cart-artwork';
import type { CartItem, Cart } from "@/types";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { addItemToCart, removeItemFromCart } from "@/lib/actions/cart.actions";
import { Plus, Minus, Loader} from "lucide-react";
import ShippingPicker from "./shipping-picker";
import { useOptimistic, useTransition } from "react";
import { variationLabel } from "@/lib/product-styles";
import { useProductVariant } from "./product-variant-context";

const AddToCart = ({ cart, item }: {cart?: Cart, item: CartItem }) => {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const variantContext = useProductVariant();
    const selectedItem = variantContext?.selection ? {
        ...item,
        image: variantContext.selection.image,
        styleNumber: variantContext.selection.styleNumber,
        variation: variantContext.selection.variation,
    } : item;
    const selectionKey = JSON.stringify([selectedItem.productId, selectedItem.styleNumber, selectedItem.color, selectedItem.variation]);
    const shipping = variantContext?.shipping;
    const matchingCartItem = cart?.items.find((x) => x.productId === selectedItem.productId && x.styleNumber === selectedItem.styleNumber && x.color === selectedItem.color && x.variation === selectedItem.variation);
    const [cartItem, updateCartItem] = useOptimistic(
        matchingCartItem,
        (current: CartItem | undefined, update: { type: 'add' | 'remove'; item?: CartItem }) => {
            if (update.type === 'remove') {
                return current && current.qty > 1 ? { ...current, qty: current.qty - 1 } : undefined;
            }
            return current
                ? { ...current, qty: current.qty + 1 }
                : { ...update.item!, qty: 1 };
        },
    );

    const handleAddToCart = async () => {
        startTransition(async () =>{
            const res = await addItemToCart({...selectedItem,shipping: cartItem?.shipping ?? shipping});

        if (!res.success) {
            toast.error(res.message);
            return;
        }

        updateCartItem({
            type: 'add',
            item: { ...selectedItem, shipping: cartItem?.shipping ?? shipping, qty: 1 },
        });
        toast.success(`${selectedItem.name} added to cart successfully`, {
            description: res.message,
            action: {
                label: "Go To Cart",
                onClick: () => router.push("/cart"),
            },
        });
        router.refresh();
        })
        
    };

    // Handle remove from cart
    const handleRemoveFromCart = async () =>{
        startTransition(async () =>{
            const res = await removeItemFromCart(selectedItem.productId, selectedItem.styleNumber, selectedItem.color, selectedItem.variation);
        if (!res.success) {
            toast.error(res.message);
            return;
        }

        updateCartItem({ type: 'remove' });
        toast.success(res.message);
        router.refresh();
        })
        
    }

    const selection = variantContext?.selection;
    const style = selection && variantContext.styles[selection.styleNumber - 1];
    if (variantContext?.unavailable) return (
        <div className="text-center text-sm">
            <p>Style options could not load.</p>
            <Button variant="outline" onClick={() => router.refresh()}>Retry</Button>
        </div>
    );
    if (variantContext && !selection) return (
        <p className="text-center text-sm font-medium">Choose a style in “Style for your order” to continue.</p>
    );
    return <div className="space-y-2">
        {selection && style && (
            <div className="space-y-2 text-center text-sm font-medium">
                <p aria-live="polite">{variationLabel(selection)}{!selection.variation && style.name && ' · ' + style.name}</p>
                {style.options.length > 1 && (
                    <label className="block">
                        Choose your variation
                        <select className="mt-1 block w-full min-w-0 max-w-full rounded-md border bg-background p-2"
                            value={selection.variation ?? ''}
                            onChange={event => variantContext.chooseOption(event.target.value)}>
                            <option value="">Select an option</option>
                            {style.options.map(option => <option key={option} value={option}>{option}</option>)}
                        </select>
                    </label>
                )}
            </div>
        )}
        {variantContext && (!style?.options.length || selection?.variation) && (
            cartItem ? <ShippingPicker key={selectionKey + cartItem.qty} item={cartItem} saved /> :
            <ShippingPicker key={selectionKey} item={{...selectedItem,shipping}}
                onChoose={variantContext.setShipping} />
        )}
        {cartItem ? (
        <div className="flex items-center justify-center">
            <Button aria-label={isPending ? 'Spinning Animation Pending' : `Minus Quantity ${item.qty}`} type='button' variant='outline' onClick={handleRemoveFromCart}>
                {isPending ? (<Loader className='w-4 h-4 animate-spin' />):
                (<Minus className='h-4 w-4' />)}
            </Button>
            <span className='px-2' aria-live="polite">{cartItem.qty}</span>
            <Button aria-label={isPending ? 'Spinning Animation Pending' : `Plus Quantity ${item.qty} `} type='button' variant='outline' onClick={handleAddToCart}>
                {isPending ? (<Loader className='w-4 h-4 animate-spin' />):
                (<Plus className='h-4 w-4' />)}
            </Button>
        </div>
    ) : (
    <Button
      aria-label={isPending ? 'Spinning Animation Pending' : 'Add to Cart'}
      disabled={isPending || Boolean(style?.options.length && !selection?.variation)}
      variant="ghost"
      className="h-auto w-full p-0 hover:bg-transparent"
      onClick={handleAddToCart}
    > 
    {isPending ? (<Loader className='w-4 h-4 animate-spin' />):
       
     <CartArtwork />
     }
     </Button>)}
    </div>;
}
 
export default AddToCart;
