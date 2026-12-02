import type { Metadata } from "next";
import ReturnPolicyContent from "@/src/app/components/ReturnPolicyContent";

export const metadata: Metadata = {
  title: "Política de Trocas e Devoluções | Agape Streetwear",
  description:
    "Consulte as condições de trocas, devoluções, direito de arrependimento e atendimento por defeito da Agape Streetwear.",
};

export default function ReturnPolicyPage() {
  return <ReturnPolicyContent />;
}
