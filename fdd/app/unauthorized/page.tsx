import {Button} from "@/components/ui/button"
import {Metadata} from "next";
import Link from "next/link";

export const metadata: Metadata = {
    title: "Unauthorized",
    description: "You do not have access to this page."
};

const Unauthorized = () =>{
    return (
        <div className="container mx-auto flex flex-col items-center justify-center space-y-4 h-[calc(100vh-200px)]">
            <h1 className="text-4xl h1-bold">Unauthorized Access</h1>
            <p className="text-muted-foreground">You do not have access rights for this page.</p>
                <Button nativeButton={false} render={
                    <Link href="/">Go Home</Link>
                }>
                </Button>   
        </div>      
    );
};

export default Unauthorized;