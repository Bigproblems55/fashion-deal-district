import { Metadata } from "next";
import { auth } from "@/auth";
import { getUserById } from "@/lib/actions/user.actions";
import PaymentMethodForm from "./payment-method-form";
import CheckoutSteps from "@/components/shared/checkout-steps";
import { DEFAULT_PAYMENT_METHOD, PAYMENT_METHODS } from "@/lib/constants";
export const metadata:Metadata = {
    title: 'Select Payment Method',
}
 
const PaymentMethodPage = async() => {



    const session = await auth();
    const userId = session?.user?.id;

    const user = userId ? await getUserById(userId) : null;



    return <>
    <CheckoutSteps current={2}/>
        <PaymentMethodForm
            preferredPaymentMethod={user?.paymentMethod || null}
            paymentMethods={PAYMENT_METHODS}
            defaultPaymentMethod={DEFAULT_PAYMENT_METHOD}
        />
    </>;
}
 
export default PaymentMethodPage;
