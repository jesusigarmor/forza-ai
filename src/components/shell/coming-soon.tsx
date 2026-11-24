import { Card, PageHeader } from "@/components/ui/primitives";

export function ComingSoon({ title, trail, step }: { title: string; trail: string[]; step: string }) {
  return (
    <>
      <PageHeader trail={trail} />
      <div className="mx-auto w-full max-w-[720px] px-6 py-10">
        <Card className="flex flex-col gap-2 p-6">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">{title}</h1>
          <p className="text-sm text-muted">This page arrives with the “{step}” step of the build.</p>
        </Card>
      </div>
    </>
  );
}
