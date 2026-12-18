import type { Metadata } from "next";
import { headers } from "next/headers";
import LoginForm from "@/components/auth/LoginForm";
import { brandForHost } from "@/lib/host-brand";

// La marca del login sale del subdominio (gala.recepzia.com → Gala), contra la
// lista cerrada de lib/vertical.ts. Un host desconocido muestra «Recepzia».
async function hostBrand() {
  return brandForHost((await headers()).get("host"));
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await hostBrand()).title };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const brand = await hostBrand();
  return (
    <main className="ruby-auth">
      <LoginForm
        next={next && next.startsWith("/") ? next : "/dashboard"}
        showDemos={process.env.NODE_ENV !== "production"}
        brand={brand}
      />
    </main>
  );
}