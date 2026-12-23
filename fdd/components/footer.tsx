import Image from "next/image";
import { CookieSettings } from './cookie-preferences';
import { APP_NAME} from "@/lib/constants";
import Link from "next/link";
import AdvertiserBanner from '@/components/advertiser-banner';

const Footer = async () =>{
    const currentYear = new Date().getFullYear();
    return (<footer className="margframe">
        <AdvertiserBanner tier='Bronze' className='px-5 pt-5' />
        <div className="flex flex-col items-center gap-3 p-5">
            <Link href="/" aria-label="Sole Shoe Footwear home">
                <Image src="/images/soleshoefootwearlogo.webp" width={88} height={88} alt="Sole Shoe Footwear" />
            </Link>
            <div className="flex-center gap-1">
                {currentYear}{' '}
                <span className="font-great-vibes text-xl">{APP_NAME}</span>
                . All Rights Reserved
            </div>
            <CookieSettings />
            <nav aria-label="Footer links" className="footer-link-columns">
                <Link href="/contact-us" className="footer-promotion-button contact-us-button">
                    <span className="sr-only">Contact Us</span>
                </Link>
                <Link href="/search" className="footer-promotion-button explore-button">
                    <span className="sr-only">Explore</span>
                </Link>
                <Link href="/faq" className="footer-promotion-button faq-button">
                    <span className="sr-only">FAQ</span>
                </Link>
            </nav>
            <nav aria-label="Footer promotions" className="footer-promotion-buttons">
                <Link href="/advertise" className="footer-promotion-button advertise-button">
                    <span className="sr-only">Advertise With Us</span>
                </Link>
                <Link href="/affiliates" className="footer-promotion-button affiliates-button">
                    <span className="sr-only">Affiliates</span>
                </Link>
                <Link href="/legal-policies" className="footer-promotion-button legalpolicies-button">
                    <span className="sr-only">Legal Policies</span>
                </Link>
            </nav>
        </div>
    </footer>);
}

export default Footer;
