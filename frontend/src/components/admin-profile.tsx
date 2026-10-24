import * as React from "react";
import {
  Building2,
  CheckCircle2,
  Loader2,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  useCurrentUser,
  useUpdateProfileMutation,
  useUploadProfilePhotoMutation,
} from "@/hooks/useAuth";
import { useAuthStore } from "@/store/useAuthStore";
import { ProfileHero } from "@/components/profile/profile-hero";
import { ChangePasswordCard } from "@/components/profile/change-password-card";
import { toast } from "sonner";

/**
 * Full-stack Admin Company Profile Management View.
 * Coordinates company details hydration, live enterprise logo uploads,
 * GSTIN, business email, tagline, warehouse address, and password rotation.
 * Strictly complies with Rule 1 (code splitting), Rule 2 (<600 lines), Rule 4 (tokens only), Rule 7 (TanStack Query + Zustand).
 */
export function AdminProfile() {
  const { user: storeUser } = useAuthStore();
  const { data: userData, isLoading: isUserLoading } = useCurrentUser();
  const user = storeUser || userData?.user || null;

  // Mutations (Rule 7)
  const updateProfileMutation = useUpdateProfileMutation();
  const uploadPhotoMutation = useUploadProfilePhotoMutation();

  // Company profile details state
  const [companyName, setCompanyName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [gstin, setGstin] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [photoUrl, setPhotoUrl] = React.useState("");

  // Sync state when user data is ready or changes
  React.useEffect(() => {
    if (user) {
      setCompanyName(user.companyName || "Gopal Karpooram");
      setEmail(user.email || "");
      setGstin(user.gstin || "");
      setTagline(user.tagline || "");
      setAddress(user.address || "");
      setPhotoUrl(user.photo || "");
    }
  }, [user]);

  // Handle Logo File Upload (Uploads WebP & immediately updates profile so sidebar reflects logo)
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (JPG, PNG, WebP)");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be under 5MB");
      return;
    }

    try {
      const res = await uploadPhotoMutation.mutateAsync(file);
      setPhotoUrl(res.photoUrl);

      // Auto-save the new logo directly to the company profile so sidebar and header update immediately
      await updateProfileMutation.mutateAsync({
        companyName: companyName.trim() || user?.companyName || "Gopal Karpooram",
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        tagline: tagline.trim(),
        address: address.trim(),
        photo: res.photoUrl,
      });

      toast.success("Company logo updated successfully");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload company logo";
      toast.error(msg);
    }
  };

  // Handle Logo Removal
  const handleRemovePhoto = async () => {
    try {
      setPhotoUrl("");
      await updateProfileMutation.mutateAsync({
        companyName: companyName.trim() || user?.companyName || "Gopal Karpooram",
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        tagline: tagline.trim(),
        address: address.trim(),
        photo: "",
      });
      toast.success("Company logo removed");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to remove logo";
      toast.error(msg);
    }
  };

  // Handle Company Profile Details Save
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      toast.error("Company name cannot be empty");
      return;
    }

    try {
      await updateProfileMutation.mutateAsync({
        companyName: companyName.trim(),
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        tagline: tagline.trim(),
        address: address.trim(),
        photo: photoUrl,
      });
      toast.success("Company profile saved successfully");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update company profile";
      toast.error(msg);
    }
  };

  const hasProfileChanges =
    companyName.trim() !== (user?.companyName || "Gopal Karpooram") ||
    email.trim() !== (user?.email || "") ||
    gstin.trim().toUpperCase() !== (user?.gstin || "") ||
    tagline.trim() !== (user?.tagline || "") ||
    address.trim() !== (user?.address || "");

  if (isUserLoading && !user) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Company Profile Hero Banner Card */}
      <ProfileHero
        user={user}
        photoUrl={photoUrl}
        isUploading={uploadPhotoMutation.isPending}
        onPhotoUpload={handlePhotoUpload}
        onRemovePhoto={handleRemovePhoto}
      />

      {/* 2. Main Company Profile & Password Cards - Full Width */}
      <div className="w-full space-y-6 sm:space-y-8">
        {/* Card: Company Profile Details */}
        <Card className="w-full border-border bg-card shadow-xs">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-primary" />
              <CardTitle className="text-base font-bold sm:text-lg">
                Company Profile
              </CardTitle>
            </div>
            <CardDescription className="text-xs sm:text-sm">
              Manage enterprise identity, official contact coordinates, GST registration, and warehouse address.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleProfileSubmit}>
            <CardContent className="space-y-4 sm:space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                {/* Company Name */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-name" className="text-xs font-semibold">
                    Company / Enterprise Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="company-name"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Gopal Karpooram Industries"
                    className="h-10 text-sm"
                    required
                  />
                </div>

                {/* Mobile Phone (Read-only primary credential) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="company-phone" className="text-xs font-semibold">
                      Registered Contact Phone
                    </Label>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                      <Lock className="size-3 text-muted-foreground/70" /> Primary Login Credential
                    </span>
                  </div>
                  <Input
                    id="company-phone"
                    value={`+91 ${user?.phone || ""}`}
                    disabled
                    className="h-10 text-sm bg-muted/50 cursor-not-allowed font-mono text-muted-foreground"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Phone numbers serve as unique authentication handles and cannot be edited directly.
                  </p>
                </div>

                {/* Business Email */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-email" className="text-xs font-semibold">
                    Official Business Email
                  </Label>
                  <Input
                    id="company-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. contact@gopalkarpooram.com"
                    className="h-10 text-sm"
                  />
                </div>

                {/* GSTIN */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-gstin" className="text-xs font-semibold">
                    GSTIN / Tax Identification No.
                  </Label>
                  <Input
                    id="company-gstin"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="e.g. 33AAAAA0000A1Z5"
                    maxLength={15}
                    className="h-10 text-sm font-mono uppercase tracking-wide"
                  />
                </div>
              </div>

              {/* Tagline / Nature of Business */}
              <div className="space-y-1.5">
                <Label htmlFor="company-tagline" className="text-xs font-semibold">
                  Tagline / Nature of Business
                </Label>
                <Input
                  id="company-tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Camphor Manufacturing & Wholesale Distribution"
                  className="h-10 text-sm"
                />
              </div>

              {/* Registered Office / Warehouse Address */}
              <div className="space-y-1.5">
                <Label htmlFor="company-address" className="text-xs font-semibold">
                  Registered Office / Warehouse Address
                </Label>
                <Textarea
                  id="company-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Door number, industrial estate, dispatch warehouse unit, city, state, pincode..."
                  rows={3}
                  className="text-sm resize-none"
                />
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-end border-t border-border/60 pt-4">
              <Button
                type="submit"
                disabled={!hasProfileChanges || updateProfileMutation.isPending}
                className="gap-2 text-xs font-semibold"
              >
                {updateProfileMutation.isPending ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Saving changes...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5" />
                    Save Company Profile
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>

        {/* Card: Change Password */}
        <ChangePasswordCard />
      </div>
    </div>
  );
}
