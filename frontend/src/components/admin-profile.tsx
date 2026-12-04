import * as React from "react";
import {
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { toast } from "sonner";

/**
 * Full-stack Admin Company Profile Management View.
 * Coordinates company details hydration, live enterprise logo uploads,
 * GSTIN, business email, tagline, and warehouse address.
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
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("");
  const [stateCode, setStateCode] = React.useState("");
  const [pan, setPan] = React.useState("");
  const [photoUrl, setPhotoUrl] = React.useState("");

  // Sync state when user data is ready or changes
  React.useEffect(() => {
    if (user) {
      setCompanyName(user.companyName || "GOKUL ENTERPRISES");
      setEmail(user.email || "camphorgopal@gmail.com");
      setGstin(user.gstin || "33ACHPG4958J1ZF");
      setTagline(user.tagline || "");
      setAddress(user.address || "286-B,TELUGUBRAMIN STREET");
      setCity(user.city || "COIMBATORE-1");
      setState(user.state || "Tamil Nadu");
      setStateCode(user.stateCode || "33");
      setPan(user.pan || (user.gstin && user.gstin.length >= 12 ? user.gstin.substring(2, 12) : "ACHPG4958J"));
      setPhotoUrl(user.photo || "");
    }
  }, [user]);

  // Handle GSTIN update and auto-extract PAN if applicable
  const handleGstinChange = (val: string) => {
    const upper = val.toUpperCase();
    setGstin(upper);
    if (upper.length >= 12) {
      const derivedPan = upper.substring(2, 12);
      if (!pan || pan === gstin.substring(2, 12)) {
        setPan(derivedPan);
      }
    }
  };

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
        companyName: companyName.trim() || user?.companyName || "GOKUL ENTERPRISES",
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        tagline: tagline.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        stateCode: stateCode.trim(),
        pan: pan.trim().toUpperCase(),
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
        companyName: companyName.trim() || user?.companyName || "GOKUL ENTERPRISES",
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        tagline: tagline.trim(),
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        stateCode: stateCode.trim(),
        pan: pan.trim().toUpperCase(),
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
        city: city.trim(),
        state: state.trim(),
        stateCode: stateCode.trim(),
        pan: pan.trim().toUpperCase(),
        photo: photoUrl,
      });
      toast.success("Company profile saved successfully");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update company profile";
      toast.error(msg);
    }
  };

  const hasProfileChanges =
    companyName.trim() !== (user?.companyName || "GOKUL ENTERPRISES") ||
    email.trim() !== (user?.email || "camphorgopal@gmail.com") ||
    gstin.trim().toUpperCase() !== (user?.gstin || "33ACHPG4958J1ZF") ||
    tagline.trim() !== (user?.tagline || "") ||
    address.trim() !== (user?.address || "286-B,TELUGUBRAMIN STREET") ||
    city.trim() !== (user?.city || "COIMBATORE-1") ||
    state.trim() !== (user?.state || "Tamil Nadu") ||
    stateCode.trim() !== (user?.stateCode || "33") ||
    pan.trim().toUpperCase() !== (user?.pan || "ACHPG4958J");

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
                Company Profile & GST Billing Coordinates
              </CardTitle>
            </div>
          </CardHeader>

          <form onSubmit={handleProfileSubmit}>
            <CardContent className="space-y-6">
           

              {/* Company Identity Fields */}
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
                    placeholder="e.g. GOKUL ENTERPRISES"
                    className="h-10 text-sm font-semibold"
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
                    placeholder="e.g. camphorgopal@gmail.com"
                    className="h-10 text-sm"
                  />
                 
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
              </div>

              {/* Address Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 border-t border-border/60 pt-4">
                {/* Street Address (Row 2) */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-address" className="text-xs font-semibold">
                    Street Address (Row 2 in Invoice)
                  </Label>
                  <Input
                    id="company-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 286-B,TELUGUBRAMIN STREET"
                    className="h-10 text-sm uppercase"
                  />
                 
                </div>

                {/* City / Location (Row 3) */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-city" className="text-xs font-semibold">
                    City / Town (Row 3 in Invoice)
                  </Label>
                  <Input
                    id="company-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. COIMBATORE-1"
                    className="h-10 text-sm uppercase"
                  />
                
                </div>
              </div>

              {/* GST & Tax Coordinates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 border-t border-border/60 pt-4">
                {/* GSTIN */}
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                  <Label htmlFor="company-gstin" className="text-xs font-semibold">
                    GSTIN / Tax ID
                  </Label>
                  <Input
                    id="company-gstin"
                    value={gstin}
                    onChange={(e) => handleGstinChange(e.target.value)}
                    placeholder="33ACHPG4958J1ZF"
                    maxLength={15}
                    className="h-10 text-sm font-mono uppercase tracking-wide"
                  />
                 
                </div>

                {/* State Name */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-state" className="text-xs font-semibold">
                    State Name
                  </Label>
                  <Input
                    id="company-state"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="Tamil Nadu"
                    className="h-10 text-sm"
                  />
                 
                </div>

                {/* State Code */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-state-code" className="text-xs font-semibold">
                    State Code
                  </Label>
                  <Input
                    id="company-state-code"
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    placeholder="33"
                    maxLength={2}
                    className="h-10 text-sm font-mono"
                  />
                
                </div>

                {/* PAN */}
                <div className="space-y-1.5">
                  <Label htmlFor="company-pan" className="text-xs font-semibold">
                    Company PAN
                  </Label>
                  <Input
                    id="company-pan"
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    placeholder="ACHPG4958J"
                    maxLength={10}
                    className="h-10 text-sm font-mono uppercase"
                  />
                 
                </div>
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
      </div>
    </div>
  );
}
