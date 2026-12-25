import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  Share2,
  Check,
  MapPin,
  MessageCircle,
  FileText,
  Tag,
} from 'lucide-react';
import { Seo } from '@/components/seo/Seo';
import { Footer } from '@/components/layout/Footer';
import { useCmsStore, trackCtaClick, trackPageView } from '@/lib/cmsStore';
import { buildArticleSchemas, slugifyTitle } from '@/lib/articleSeo';
import { companyData } from '@/data/company';
import { getWhatsAppUrl } from '@/lib/whatsapp';

interface ArticleDetailPageProps {
  articleKey: string;
  onNavigateHome: (sectionHash?: string) => void;
  onSelectArticle: (articleKey: string) => void;
}

function estimateReadTime(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export const ArticleDetailPage: React.FC<ArticleDetailPageProps> = ({
  articleKey,
  onNavigateHome,
  onSelectArticle,
}) => {
  const { articles } = useCmsStore();
  const [copied, setCopied] = useState(false);

  const normalizedKey = articleKey.toLowerCase();
  const article = articles.find(
    (a) =>
      a.slug.toLowerCase() === normalizedKey ||
      String(a.id) === normalizedKey
  );

  // Prioritaskan artikel terbit terkait dengan kategori yang sama (internal linking SEO)
  const publishedOthers = articles.filter(
    (a) => a.id !== article?.id && a.status === 'published'
  );
  const relatedArticles = article
    ? [
        ...publishedOthers.filter((a) => a.category === article.category),
        ...publishedOthers.filter((a) => a.category !== article.category),
      ].slice(0, 4)
    : [];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    trackPageView();
  }, [articleKey]);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : import.meta.env.VITE_SITE_URL || 'https://cordovacomp.vercel.app';

  const handleCopyLink = () => {
    if (!article) return;
    const shareUrl = `${origin}/berita/${article.slug}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  if (!article) {
    return (
      <div className="min-h-screen bg-white font-['Poppins'] flex flex-col justify-between">
        <Seo title="Artikel Tidak Ditemukan — Cordova Super Store" />
        <header className="w-full bg-white border-b border-neutral-200/80 sticky top-0 z-30">
          <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-[104px] h-16 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onNavigateHome('#berita')}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-neutral-600 hover:text-blue-900 transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} />
              <span>Kembali ke News Room</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateHome()}
              className="h-8 cursor-pointer"
            >
              <img
                src="/images/logo-color.png"
                alt="Cordova Super Store"
                className="h-full w-auto object-contain"
              />
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-20">
          <div className="max-w-md w-full text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#EEF6FD] text-[#14355A] flex items-center justify-center mx-auto mb-4">
              <FileText size={22} />
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-blue-900 mb-2">
              Artikel Tidak Ditemukan
            </h1>
            <p className="text-sm text-neutral-500 leading-relaxed mb-6">
              Berita yang Anda cari mungkin telah dihapus atau tautannya sudah berubah.
            </p>
            <button
              type="button"
              onClick={() => onNavigateHome('#berita')}
              className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#10448f] hover:bg-[#0d3774] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} />
              <span>Kembali ke News Room</span>
            </button>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  const readMinutes = estimateReadTime(article.content);
  const blocks = article.content
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const canonicalArticleUrl = `${origin}/berita/${article.slug}`;
  const fullImageUrl = article.image.startsWith('http')
    ? article.image
    : `${origin}${article.image}`;
  const seoTitle = article.seoTitle?.trim() || `${article.title} — Cordova Super Store`;
  const seoDescription = article.metaDescription?.trim() || article.excerpt;
  const allKeywords = Array.from(
    new Set([
      ...(article.focusKeyword ? [article.focusKeyword] : []),
      ...(article.keywords || []),
    ])
  );

  const schemas = buildArticleSchemas(article, origin);

  const shareWhatsAppUrl = `https://wa.me/?text=${encodeURIComponent(
    `${article.title}\n\nBaca selengkapnya di Cordova News Room:\n${canonicalArticleUrl}`
  )}`;

  const consultWhatsAppUrl = getWhatsAppUrl(
    companyData.contact.whatsappAdmin1.number,
    `Halo Admin Cordova Super Store, saya membaca artikel "${article.title}" dan ingin berkonsultasi lebih lanjut.`
  );

  return (
    <div className="min-h-screen bg-white text-neutral-900 font-['Poppins'] flex flex-col">
      <Seo
        title={seoTitle}
        description={seoDescription}
        image={fullImageUrl}
        imageAlt={article.imageAlt || article.title}
        url={canonicalArticleUrl}
        keywords={allKeywords.join(', ')}
        type="article"
        articleMeta={{
          publishedTime: article.publishedAt,
          modifiedTime: article.updatedAt,
          section: article.category,
          author: article.author,
          tags: allKeywords,
        }}
        structuredData={schemas}
      />

      {/* Sticky Editorial Header */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-neutral-200/80 sticky top-0 z-30">
        <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-[104px] h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <a
              href="/#berita"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome('#berita');
              }}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-neutral-600 hover:text-[#10448f] transition-colors shrink-0"
            >
              <ArrowLeft size={16} />
              <span>News Room</span>
            </a>
            <span className="hidden sm:inline-block w-px h-4 bg-neutral-200" />
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="hidden sm:flex items-center h-7"
              aria-label="Beranda Cordova Super Store"
            >
              <img
                src="/images/logo-color.png"
                alt="Cordova Super Store Makassar"
                className="h-full w-auto object-contain"
              />
            </a>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check size={14} className="text-[#1F66B5]" />
                  <span>Tautan Disalin</span>
                </>
              ) : (
                <>
                  <Share2 size={14} className="text-neutral-500" />
                  <span>Bagikan</span>
                </>
              )}
            </button>

            <a
              href={consultWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackCtaClick('whatsapp')}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#10448f] hover:bg-[#0d3774] text-white text-xs font-medium transition-colors"
            >
              <MessageCircle size={14} />
              <span>Chat WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Article Content + Right Related Articles Sidebar */}
      <main className="flex-1">
        <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-[104px] pt-10 sm:pt-14 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* LEFT COLUMN: MAIN ARTICLE */}
            <article
              itemScope
              itemType="https://schema.org/NewsArticle"
              className="lg:col-span-8 min-w-0"
            >
              <meta itemProp="datePublished" content={article.publishedAt} />
              <meta itemProp="dateModified" content={article.updatedAt} />

              {/* Draft Preview Notice */}
              {article.status === 'draft' && (
                <div className="mb-5 px-4 py-2.5 rounded-xl bg-[#EEF6FD] border border-[#D8E7F8] text-xs text-[#14355A] font-medium">
                  Pratinjau Draft — artikel ini belum dipublikasikan ke halaman utama News Room.
                </div>
              )}

              {/* Semantic Breadcrumb */}
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-400 mb-5"
              >
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateHome();
                  }}
                  className="hover:text-[#10448f] transition-colors"
                >
                  Beranda
                </a>
                <span>/</span>
                <a
                  href="/#berita"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateHome('#berita');
                  }}
                  className="hover:text-[#10448f] transition-colors"
                >
                  News Room
                </a>
                <span>/</span>
                <span className="text-neutral-600 font-medium">{article.category}</span>
              </nav>

              {/* Category & Featured Pill */}
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span
                  itemProp="articleSection"
                  className="px-3 py-1 rounded-full bg-[#EEF6FD] text-[#14355A] text-[11px] font-semibold uppercase tracking-wider"
                >
                  {article.category}
                </span>
                {article.featured && (
                  <span className="px-3 py-1 rounded-full bg-[#14355A] text-white text-[11px] font-medium">
                    Berita Utama
                  </span>
                )}
              </div>

              {/* Single H1 Headline */}
              <h1
                itemProp="headline"
                className="text-2xl sm:text-3xl lg:text-[34px] font-semibold text-[#14355A] leading-snug sm:leading-[1.28] tracking-tight mb-4"
              >
                {article.title}
              </h1>

              {/* Excerpt / Lead */}
              {article.excerpt && (
                <p
                  itemProp="description"
                  className="text-sm sm:text-base text-neutral-500 leading-relaxed mb-6"
                >
                  {article.excerpt}
                </p>
              )}

              {/* Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-neutral-200/80 mb-8">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-500">
                  <span
                    itemProp="author"
                    className="inline-flex items-center gap-1.5 font-medium text-neutral-800"
                  >
                    <User size={14} className="text-[#1F66B5]" />
                    <span>{article.author}</span>
                  </span>
                  <time
                    dateTime={article.publishedAt}
                    className="inline-flex items-center gap-1.5"
                  >
                    <Calendar size={14} className="text-neutral-400" />
                    <span>{article.date}</span>
                  </time>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} className="text-neutral-400" />
                    <span>{readMinutes} menit baca</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={shareWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-neutral-500 hover:text-[#10448f] transition-colors"
                  >
                    Bagikan ke WhatsApp
                  </a>
                </div>
              </div>

              {/* Hero Cover Image with Descriptive SEO Alt */}
              <figure className="mb-9">
                <div className="w-full aspect-[16/9] rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200/70">
                  <img
                    itemProp="image"
                    src={article.image}
                    alt={article.imageAlt || article.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = '/images/bg-outlet.webp';
                    }}
                  />
                </div>
                <figcaption className="mt-2.5 text-xs text-neutral-400">
                  {article.imageAlt || `Dokumentasi Cordova Super Store Makassar — ${article.category}`}
                </figcaption>
              </figure>

              {/* Article Body */}
              <div
                itemProp="articleBody"
                className="space-y-5 text-[15px] sm:text-base text-neutral-700 leading-[1.85]"
              >
                {blocks.map((block, index) => {
                  if (block.startsWith('## ')) {
                    const headingText = block.replace(/^##\s+/, '');
                    return (
                      <h2
                        key={index}
                        id={slugifyTitle(headingText)}
                        className="text-lg sm:text-xl font-semibold text-[#14355A] pt-3 tracking-tight"
                      >
                        {headingText}
                      </h2>
                    );
                  }

                  if (block.startsWith('> ')) {
                    return (
                      <blockquote
                        key={index}
                        className="my-6 pl-5 py-3 border-l-[3px] border-[#1F66B5] bg-[#F8FAFC] rounded-r-xl text-[#14355A] text-sm sm:text-base italic leading-relaxed"
                      >
                        {block.replace(/^>\s+/, '')}
                      </blockquote>
                    );
                  }

                  return (
                    <p key={index} className="whitespace-pre-line">
                      {block}
                    </p>
                  );
                })}
              </div>

              {/* Topical SEO Keywords / Tags */}
              {allKeywords.length > 0 && (
                <div className="mt-10 pt-6 border-t border-neutral-200/80 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 mr-1">
                    <Tag size={13} />
                    <span>Topik:</span>
                  </span>
                  {allKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-3 py-1 rounded-full bg-neutral-100 text-neutral-600 text-xs font-medium"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              )}

              {/* Consultation Banner */}
              <div className="mt-10 rounded-2xl bg-[#F8FAFC] border border-neutral-200/80 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-1.5">
                  <h3 className="text-base sm:text-lg font-semibold text-[#14355A]">
                    Butuh informasi produk atau layanan terkait?
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-500 flex items-center gap-1.5">
                    <MapPin size={14} className="text-neutral-400 shrink-0" />
                    <span>Jl. Abdullah Dg. Sirua No. 431 Makassar</span>
                  </p>
                </div>

                <a
                  href={consultWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackCtaClick('whatsapp')}
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-[#10448f] hover:bg-[#0d3774] text-white text-xs sm:text-sm font-medium transition-colors shrink-0"
                >
                  <MessageCircle size={16} />
                  <span>Hubungi Admin</span>
                </a>
              </div>
            </article>

            {/* RIGHT COLUMN: STICKY RELATED ARTICLES CARD (CRAWLABLE LINKS) */}
            {relatedArticles.length > 0 && (
              <aside
                aria-label="Related Articles"
                className="lg:col-span-4 lg:sticky lg:top-24"
              >
                <div className="rounded-[24px] border border-neutral-200/85 bg-white p-6 sm:p-7">
                  <h2 className="text-lg sm:text-xl font-semibold text-neutral-900 tracking-tight mb-6">
                    Related Articles
                  </h2>

                  <div className="space-y-6">
                    {relatedArticles.map((item) => (
                      <a
                        key={item.id}
                        href={`/berita/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectArticle(item.slug);
                        }}
                        className="group block w-full text-left focus:outline-none"
                      >
                        <div className="flex items-center text-xs text-neutral-500 mb-1.5">
                          <time dateTime={item.publishedAt}>{item.date}</time>
                          <span
                            className="inline-block w-1 h-1 bg-neutral-300 mx-2.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{estimateReadTime(item.content)} menit baca</span>
                        </div>
                        <h3 className="text-[15px] font-medium text-neutral-900 leading-snug line-clamp-2 group-hover:text-[#10448f] transition-colors">
                          {item.title}
                        </h3>
                      </a>
                    ))}
                  </div>
                </div>
              </aside>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};
