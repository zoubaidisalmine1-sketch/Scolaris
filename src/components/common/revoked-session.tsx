"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function RevokedSession() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 text-center">
          <h1 className="text-xl font-semibold">Accès à l’école suspendu</h1>
          <p className="text-sm text-muted-foreground">
            Cette école est suspendue ou archivée. Votre session ne peut plus accéder à ses données.
          </p>
          <Button onClick={() => signOut({ callbackUrl: "/login" })}>Se déconnecter</Button>
        </CardContent>
      </Card>
    </main>
  );
}
