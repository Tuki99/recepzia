import LoginForm from "@/components/auth/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="ruby-auth">
      <LoginForm
        next={next && next.startsWith("/") ? next : "/dashboard"}
        showDemos={process.env.NODE_ENV !== "production"}
      />
    </main>
  );
}
