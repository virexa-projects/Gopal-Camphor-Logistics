import * as React from "react";
import {
  Building2,
  Calendar,
  FileText,
  Loader2,
  Phone,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SafeImage } from "@/components/ui/safe-image";
import type { AuthUser } from "@/lib/api-client";

interface ProfileHeroProps {
  user: AuthUser | null;
  photoUrl: string;
  isUploading: boolean;
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemovePhoto: () => void;
}

/**
 * Enterprise Hero Banner for the Company Profile Screen (Rule 1 & Rule 3).
 * Renders company logo with WebP preview, registered business badge, and logo controls.
 */
export function ProfileHero({
  user,
  photoUrl,
  isUploading,
  onPhotoUpload,
  onRemovePhoto,
}: ProfileHeroProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Format joined date
  const joinedDate = React.useMemo(() => {
    if (!user?.createdAt) return "Active member";
    try {
      return new Date(user.createdAt).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return "Active member";
    }
  }, [user?.createdAt]);

  const companyTitle = user?.companyName || "Gopal Karpooram";

  return (
    <Card className="overflow-hidden border-border bg-card shadow-sm">
      <div className="h-28 sm:h-36 bg-gradient-to-r from-primary/20 via-primary/10 to-muted border-b border-border/50" />
      <CardContent className="relative px-4 pb-6 pt-0 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between -mt-14 sm:-mt-16">
          {/* Company Logo & Enterprise Info */}
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 text-center sm:text-left">
            <div className="relative group size-28 sm:size-32 shrink-0 rounded-2xl border-4 border-card bg-background shadow-md overflow-hidden">
              <SafeImage
                src={photoUrl}
                alt={companyTitle}
                className="size-full object-cover"
                fallback={
                  <div className="grid size-full place-items-center bg-primary/10 text-primary">
                    <span className="text-3xl font-extrabold font-display">
                      {companyTitle.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                }
              />

              {/* Uploading indicator */}
              {isUploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-xs">
                  <Loader2 className="size-6 animate-spin text-primary" />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  {companyTitle}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary border border-primary/20">
                  <Building2 className="size-3" />
                  Company Profile
                </span>
                {user?.staffId && (
                  <span className="inline-flex items-center rounded-full border border-border bg-muted/60 px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground">
                    {user.staffId}
                  </span>
                )}
              </div>

              <p className="text-xs text-muted-foreground font-medium">
                {user?.tagline || "Manufacturing & Wholesale Distribution"}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-muted-foreground font-mono">
                <span className="inline-flex items-center gap-1">
                  <Phone className="size-3 text-primary" />
                  +91 {user?.phone}
                </span>
                {user?.gstin && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground">
                      <FileText className="size-3 text-muted-foreground" />
                      GST: {user.gstin}
                    </span>
                  </>
                )}
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3" />
                  Registered {joinedDate}
                </span>
              </div>
            </div>
          </div>

          {/* Logo Action Buttons */}
          <div className="flex items-center justify-center sm:justify-end gap-2 pt-2 sm:pt-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={onPhotoUpload}
              className="hidden"
              id="admin-company-logo"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="h-9 gap-1.5 text-xs font-semibold"
            >
              {isUploading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Upload className="size-3.5" />
              )}
              {photoUrl ? "Change Logo" : "Upload Company Logo"}
            </Button>

            {photoUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isUploading}
                onClick={onRemovePhoto}
                className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
                <span className="hidden sm:inline">Remove Logo</span>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
