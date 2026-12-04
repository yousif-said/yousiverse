/**
 * Where the API lives. A build sets `EXPO_PUBLIC_API_URL`; without it the app talks to the web
 * app running on this computer, which is what a simulator reaches at `localhost`.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";

/** The app's address scheme, as `app.json` and the server's trusted origins have it. */
export const APP_SCHEME = "yousiverse";
