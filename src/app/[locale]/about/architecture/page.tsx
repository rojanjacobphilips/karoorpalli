import { GalleryGrid } from "@/components/GalleryGrid";
import { SimplePage } from "@/components/SimplePage";
import { architecturePhotos, pagesCopy } from "@/content/site";
import { requireLocale } from "@/lib/locale-page";

export default async function Page({ params }: PageProps<"/[locale]/about/architecture">) {
  const locale = await requireLocale(params);
  return (
    <SimplePage locale={locale} {...pagesCopy.architecture}>
      <GalleryGrid locale={locale} images={architecturePhotos} layout="grid" />
    </SimplePage>
  );
}
