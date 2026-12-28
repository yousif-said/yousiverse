/** Leaves by a full page load, so nothing of the account (an open menu, what was fetched) outlives it. */
export async function signOut() {
  const { authClient } = await import("@/lib/auth-client");
  await authClient.signOut();
  window.location.assign("/");
}
