import { bezpiecznyJsonLd } from "@/lib/seo";

/**
 * Renderuje `<script type="application/ld+json">` przez `dangerouslySetInnerHTML`
 * (zgodnie z dokumentacją Next.js App Router).
 *
 * Przekazywanie tekstu jako `children` do `<script>` w React 19 powoduje podczas
 * hydratacji dopisanie drugiego węzła `<script type="application/ld+json">` w DOM,
 * przez co Google Search Console widzi zduplikowane elementy.
 */
export function JsonLd({ dane }: { dane: unknown }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: dane przechodzą przez bezpiecznyJsonLd (\u003c)
      dangerouslySetInnerHTML={{ __html: bezpiecznyJsonLd(dane) }}
    />
  );
}
