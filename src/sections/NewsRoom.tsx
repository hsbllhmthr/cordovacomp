import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { useCmsStore } from '@/lib/cmsStore';

export const NewsRoom: React.FC = () => {
  const { articles } = useCmsStore();
  const [extraVisible, setExtraVisible] = useState(0);

  const publishedArticles = articles.filter((a) => a.status === 'published');
  if (publishedArticles.length === 0) return null;

  const featuredArticle =
    publishedArticles.find((a) => a.featured) || publishedArticles[0];
  const otherArticles = publishedArticles.filter(
    (a) => a.id !== featuredArticle.id
  );
  const gridArticles = otherArticles.slice(0, 4);
  const archiveArticles = otherArticles.slice(4);
  const visibleArchive = archiveArticles.slice(0, extraVisible);
  const remainingCount = Math.max(0, archiveArticles.length - extraVisible);

  const openArticleDetail = (articleSlug: string, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    window.history.pushState(null, '', `/berita/${encodeURIComponent(articleSlug)}`);
    window.dispatchEvent(new Event('popstate'));
  };

  return (
    <section id="berita" className="w-full bg-white relative font-['Poppins']">
      {/* Kanvas 1440px Center Aligned Sesuai Desain Figma */}
      <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-[104px] pt-16 lg:pt-[87px] pb-20 lg:pb-[115px]">
        {/* Header Section: Informasi Media & Judul Utama */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6 }}
          className="mb-8 lg:mb-10"
        >
          <span className="text-neutral-400 text-xs font-medium uppercase tracking-wider block mb-2">
            INFORMASI MEDIA
          </span>
          <h2 className="text-blue-900 text-2xl sm:text-3xl font-medium leading-snug sm:leading-10">
            Cordova News Room
          </h2>
        </motion.div>

        {/* Layout Grid Artikel Seimbang: 4 Kolom x 2 Baris dengan Gap Mepet & Presisi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 lg:gap-3">
          {/* Kartu Utama Kiri (Featured): Span 2 Kolom x 2 Baris */}
          <motion.a
            href={`/berita/${featuredArticle.slug}`}
            onClick={(e) => openArticleDetail(featuredArticle.slug, e)}
            initial={{ opacity: 0, y: 25 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.55 }}
            className="sm:col-span-2 lg:col-span-2 lg:row-span-2 bg-[#10448f] rounded-[10px] relative overflow-hidden flex flex-col justify-end p-6 sm:p-8 lg:p-10 group cursor-pointer transition-all duration-300 hover:brightness-105 min-h-[380px] lg:min-h-0"
          >
            {/* Gambar Background Sesuai Tema Artikel */}
            <div className="absolute inset-0 z-0">
              <img
                src={featuredArticle.image}
                alt={featuredArticle.imageAlt || featuredArticle.title}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.src = '/images/bg-outlet.webp';
                }}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              {/* Overlay Gradien #10448f dari Tengah ke Bawah Sesuai Bagian Features */}
              <div className="w-full h-full left-0 bottom-0 absolute bg-gradient-to-b from-[#10448f]/0 via-[#10448f]/60 to-[#10448f] pointer-events-none" />
              {/* Lapisan Hitam Tambahan untuk Kontras Maksimal */}
              <div className="w-full h-full left-0 top-0 absolute bg-black/20 group-hover:bg-black/10 transition-colors pointer-events-none" />
            </div>

            {/* Konten Teks Kartu Utama */}
            <div className="relative z-10">
              <span className="text-white text-xs font-normal tracking-wider uppercase block mb-2.5">
                {featuredArticle.category}
              </span>
              <h3 className="text-white text-base sm:text-lg lg:text-xl font-semibold leading-snug sm:leading-relaxed mb-3.5 line-clamp-3">
                {featuredArticle.title}
              </h3>
              <div className="flex items-center gap-1.5 text-white/80 text-xs font-normal">
                <Calendar className="w-3.5 h-3.5 text-white/70 shrink-0" />
                <time dateTime={featuredArticle.publishedAt}>{featuredArticle.date}</time>
              </div>
            </div>
          </motion.a>

          {/* 4 Kartu Kanan: Masing-masing 1 Kolom x 1 Baris (2 Baris Sejajar) */}
          {gridArticles.map((article, index) => (
            <motion.a
              key={article.id}
              href={`/berita/${article.slug}`}
              onClick={(e) => openArticleDetail(article.slug, e)}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: index * 0.08 }}
              className="col-span-1 bg-[#10448f] rounded-[10px] relative overflow-hidden flex flex-col justify-end p-5 sm:p-6 group cursor-pointer transition-all duration-300 hover:brightness-105 h-[254px]"
            >
              {/* Gambar Background Sesuai Tema Artikel */}
              <div className="absolute inset-0 z-0">
                <img
                  src={article.image}
                  alt={article.imageAlt || article.title}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.src = '/images/bg-outlet.webp';
                  }}
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                {/* Overlay Gradien #10448f dari Tengah ke Bawah Sesuai Bagian Features */}
                <div className="w-full h-full left-0 bottom-0 absolute bg-gradient-to-b from-[#10448f]/0 via-[#10448f]/60 to-[#10448f] pointer-events-none" />
                {/* Lapisan Hitam Tambahan untuk Kontras Maksimal */}
                <div className="w-full h-full left-0 top-0 absolute bg-black/20 group-hover:bg-black/10 transition-colors pointer-events-none" />
              </div>

              {/* Konten Teks Kartu */}
              <div className="relative z-10">
                <span className="text-white text-xs font-normal tracking-wider uppercase block mb-2">
                  {article.category}
                </span>
                <h4 className="text-white text-sm sm:text-[15px] font-semibold leading-snug mb-3 line-clamp-3">
                  {article.title}
                </h4>
                <div className="flex items-center gap-1.5 text-white/80 text-xs font-normal">
                  <Calendar className="w-3.5 h-3.5 text-white/70 shrink-0" />
                  <time dateTime={article.publishedAt}>{article.date}</time>
                </div>
              </div>
            </motion.a>
          ))}
        </div>

        {/* Arsip Berita Tambahan (Muncul saat pengunjung klik "Lihat Berita Lainnya") */}
        {visibleArchive.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 lg:gap-3 mt-3">
            {visibleArchive.map((article, index) => (
              <motion.a
                key={article.id}
                href={`/berita/${article.slug}`}
                onClick={(e) => openArticleDetail(article.slug, e)}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: (index % 4) * 0.06 }}
                className="col-span-1 bg-[#10448f] rounded-[10px] relative overflow-hidden flex flex-col justify-end p-5 sm:p-6 group cursor-pointer transition-all duration-300 hover:brightness-105 h-[254px]"
              >
                <div className="absolute inset-0 z-0">
                  <img
                    src={article.image}
                    alt={article.imageAlt || article.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    onError={(e) => {
                      e.currentTarget.src = '/images/bg-outlet.webp';
                    }}
                  />
                  <div className="w-full h-full left-0 bottom-0 absolute bg-gradient-to-b from-[#10448f]/0 via-[#10448f]/60 to-[#10448f] pointer-events-none" />
                  <div className="w-full h-full left-0 top-0 absolute bg-black/20 group-hover:bg-black/10 transition-colors pointer-events-none" />
                </div>

                <div className="relative z-10">
                  <span className="text-white text-xs font-normal tracking-wider uppercase block mb-2">
                    {article.category}
                  </span>
                  <h4 className="text-white text-sm sm:text-[15px] font-semibold leading-snug mb-3 line-clamp-3">
                    {article.title}
                  </h4>
                  <div className="flex items-center gap-1.5 text-white/80 text-xs font-normal">
                    <Calendar className="w-3.5 h-3.5 text-white/70 shrink-0" />
                    <time dateTime={article.publishedAt}>{article.date}</time>
                  </div>
                </div>
              </motion.a>
            ))}
          </div>
        )}

        {/* Tombol Muat Lebih Banyak / Ringkas saat total artikel > 5 */}
        {archiveArticles.length > 0 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => setExtraVisible((prev) => prev + 4)}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-[90px] border border-blue-900 text-blue-900 hover:bg-blue-900 hover:text-white text-sm font-medium transition-all cursor-pointer active:scale-95"
              >
                <span>Lihat Berita Lainnya ({remainingCount})</span>
                <ChevronDown size={16} />
              </button>
            )}

            {extraVisible > 0 && (
              <button
                type="button"
                onClick={() => setExtraVisible(0)}
                className="inline-flex items-center gap-1.5 h-11 px-5 rounded-[90px] border border-stone-300 text-neutral-600 hover:bg-neutral-100 text-sm font-medium transition-all cursor-pointer"
              >
                <span>Tampilkan Lebih Sedikit</span>
                <ChevronUp size={16} />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
