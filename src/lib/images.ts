import { publicEnv } from "@/lib/env.public";

const BUCKET = "product-images";

// Paths starting with "/" or "http" are used as-is (seeded brand photos in /public).
// Anything else is a path inside the Supabase "product-images" bucket.
export function productImageUrl(storagePath: string) {
  if (storagePath.startsWith("/") || storagePath.startsWith("http")) {
    return storagePath;
  }
  return `${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${storagePath}`;
}
