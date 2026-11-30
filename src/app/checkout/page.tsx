import Checkout from "../components/checkout";
import Hydrate from "../components/Hydrate";

export default function CheckoutPage() {
  return (
    <Hydrate
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center bg-white px-6 text-center text-black">
          Carregando...
        </div>
      }
    >
      <Checkout />
    </Hydrate>
  );
}