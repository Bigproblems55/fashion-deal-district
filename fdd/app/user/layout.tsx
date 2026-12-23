import { APP_NAME } from "@/lib/constants";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import Menu from "@/components/shared/header/menu";
import MainNav from "./main-nav";
export default async function UserLayout({ children }: LayoutProps<"/">) {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  return (
    <>
    <div className="flex flex-col">
        <div className="border-b container mx-auto">
            <div className="flex min-h-16 flex-wrap items-center gap-y-2 px-4 py-2">
                <Link href="/" className="w-22">
                <Image src="/images/soleshoefootwearlogo.webp" 
                    height={48}
                    width={48}
                    alt={APP_NAME}
                />
                </Link>
                <MainNav className="order-last w-full justify-center lg:order-none lg:mx-6 lg:w-auto"/>
                <div className="ml-auto items-center flex space-x-4">
                    <Menu />
                </div>
            </div>
        </div>
        <div className="flex-1 space-y-4 p-8 pt-6 container mx-auto">
            {children}
        </div>
    </div>
    </>
  );
}