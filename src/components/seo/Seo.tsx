import React from 'react';
import { Helmet } from 'react-helmet-async';
import { getLocalBusinessSchema } from '@/lib/seo';

interface ArticleSeoMeta {
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  author?: string;
  tags?: string[];
}

interface SeoProps {
  title?: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  url?: string;
  keywords?: string;
  type?: 'website' | 'article';
  articleMeta?: ArticleSeoMeta;
  structuredData?: Record<string, unknown>[];
}

export const Seo: React.FC<SeoProps> = ({
  title = 'Cordova Super Store — Untuk Ibadah Terbaikmu | One-Stop Islamic Store Makassar',
  description = "One-Stop Islamic Store di Makassar sejak 1998. Menyediakan Al-Qur'an, buku Islami, busana Muslim, perlengkapan ibadah, hingga oleh-oleh haji & umrah.",
  image,
  imageAlt = 'Cordova Super Store Makassar',
  url,
  keywords,
  type = 'website',
  articleMeta,
  structuredData,
}) => {
  const currentOrigin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : import.meta.env.VITE_SITE_URL || 'https://cordovacomp.vercel.app';

  const canonicalUrl =
    url || (typeof window !== 'undefined' ? window.location.href : currentOrigin);
  const ogImageUrl = image || `${currentOrigin}/og-image.jpg`;
  const schemas = structuredData ?? [getLocalBusinessSchema(currentOrigin)];

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="title" content={title} />
      <meta name="description" content={description} />
      {keywords && <meta name="keywords" content={keywords} />}
      <meta name="robots" content="index, follow, max-image-preview:large" />
      <link rel="canonical" href={canonicalUrl} />

      {/* Open Graph / WhatsApp / Facebook */}
      <meta property="og:site_name" content="Cordova Super Store Makassar" />
      <meta property="og:locale" content="id_ID" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImageUrl} />
      <meta property="og:image:secure_url" content={ogImageUrl} />
      <meta property="og:image:alt" content={imageAlt} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:type" content={type} />

      {type === 'article' && articleMeta?.publishedTime && (
        <meta
          property="article:published_time"
          content={articleMeta.publishedTime}
        />
      )}
      {type === 'article' && articleMeta?.modifiedTime && (
        <meta
          property="article:modified_time"
          content={articleMeta.modifiedTime}
        />
      )}
      {type === 'article' && articleMeta?.section && (
        <meta property="article:section" content={articleMeta.section} />
      )}
      {type === 'article' && articleMeta?.author && (
        <meta property="article:author" content={articleMeta.author} />
      )}
      {type === 'article' &&
        articleMeta?.tags?.map((tag) => (
          <meta key={tag} property="article:tag" content={tag} />
        ))}

      {/* Twitter / Telegram */}
      <meta
        name="twitter:card"
        content={type === 'article' ? 'summary_large_image' : 'summary'}
      />
      <meta name="twitter:url" content={canonicalUrl} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImageUrl} />
      <meta name="twitter:image:alt" content={imageAlt} />

      {/* JSON-LD Structured Data */}
      {schemas.map((schema, idx) => (
        <script key={idx} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
};
