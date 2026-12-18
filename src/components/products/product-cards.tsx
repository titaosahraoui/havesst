import Link from "next/link";
import { ProductCover } from "@/components/products/product-cover";

export type ProductCardData = {
  id: string;
  slug: string;
  name: string;
  image?: string;
  imageAlt: string;
  priceLabel: string;
  href?: string;
};

export function ProductCards({ products, newArrivals = false }: { products: ProductCardData[]; newArrivals?: boolean }) {
  return (
    <div className={`grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4 ${newArrivals ? "mt-12" : "mt-6 md:grid-cols-3"}`}>
      {products.map((product) => (
        <Link key={product.id} href={product.href ?? `/products/${product.slug}`} className="group min-w-0 rounded-[1.5rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-hv-green">
          <ProductCover src={product.image} alt={product.imageAlt} />
          <p className="mt-3 font-semibold group-hover:underline group-hover:underline-offset-4">{product.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{product.priceLabel}</p>
        </Link>
      ))}
    </div>
  );
}
