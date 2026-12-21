import * as React from "react";
import { useFormik } from "formik";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validateWithZod, clientLoginSchema } from "@/lib/zod-formik";
import { useLoginMutation } from "@/hooks/useAuth";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { resolvePostLoginRedirect } from "@/lib/field-route-guard";
import type { AuthUser } from "@/lib/api-client";
import type { DeviceMode } from "@/lib/device-auth-api";
import { DeviceVerification } from "@/components/auth/device-verification";

interface LoginFormProps {
  onSuccess?: (() => void) | undefined;
  redirectPath?: string | undefined;
}

export function LoginForm({ onSuccess, redirectPath }: LoginFormProps) {
  const navigate = useNavigate();
  const loginMutation = useLoginMutation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [apiError, setApiError] = React.useState<string | null>(null);
  // Set after a correct password: the passkey step must finish before any session exists.
  const [deviceMode, setDeviceMode] = React.useState<DeviceMode | null>(null);
  const didFinishRef = React.useRef(false);

  const finishSignIn = React.useCallback(
    (user: AuthUser, message?: string) => {
      if (didFinishRef.current) return;
      didFinishRef.current = true;
      // Notify parent page before navigating so LoginPage's effect does not issue a competing navigate().
      onSuccess?.();
      toast.success(message || `Welcome back, ${user.name || user.phone}!`);
      const target = resolvePostLoginRedirect(user, redirectPath);
      navigate({ to: target as never, replace: true });
    },
    [navigate, onSuccess, redirectPath]
  );

  const formik = useFormik({
    initialValues: {
      phone: "",
      password: "",
    },
    validate: validateWithZod(clientLoginSchema),
    onSubmit: async (values) => {
      setApiError(null);
      try {
        const result = await loginMutation.mutateAsync({
          phone: values.phone.trim(),
          password: values.password.trim(),
        });

        if (result.step === "device") {
          setDeviceMode(result.deviceMode ?? "register");
          return;
        }
        // Defensive: a backend without device binding would return the user directly.
        if (result.user) finishSignIn(result.user, result.message);
      } catch (err: unknown) {
        const msg = err instanceof Error && err.message ? err.message : "Invalid phone number or password.";
        setApiError(msg);
        toast.error(msg);
      }
    },
  });

  if (deviceMode) {
    return (
      <DeviceVerification
        initialMode={deviceMode}
        onSuccess={finishSignIn}
        onBack={() => {
          didFinishRef.current = false;
          setDeviceMode(null);
          formik.setFieldValue("password", "");
        }}
      />
    );
  }

  return (
    <form onSubmit={formik.handleSubmit} noValidate className="space-y-4">
      {apiError && (
        <div role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs font-medium text-destructive">
          {apiError}
        </div>
      )}

      {/* Phone Number Input */}
      <div>
        <label htmlFor="login-phone" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Phone Number <span className="text-destructive">*</span>
        </label>
        <Input
          id="login-phone"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="98765 43210"
          value={formik.values.phone}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className="mt-1.5 h-11"
          startAdornment={<span className="pl-3 pr-2 text-xs font-medium text-muted-foreground">+91</span>}
          error={formik.touched.phone && formik.errors.phone ? formik.errors.phone : undefined}
        />
      </div>

      {/* Password Input */}
      <div>
        <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Password <span className="text-destructive">*</span>
        </label>
        <Input
          id="login-password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Enter your password"
          value={formik.values.password}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className="mt-1.5 h-11"
          endAdornment={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="grid w-10 place-items-center text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
          error={formik.touched.password && formik.errors.password ? formik.errors.password : undefined}
        />
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={loginMutation.isPending}
        className="mt-2 h-11 w-full gap-2 font-semibold"
      >
        <LogIn className="size-4" />
        {loginMutation.isPending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
