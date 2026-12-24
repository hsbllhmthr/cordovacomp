import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { trackCtaClick } from '@/lib/cmsStore';
import { companyData } from '@/data/company';
import { getWhatsAppUrl } from '@/lib/whatsapp';

export const Channels: React.FC = () => {
  const marketplaceUrl = (import.meta.env.VITE_MARKETPLACE_URL || '').trim();
  return (
    <section id="belanja" className="w-full min-h-[460px] h-auto lg:h-[460px] py-14 sm:py-16 lg:py-0 relative overflow-hidden bg-[#10448f] font-['Poppins'] flex flex-col justify-center">
      {/* Background Image Sesuai Desain Figma */}
      <img
        src="/images/bg-outlet.webp"
        alt="Akses Berbelanja Cordova Super Store"
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover object-center absolute inset-0 pointer-events-none"
      />

      {/* Overlay Gradien #10448f dari Kiri ke Kanan untuk Keterbacaan Teks Maksimal di Semua Layar */}
      <div className="w-full h-full left-0 top-0 absolute bg-gradient-to-r from-[#10448f] via-[#10448f]/90 sm:via-[#10448f]/80 to-[#10448f]/40 sm:to-transparent pointer-events-none" />

      {/* Lapisan Hitam Tambahan untuk Kontras Maksimal Sesuai Sampul Artikel & Features */}
      <div className="w-full h-full left-0 top-0 absolute bg-black/15 pointer-events-none" />

      {/* Container Konten Responsif untuk Android, iPhone, Tablet & Desktop */}
      <div className="w-full max-w-[1440px] mx-auto relative px-6 sm:px-12 lg:px-[104px]">
        {/* Label Atas: AKSES BERBELANJA */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.5 }}
          className="text-white text-xs font-medium tracking-wider uppercase mb-3"
        >
          AKSES BERBELANJA
        </motion.div>

        {/* Judul Utama */}
        <motion.h2
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-white text-2xl sm:text-3xl font-medium leading-snug sm:leading-10 max-w-xl mb-6 sm:mb-8"
        >
          Pilih kemudahan berbelanja <br className="hidden sm:inline" />
          sesuai kenyamanan anda
        </motion.h2>

        {/* 4 Tombol Akses Berbelanja (Responsif: Full-width di HP, 2 Kolom di Tablet & Desktop) */}
        <motion.div
          initial={{ opacity: 0, y: 25 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-col gap-3 max-w-xl"
        >
          {/* Baris 1: Outlet Utama & Marketplace */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Tombol 1: Outlet Utama Cordova */}
            <a
              href={companyData.contact.maps.directionUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackCtaClick('maps')}
              className="w-full sm:w-64 h-12 rounded-[90px] border border-white hover:bg-white hover:text-[#10448f] hover:border-white flex items-center justify-between px-5 text-white text-base font-normal transition-all active:scale-95 group cursor-pointer"
            >
              <span>Outlet Utama Cordova</span>
              <ArrowUpRight size={16} className="transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </a>

            {/* Tombol 2: Marketplace Resmi (aktif otomatis saat VITE_MARKETPLACE_URL diisi) */}
            {marketplaceUrl ? (
              <a
                href={marketplaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackCtaClick('socialMarketplace')}
                className="w-full sm:w-56 h-12 rounded-[90px] border border-white hover:bg-white hover:text-[#10448f] hover:border-white flex items-center justify-between px-5 text-white text-base font-normal transition-all active:scale-95 group cursor-pointer"
              >
                <span>Marketplace Resmi</span>
                <ArrowUpRight size={16} className="transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </a>
            ) : (
              <span
                aria-disabled="true"
                title="Tautan marketplace resmi akan segera tersedia"
                className="w-full sm:w-64 h-12 rounded-[90px] border border-white/45 bg-white/5 flex items-center justify-between px-5 text-white/75 text-sm font-normal select-none cursor-not-allowed"
              >
                <span>Marketplace Resmi</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/15 text-white/90">
                  Segera Hadir
                </span>
              </span>
            )}
          </div>

          {/* Baris 2: Pemesanan WhatsApp & Media Social */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Tombol 3: Pemesanan WhatsApp */}
            <a
              href={getWhatsAppUrl(
                companyData.contact.whatsappAdmin1.number,
                'Halo Cordova Super Store, saya ingin berbelanja'
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackCtaClick('whatsapp')}
              className="w-full sm:w-64 h-12 rounded-[90px] border border-white hover:bg-white hover:text-[#10448f] hover:border-white flex items-center justify-between px-5 text-white text-base font-normal transition-all active:scale-95 group cursor-pointer"
            >
              <span>Pemesanan WhatsApp</span>
              <ArrowUpRight size={16} className="transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </a>

            {/* Tombol 4: Media Social */}
            <a
              href={companyData.contact.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackCtaClick('socialMarketplace')}
              className="w-full sm:w-44 h-12 rounded-[90px] border border-white hover:bg-white hover:text-[#10448f] hover:border-white flex items-center justify-between px-5 text-white text-base font-normal transition-all active:scale-95 group cursor-pointer"
            >
              <span>Media Social</span>
              <ArrowUpRight size={16} className="transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
