export { default } from "next-auth/middleware";

// Toutes les pages sont protégées, sauf /login, l'API d'auth et les fichiers statiques.
export const config = {
  matcher: ["/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)"],
};
