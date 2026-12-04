import { expoClient } from "@better-auth/expo/client";
import { emailOTPClient, magicLinkClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import * as SecureStore from "expo-secure-store";
import { API_URL, APP_SCHEME } from "./config";

/**
 * Signing in and the session. The session cookie is kept in the iPhone's keychain, never in
 * plain storage, and is sent with each API request by `api.tsx`.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({ scheme: APP_SCHEME, storagePrefix: APP_SCHEME, storage: SecureStore }),
    magicLinkClient(),
    emailOTPClient(),
  ],
});
