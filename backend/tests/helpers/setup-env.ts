/**
 * Runs before any test module is imported (vitest setupFiles), so ENV in src/config/env.ts is
 * built from these values instead of the developer's backend/.env.
 */
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_for_device_auth_suite";
process.env.COOKIE_SECRET = "test_cookie_secret_for_device_auth_suite";
process.env.COOKIE_NAME = "token";
process.env.COOKIE_SECURE = "false";
process.env.COOKIE_SAME_SITE = "lax";
process.env.COOKIE_DOMAIN = "";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.WEBAUTHN_ORIGINS = "http://localhost:5173";
process.env.WEBAUTHN_RP_ID = "";
process.env.WEBAUTHN_RP_NAME = "Gopal Karpooram Test";
