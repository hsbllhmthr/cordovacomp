import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageCircle, MapPin } from 'lucide-react';
import {
  useCmsStore,
  trackCategoryClick,
  trackCtaClick,
  type CmsCategory,
} from '@/lib/cmsStore';
import { companyData } from '@/data/company';
import { getCategoryWhatsAppUrl } from '@/lib/whatsapp';

export const Categories: React.FC = () => {
  const { categories } = useCmsStore();
  const visibleCategories = categories.filter((item) => item.active);
  const [selectedCategory, setSelectedCategory] = useState<CmsCategory | null>(
    null
  );

  useEffect(() => {
    if (!selectedCategory) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCategory(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCategory]);

  const handleOpenCategory = (item: CmsCategory) => {
    trackCategoryClick(item.id);
    setSelectedCategory(item);
  };

  return (
    <section id="kategori" className="w-full bg-white relative font-['Poppins']">
      {/* Kanvas 1440px Center Aligned dengan Padding Konsisten Kiri & Kanan */}
      <div className="w-full max-w-[1440px] mx-auto px-6 sm:px-12 lg:px-[104px] pt-16 lg:pt-[110px] pb-20 lg:pb-[120px]">
        {/* Label Atas: KATEGORI KEBUTUHAN MUSLIM */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5 }}
          className="text-zinc-400 text-xs font-medium tracking-wider uppercase mb-3"
        >
          {visibleCategories.length} KATEGORI KEBUTUHAN MUSLIM
        </motion.div>

        {/* Judul Utama */}
        <motion.h2
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-[#10448f] text-2xl sm:text-3xl font-medium leading-snug sm:leading-10 max-w-2xl mb-10 sm:mb-12 lg:mb-14"
        >
          Temukan aneka pilihan produk <br className="hidden sm:inline" />
          ibadah, edukasi, dan nutrisi untuk <br className="hidden sm:inline" />
          keseharian anda.
        </motion.h2>

        {/* Grid Kategori Produk Dinamis */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-x-[18px] lg:gap-y-[20px]">
          {visibleCategories.map((item, index) => (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => handleOpenCategory(item)}
              initial={{ opacity: 0, y: 25 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{
                duration: 0.5,
                delay: index * 0.07,
                ease: [0.21, 0.47, 0.32, 0.98],
              }}
              className="relative w-full h-[164px] rounded-[10px] border border-gray-200 overflow-hidden bg-white group cursor-pointer shadow-none flex items-center justify-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#10448f]"
            >
              {/* Gambar Kategori (Zoom & Efek Buram saat Hover) */}
              <img
                src={item.image}
                alt={item.title}
                loading="lazy"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.src = '/images/alquran.webp';
                }}
                className="w-full h-full object-contain scale-[1.22] transform group-hover:scale-[1.3] group-hover:blur-[2.5px] transition-all duration-300 ease-out"
              />

              {/* Overlay Putih & Judul Kategori Muncul saat Hover */}
              <div className="absolute inset-0 bg-white/0 group-hover:bg-white/85 transition-all duration-300 ease-out flex flex-col items-center justify-center p-4 text-center">
                <span className="text-[#10448f] text-base sm:text-lg font-semibold tracking-wide opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 ease-out">
                  {item.title}
                </span>
                <span className="text-neutral-500 text-xs mt-1 opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-300 delay-75 ease-out">
                  Lihat detail &amp; tanya produk
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Modal Detail Kategori + CTA WhatsApp */}
      <AnimatePresence>
        {selectedCategory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedCategory(null)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-neutral-200/80"
            >
              {/* Cover Image */}
              <div className="relative h-52 bg-slate-50 flex items-center justify-center overflow-hidden border-b border-neutral-100">
                <img
                  src={selectedCategory.image}
                  alt={selectedCategory.title}
                  onError={(e) => {
                    e.currentTarget.src = '/images/alquran.webp';
                  }}
                  className="w-full h-full object-contain p-4"
                />
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  aria-label="Tutup detail kategori"
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-neutral-200 text-neutral-600 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Detail Content */}
              <div className="p-6">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1F66B5] block mb-1.5">
                  Kategori Produk Cordova
                </span>
                <h3 className="text-xl font-semibold text-[#14355A] mb-2">
                  {selectedCategory.title}
                </h3>
                <p className="text-sm text-neutral-600 leading-relaxed mb-6">
                  {selectedCategory.description}
                </p>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={getCategoryWhatsAppUrl(
                      companyData.contact.whatsappAdmin1.number,
                      selectedCategory.title
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackCtaClick('whatsapp')}
                    className="flex-1 h-11 px-4 rounded-full bg-[#10448f] hover:bg-[#0d3774] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle size={16} />
                    <span>Tanya via WhatsApp</span>
                  </a>

                  <a
                    href={companyData.contact.maps.directionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackCtaClick('maps')}
                    className="h-11 px-4 rounded-full border border-neutral-300 hover:border-[#10448f] hover:text-[#10448f] text-neutral-700 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MapPin size={15} />
                    <span>Outlet</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
