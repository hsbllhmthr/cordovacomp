import type { CmsArticle } from '@/lib/cmsStore';

export interface SeoCheckItem {
  id: string;
  label: string;
  passed: boolean;
  hint: string;
}

export interface ArticleSeoAnalysis {
  score: number;
  grade: 'Optimal' | 'Cukup' | 'Perlu Optimasi';
  wordCount: number;
  effectiveTitle: string;
  effectiveDescription: string;
  effectiveSlug: string;
  checks: SeoCheckItem[];
}

export function slugifyTitle(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 72);
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function analyzeArticleSeo(input: {
  title: string;
  slug?: string;
  seoTitle?: string;
  metaDescription?: string;
  excerpt?: string;
  content?: string;
  focusKeyword?: string;
  imageAlt?: string;
}): ArticleSeoAnalysis {
  const effectiveTitle = (input.seoTitle?.trim() || input.title.trim());
  const effectiveDescription = (
    input.metaDescription?.trim() ||
    input.excerpt?.trim() ||
    ''
  );
  const effectiveSlug = slugifyTitle(input.slug?.trim() || input.title.trim());
  const keyword = (input.focusKeyword || '').trim().toLowerCase();
  const contentText = (input.content || '').trim();
  const wordCount = countWords(contentText);

  const titleLen = effectiveTitle.length;
  const descLen = effectiveDescription.length;
  const firstParagraph = contentText.split(/\n\s*\n/)[0]?.toLowerCase() || '';
  const hasSubheading = /^##\s+/m.test(contentText);
  const keywordSlug = keyword ? slugifyTitle(keyword) : '';

  const checks: SeoCheckItem[] = [
    {
      id: 'title-length',
      label: 'Panjang SEO Title ideal (35–65 karakter)',
      passed: titleLen >= 35 && titleLen <= 65,
      hint: `Saat ini ${titleLen} karakter`,
    },
    {
      id: 'meta-desc',
      label: 'Meta Description informatif (110–160 karakter)',
      passed: descLen >= 110 && descLen <= 160,
      hint: `Saat ini ${descLen} karakter`,
    },
    {
      id: 'keyword-title',
      label: 'Focus Keyword ada di Judul / SEO Title',
      passed: Boolean(keyword) && effectiveTitle.toLowerCase().includes(keyword),
      hint: keyword ? `"${keyword}"` : 'Isi Focus Keyword terlebih dahulu',
    },
    {
      id: 'keyword-slug',
      label: 'Focus Keyword muncul di URL Slug',
      passed: Boolean(keywordSlug) && effectiveSlug.includes(keywordSlug),
      hint: `/berita/${effectiveSlug || 'slug-artikel'}`,
    },
    {
      id: 'keyword-content',
      label: 'Focus Keyword disebut di paragraf awal / isi',
      passed:
        Boolean(keyword) &&
        (firstParagraph.includes(keyword) ||
          contentText.toLowerCase().includes(keyword)),
      hint: firstParagraph.includes(keyword) && keyword
        ? 'Muncul di paragraf pembuka'
        : 'Sertakan kata kunci utama di awal naskah',
    },
    {
      id: 'structure',
      label: 'Struktur artikel rapi (subjudul ## & ≥ 150 kata)',
      passed: hasSubheading && wordCount >= 150,
      hint: `${wordCount} kata · ${hasSubheading ? 'Ada subjudul' : 'Belum ada subjudul ##'}`,
    },
    {
      id: 'image-alt',
      label: 'Alt Text gambar deskriptif terisi',
      passed: Boolean(input.imageAlt?.trim()) && (input.imageAlt?.trim().length || 0) >= 10,
      hint: input.imageAlt?.trim() ? 'Terisi' : 'Tambahkan deskripsi gambar untuk Google Images',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const grade: ArticleSeoAnalysis['grade'] =
    score >= 80 ? 'Optimal' : score >= 55 ? 'Cukup' : 'Perlu Optimasi';

  return {
    score,
    grade,
    wordCount,
    effectiveTitle,
    effectiveDescription,
    effectiveSlug,
    checks,
  };
}

export function buildArticleSchemas(
  article: CmsArticle,
  origin: string
): Record<string, unknown>[] {
  const articleUrl = `${origin}/berita/${article.slug}`;
  const imageUrl = article.image.startsWith('http')
    ? article.image
    : `${origin}${article.image}`;
  const description = article.metaDescription?.trim() || article.excerpt;
  const keywordsList = [
    ...(article.focusKeyword ? [article.focusKeyword] : []),
    ...(article.keywords || []),
  ];

  const newsArticleSchema = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    headline: article.seoTitle?.trim() || article.title,
    description,
    image: [imageUrl],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    inLanguage: 'id-ID',
    articleSection: article.category,
    wordCount: countWords(article.content),
    keywords: keywordsList.join(', '),
    author: {
      '@type': 'Organization',
      name: article.author,
      url: origin,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Cordova Super Store Makassar',
      url: origin,
      logo: {
        '@type': 'ImageObject',
        url: `${origin}/images/logo-color.png`,
      },
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Beranda',
        item: origin,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Cordova News Room',
        item: `${origin}/#berita`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: article.title,
        item: articleUrl,
      },
    ],
  };

  return [newsArticleSchema, breadcrumbSchema];
}
