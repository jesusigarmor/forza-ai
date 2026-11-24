import Image from "next/image";
import type { ReactNode } from "react";
import { ForzaMark } from "@/components/brand";

/** Full-bleed photo with the auth card on the right (approved login design). */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      <Image src="/mdvp.webp" alt="" fill priority sizes="100vw" className="object-cover object-[30%_center]" />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,10,10,0)_30%,rgba(10,10,10,.55)_62%,rgba(10,10,10,.88)_100%)] max-md:bg-[rgba(10,10,10,.6)]"
      />
      <header className="relative flex items-center gap-2 px-8 py-6 font-semibold">
        <ForzaMark />
        Forza
      </header>
      <div className="relative flex flex-1 items-center justify-end px-4 pb-16 md:px-[8vw]">
        <main className="flex w-full max-w-[380px] flex-col gap-[18px]">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.03em] text-balance">{title}</h1>
            {subtitle && <p className="text-muted">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3.5 rounded-[20px] border border-border bg-card/90 p-[22px] backdrop-blur-sm">
      {children}
    </div>
  );
}

export function OrDivider() {
  return (
    <div className="flex items-center gap-2.5 text-xs text-subtle">
      <span className="h-px flex-1 bg-border-strong" />
      or
      <span className="h-px flex-1 bg-border-strong" />
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"
      />
      <path
        fill="#34A853"
        d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"
      />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" />
      <path
        fill="#EA4335"
        d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"
      />
    </svg>
  );
}
