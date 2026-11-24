import { ComingSoon } from "@/components/shell/coming-soon";
import { upcoming } from "@/components/shell/nav";

export default function McpPage() {
  // biome-ignore lint/style/noNonNullAssertion: static key defined in nav.ts
  return <ComingSoon {...upcoming["account/mcp"]!} />;
}
