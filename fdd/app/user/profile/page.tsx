import AccountCard from '../account-card';
import { Metadata } from "next";
import { auth } from "@/auth";
import { getUserById } from "@/lib/actions/user.actions";
import { redirect } from "next/navigation";
import ProfileForm from "./profile-form";
import { SERVER_URL } from "@/lib/constants";
import ViewedProductsSetting from "./viewed-products-setting";
import WishlistSetting from "./wishlist-setting";

export const metadata: Metadata = {
  title: "Customer Profile",
};

const Profile = async () => {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in?callbackUrl=/user/profile");
  const user = await getUserById(session.user.id);

  return (
    <AccountCard className="max-w-lg">
      <h1 className="h2-bold">Customer Profile</h1>
      <div className="bg-muted px-4 py-3">
        <p className="text-sm text-muted-foreground">Discount points</p>
        <p className="text-2xl font-semibold">{user.rewardPoints}</p>
      </div>
      <div className="bg-muted px-4 py-3 space-y-1">
        <p className="text-sm text-muted-foreground">Account credit</p>
        <p className="text-2xl font-semibold">${Number(user.accountCredit).toFixed(2)}</p>
      </div>
      <div className="border p-4 space-y-2">
        <h2 className="font-semibold">Refer a friend</h2>
        <p className="text-sm text-muted-foreground">
          Share this link. After your friend completes a verified purchase with at least one item, you receive $5 credit and 5 points.
        </p>
        <code className="block break-all bg-muted p-2 text-sm">{SERVER_URL}/sign-up?ref={user.referralCode}</code>
        <p className="text-xs text-muted-foreground">Your friend gets $5 automatic credit and 5 points, and can also use NEW_CUSTOMER for 15% off.</p>
      </div>
      <ProfileForm
        name={user.name}
        email={user.email}
        hasPassword={Boolean(user.password)}
      />
      <ViewedProductsSetting initialValue={user.showViewedProducts} />
      <WishlistSetting initialValue={user.showWishlist} />
    </AccountCard>
  );
};

export default Profile;
