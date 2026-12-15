import { Composition } from "remotion";
import { ProductPromo } from "./ProductPromo";
import type { ProductPromoProps } from "./types";

const defaultProps: ProductPromoProps = {
  brandName: "Product Launch",
  cta: "Visit the site",
  description: "A short product promo generated from a URL.",
  heroImage: null,
  hook: "Turn attention into action",
  hostname: "example.com",
  valueProps: ["Sharper story", "Better reach", "Faster decisions"],
  voiceoverSrc: null
};

export function RemotionRoot() {
  return (
    <Composition
      component={ProductPromo}
      defaultProps={defaultProps}
      durationInFrames={900}
      fps={30}
      height={1920}
      id="ProductPromo"
      width={1080}
    />
  );
}
