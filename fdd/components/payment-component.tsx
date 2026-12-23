import { FaBitcoin } from "react-icons/fa6"
import { CcDiscoverIcon } from "./icons/fa7-brands-cc-discover"
import { PaypalIcon } from "./icons/il-paypal"
import { MaestroIcon } from "./icons/logos-maestro"
import { VisaIcon } from "./icons/logos-visa"
import { PaymentComponentProps } from "@/types"


const PaymentComponent = ({paymentMethod}: PaymentComponentProps) => {
    switch (paymentMethod.toLowerCase()) {
        case "paypal":
            return <PaypalIcon className="h-19 w-19 fill-current text-blue-600" />;
        case "stripe":
            return (
                <span className="flex flex-row">
                    <VisaIcon className="pr-2 h-19 w-19 fill-current text-blue-700" />
                    <CcDiscoverIcon className="h-18 w-18 fill-current text-white-200 pr-2" />
                    <MaestroIcon className="h-19 w-19 fill-current text-white-200 pr-2" />
                </span>
            );
        case "cryptocurrency":
        case "crypto currency":
        case "bitcoin testnet":
            return <FaBitcoin className="h-16 w-16 text-[#F7931A]" />;
        default:
            return null;
    }
}
 
export default PaymentComponent;
