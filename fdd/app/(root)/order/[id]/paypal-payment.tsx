"use client";

import {
    PayPalButtons,
    PayPalScriptProvider,
    usePayPalScriptReducer,
} from "@paypal/react-paypal-js";
import { approvePayPalOrder, createPayPalOrder } from "@/lib/actions/order.actions";
import { toast } from "sonner";

const PayPalLoadingState = () => {
    const [{ isPending, isRejected }] = usePayPalScriptReducer();

    if (isPending) return <p>Loading PayPal...</p>;
    if (isRejected) return <p>Error loading PayPal.</p>;
    return null;
};

const PayPalPayment = ({
    orderId,
    paypalClientId,
}: {
    orderId: string;
    paypalClientId: string;
}) => {
    const handleCreatePayPalOrder = async () => {
        const result = await createPayPalOrder(orderId);

        if (!result.success) {
            toast.error(result.message);
            throw new Error(result.message);
        }

        return result.data;
    };

    const handleApprovePayPalOrder = async (data: { orderID: string }) => {
        const result = await approvePayPalOrder(orderId, data);
        if (result.success) {
            toast.success(result.message);
        } else {
            toast.error(result.message);
        }
    };

    return (
        <PayPalScriptProvider options={{ clientId: paypalClientId }}>
            <PayPalLoadingState />
            <PayPalButtons
                createOrder={handleCreatePayPalOrder}
                onApprove={handleApprovePayPalOrder}
            />
        </PayPalScriptProvider>
    );
};

export default PayPalPayment;
