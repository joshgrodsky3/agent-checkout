import type { Product } from "@/lib/types";

const FILL: Record<string, string> = {
  blue: "#2f6fc4",
  green: "#3d8b57",
  red: "#c4443a",
  yellow: "#e3b23c",
  gray: "#8d9693",
  black: "#2a302e",
};

const SHAPES: Record<Product["kind"], React.ReactNode> = {
  mug: (
    <>
      <path
        d="M78 44h12a14 14 0 0 1 0 30H78"
        fill="none"
        stroke="currentColor"
        strokeWidth="8"
      />
      <path
        d="M26 30h54v48a10 10 0 0 1-10 10H36a10 10 0 0 1-10-10z"
        fill="currentColor"
      />
    </>
  ),
  notebook: (
    <>
      <path d="M30 18h54v84H30z" fill="currentColor" />
      <path d="M40 18v84" stroke="#fff" strokeOpacity=".55" strokeWidth="3" />
      <path d="M52 36h22" stroke="#fff" strokeWidth="4" />
    </>
  ),
  lamp: (
    <>
      <path
        d="M30 98h42M50 98L38 64l30-30"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
      />
      <path d="M58 20l30 30-34 6z" fill="currentColor" />
    </>
  ),
  bottle: (
    <>
      <path d="M50 14h20v14H50z" fill="currentColor" fillOpacity=".6" />
      <path
        d="M44 32h32l6 12v52a6 6 0 0 1-6 6H44a6 6 0 0 1-6-6V44z"
        fill="currentColor"
      />
    </>
  ),
  tote: (
    <>
      <path
        d="M44 44V32a16 16 0 0 1 32 0v12"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
      />
      <path d="M28 42h64l6 58H22z" fill="currentColor" />
    </>
  ),
  warranty: (
    <>
      <path
        d="M60 16l34 12v28c0 24-16 38-34 46-18-8-34-22-34-46V28z"
        fill="currentColor"
      />
      <path d="M46 58l10 10 20-21" fill="none" stroke="#fff" strokeWidth="7" />
    </>
  ),
};

export function ProductImage({ product }: { product: Product }) {
  return (
    <svg
      className="product-image"
      viewBox="0 0 120 120"
      style={{ color: product.color ? FILL[product.color] : "#5b6661" }}
      aria-hidden="true"
    >
      {SHAPES[product.kind]}
    </svg>
  );
}
