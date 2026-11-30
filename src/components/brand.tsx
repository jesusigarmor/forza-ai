import Image from "next/image";

/** Forza's mark (the カ logo, cropped from public/logo.png). Width follows the 8:5 artwork. */
export function ForzaMark({ size = 20 }: { size?: number }) {
  return (
    <Image
      src="/logo-mark.png"
      alt=""
      width={Math.round(size * 1.6)}
      height={size}
      className="shrink-0 rounded-[3px]"
      priority
    />
  );
}
