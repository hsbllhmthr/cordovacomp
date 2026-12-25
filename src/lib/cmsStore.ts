import { useSyncExternalStore } from 'react';
import { slugifyTitle } from '@/lib/articleSeo';
import {
  isSupabaseConfigured,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from '@/lib/supabase';

export interface CmsCategory {
  id: string;
  title: string;
  description: string;
  image: string;
  active: boolean;
  updatedAt: string;
}

export interface CmsArticle {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  status: 'published' | 'draft';
  date: string;
  publishedAt: string;
  image: string;
  imageAlt: string;
  featured: boolean;
  author: string;
  focusKeyword: string;
  seoTitle: string;
  metaDescription: string;
  keywords: string[];
  updatedAt: string;
}

export interface CmsActivity {
  id: number;
  actor: string;
  initials: string;
  avatarBg: string;
  action: string;
  target: string;
  createdAt: string;
  source: string;
  badgeLabel: string;
  badgeTone: 'blue' | 'neutral' | 'green' | 'rose' | 'amber';
  type: 'category' | 'article';
}

export interface CmsAnalytics {
  pageViews: number;
  inquiries: number;
  ctaClicks: {
    whatsapp: number;
    maps: number;
    socialMarketplace: number;
  };
  categoryClicks: Record<string, number>;
  dailyVisits: Record<string, number>;
}

export interface CmsState {
  categories: CmsCategory[];
  articles: CmsArticle[];
  activities: CmsActivity[];
  analytics: CmsAnalytics;
  lastUpdatedAt: string;
}

export type CtaChannel = 'whatsapp' | 'maps' | 'socialMarketplace';

const STORAGE_KEY = 'cordova_cms_state_v2';
const LEGACY_STORAGE_KEY = 'cordova_cms_state_v1';
const DEVICE_ID_KEY = 'cordova_device_id_v1';
const DEVICE_LEDGER_KEY = 'cordova_device_tracked_v2';
const LEGACY_DEVICE_LEDGER_KEY = 'cordova_device_tracked_v1';
const CHANNEL_NAME = 'cordova_cms_realtime_sync';
const CLICK_COOLDOWN_MS = 2500;

interface DeviceTrackingLedger {
  deviceId: string;
  lastPageViewDate: string | null;
}

const recentInteractionTimestamps = new Map<string, number>();
let pageViewInFlightDate: string | null = null;

function isWithinCooldown(cooldownKey: string): boolean {
  const now = Date.now();
  const prev = recentInteractionTimestamps.get(cooldownKey) ?? 0;
  if (now - prev < CLICK_COOLDOWN_MS) {
    return true;
  }
  recentInteractionTimestamps.set(cooldownKey, now);
  return false;
}

function generateInteractionKey(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}:${Date.now()}-${rand}`;
}

function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr-device';
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'local-device';
  }
}

function readDeviceLedger(): DeviceTrackingLedger {
  const deviceId = getOrCreateDeviceId();
  const empty: DeviceTrackingLedger = {
    deviceId,
    lastPageViewDate: null,
  };
  if (typeof window === 'undefined') return empty;
  try {
    // Hapus ledger v1 permanen yang sebelumnya mengunci tracking selamanya
    window.localStorage.removeItem(LEGACY_DEVICE_LEDGER_KEY);
    const raw = window.localStorage.getItem(DEVICE_LEDGER_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DeviceTrackingLedger>;
    return {
      deviceId,
      lastPageViewDate:
        typeof parsed.lastPageViewDate === 'string'
          ? parsed.lastPageViewDate
          : null,
    };
  } catch {
    return empty;
  }
}

function saveDeviceLedger(ledger: DeviceTrackingLedger) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEVICE_LEDGER_KEY, JSON.stringify(ledger));
  } catch {
    // Ignore storage quota errors
  }
}

export function getWitaDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function formatIndoDate(date: Date): string {
  return `${date.getDate()} ${date.toLocaleString('id-ID', {
    month: 'long',
  })} ${date.getFullYear()}`;
}

function createEmptyAnalytics(): CmsAnalytics {
  return {
    pageViews: 0,
    inquiries: 0,
    ctaClicks: {
      whatsapp: 0,
      maps: 0,
      socialMarketplace: 0,
    },
    categoryClicks: {},
    dailyVisits: {},
  };
}

export function createDefaultState(): CmsState {
  const nowIso = new Date().toISOString();

  const defaultCategories: CmsCategory[] = [
    {
      id: 'alquran',
      title: "Al-Qur'an",
      description:
        "Mushaf tajwid, hafalan, terjemah, wakaf, dan Al-Qur'an eksklusif berbagai ukuran.",
      image: '/images/alquran.webp',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'buku-islami',
      title: 'Buku Islam',
      description:
        'Buku fiqih, sirah nabawiyah, aqidah, parenting Islami, hingga buku anak pilihan.',
      image: '/images/buku-islami.webp',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'perlengkapan-ibadah',
      title: 'Perlengkapan Ibadah',
      description:
        'Mukena premium, sarung, sajadah busa & travel, peci, tasbih, dan wewangian non-alkohol.',
      image: '/images/kebutuhan-ibadah.webp',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'fashion-muslim',
      title: 'Fashion Muslim',
      description:
        "Gamis, abaya, jilbab, koko, kurta, rompi sholat, serta pakaian anak syar'i berkualitas.",
      image: '/images/fashion.webp',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'haji-umrah',
      title: 'Perlengkapan Haji',
      description:
        'Kain ihram, sabuk, sandal haji, botol spray wudhu, kaos kaki wudhu, hingga koper travel.',
      image: '/images/perlengkapan-haji.webp',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'paket-oleh',
      title: 'Oleh-oleh Haji & Umrah',
      description:
        "Paket oleh-oleh haji siap bagi, kemasan eksklusif Ka'bah, air zam-zam terjamin, dan souvenir.",
      image: '/images/paket-oleh.webp',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'kurma',
      title: 'Aneka Kurma',
      description:
        'Kurma Ajwa, Sukari, Medjool, kismis, kacang arab, dan aneka buah kering berkualitas.',
      image: '/images/kurma.webp',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'herbal',
      title: 'Herbal & Thibbun Nabawi',
      description:
        'Madu murni, habbatussauda, minyak zaitun, propolis, dan produk kesehatan alami bersertifikat.',
      image: '/images/herbal.webp',
      active: true,
      updatedAt: nowIso,
    },
  ];

  const defaultArticles: CmsArticle[] = [
    {
      id: 1,
      slug: 'cordova-super-store-toko-islami-makassar-terlengkap',
      featured: true,
      category: 'PRESS RELEASE',
      status: 'published',
      title:
        'Pastikan Kebutuhan Ibadah Umat Terpenuhi, Cordova Super Store Perluas Layanan One-Stop Store Makassar',
      excerpt:
        'Cordova Super Store memperkuat konsep toko Islami Makassar dengan penataan gerai yang lebih lega, kurasi 8 kategori produk unggulan, serta layanan konsultasi belanja via WhatsApp.',
      content:
        "Makassar — Sebagai toko Islami Makassar yang telah melayani masyarakat Sulawesi Selatan dan kawasan Indonesia Timur sejak 1998, Cordova Super Store terus memperluas kualitas layanan demi memberikan pengalaman berbelanja yang semakin nyaman, lengkap, dan terpercaya.\n\nBerlokasi strategis di Jl. Abdullah Dg. Sirua No. 431 Makassar, gerai utama Cordova kini menata ulang area display untuk delapan kategori utama: Al-Qur'an dan kitab, buku literatur Islami, perlengkapan ibadah harian, busana Muslim dan Muslimah, perlengkapan haji & umrah, paket oleh-oleh tanah suci, aneka kurma pilihan, hingga produk herbal thibbun nabawi.\n\n## Kemudahan Belanja Offline dan Online\n\nTidak hanya memudahkan pelanggan yang berkunjung langsung ke outlet, Cordova Super Store juga mempermudah pemesanan jarak jauh melalui layanan admin WhatsApp yang responsif. Pelanggan dari luar kota maupun pengurus lembaga dapat berkonsultasi mengenai ketersediaan stok, rekomendasi produk, hingga pengemasan paket khusus sebelum transaksi dilakukan.\n\n> \"Komitmen kami sejak awal berdiri adalah menghadirkan satu tempat yang amanah untuk seluruh kebutuhan ibadah keluarga Muslim — dengan produk asli, pelayanan ramah, dan kemudahan akses bagi siapa saja.\"\n\nMelalui langkah penguatan layanan ini, Cordova Super Store berharap dapat terus menjadi mitra terbaik bagi individu, keluarga Muslim, jamaah haji dan umrah, hingga lembaga pendidikan dan masjid di Makassar dan sekitarnya.",
      date: '24 Oktober 2026',
      publishedAt: '2026-10-24T09:00:00+08:00',
      image: '/images/bg-outlet.webp',
      imageAlt:
        'Outlet utama Cordova Super Store sebagai toko Islami Makassar terlengkap di Jl. Abdullah Dg. Sirua',
      author: 'Tim Humas Cordova',
      focusKeyword: 'toko islami makassar',
      seoTitle: 'Cordova Super Store Perluas Layanan Toko Islami Makassar',
      metaDescription:
        'Cordova Super Store hadir sebagai toko Islami Makassar sejak 1998 dengan 8 kategori kebutuhan ibadah, busana Muslim, dan layanan WhatsApp resmi.',
      keywords: [
        'toko islami makassar',
        'cordova super store',
        'one stop islamic store makassar',
        'perlengkapan ibadah makassar',
      ],
      updatedAt: nowIso,
    },
    {
      id: 2,
      slug: 'paket-perlengkapan-umrah-makassar-siap-berangkat',
      featured: false,
      category: 'INFO PRODUK',
      status: 'published',
      title:
        'Sambut Musim Umrah, Cordova Hadirkan Paket Lengkap Perlengkapan Ibadah Siap Berangkat',
      excerpt:
        'Cari perlengkapan umrah Makassar kini lebih praktis di Cordova Super Store: tersedia kain ihram, mukena travel, sandal haji, hingga paket oleh-oleh higienis siap bagi.',
      content:
        "Menyambut tingginya antusiasme keberangkatan jamaah, Cordova Super Store menghadirkan paket perlengkapan umrah Makassar yang lengkap dan telah dikurasi sesuai kebutuhan perjalanan ibadah di Tanah Suci.\n\nSetiap paket dirancang agar praktis, nyaman digunakan di cuaca panas maupun dingin, serta memenuhi ketentuan syariat. Untuk jamaah pria tersedia kain ihram berbahan katun lembut yang menyerap keringat, sabuk ihram, dan sandal khusus. Sementara untuk jamaah wanita tersedia bergo dan mukena syar'i berbahan sejuk, kaos kaki wudhu, serta sarung tangan sholat.\n\n## Oleh-Oleh Haji & Umrah Praktis dan Higienis\n\nSelain perlengkapan keberangkatan, Cordova juga menyediakan paket oleh-oleh haji dan umrah dalam kemasan eksklusif yang rapi dan siap dibagikan kepada keluarga maupun kerabat setibanya di tanah air — mulai dari kurma pilihan, kacang arab, kismis, cokelat kerikil, hingga air zam-zam terjamin keasliannya.\n\nBagi jamaah perorangan maupun biro travel umrah yang membutuhkan pemesanan dalam jumlah banyak, tim admin Cordova siap membantu penyesuaian isi paket sesuai anggaran dan jadwal keberangkatan.",
      date: '22 Oktober 2026',
      publishedAt: '2026-10-22T09:00:00+08:00',
      image: '/images/features/feature-3.webp',
      imageAlt:
        'Etalase paket perlengkapan umrah Makassar dan oleh-oleh haji di Cordova Super Store',
      author: 'Tim Retail Cordova',
      focusKeyword: 'perlengkapan umrah makassar',
      seoTitle: 'Paket Lengkap Perlengkapan Umrah Makassar | Cordova Store',
      metaDescription:
        'Dapatkan paket perlengkapan umrah Makassar lengkap di Cordova Super Store: kain ihram, mukena travel, sandal haji, hingga oleh-oleh siap bagi.',
      keywords: [
        'perlengkapan umrah makassar',
        'oleh-oleh haji makassar',
        'kain ihram makassar',
        'paket umrah cordova',
      ],
      updatedAt: nowIso,
    },
    {
      id: 3,
      slug: 'mushaf-alquran-bertashih-kemenag-makassar',
      featured: false,
      category: 'PRESS RELEASE',
      status: 'published',
      title:
        "Penyediaan Mushaf Al-Qur'an Bertashih Resmi Kemenag dan Pustaka Islam Bermutu",
      excerpt:
        "Cordova Super Store menyediakan koleksi Al-Qur'an bertashih Kemenag lengkap untuk hafalan, tajwid, wakaf masjid, serta buku Islam berlisensi resmi di Makassar.",
      content:
        "Keaslian dan ketepatan cetakan Al-Qur'an bertashih Kemenag merupakan standar utama yang selalu dijaga oleh Cordova Super Store. Seluruh koleksi mushaf yang tersedia di etalase — mulai dari mushaf hafalan, Al-Qur'an tajwid warna, mushaf terjemah per kata, hingga mushaf berukuran besar untuk lansia — telah melalui verifikasi resmi Lajnah Pentashihan Mushaf Al-Qur'an Kementerian Agama RI.\n\n## Mendukung Program Wakaf dan Pendidikan Qur'an\n\nCordova juga secara aktif melayani pengadaan mushaf wakaf bagi masjid, rumah tahfiz, pesantren, sekolah Islam, serta program berbagi dari donatur dan instansi. Pembeli dapat berkonsultasi langsung untuk memilih jenis kertas, ukuran, serta ketersediaan stok dalam jumlah besar.\n\nSelain mushaf, rak pustaka Cordova menghadirkan ribuan judul buku Islami bermutu mencakup fiqih ibadah, sirah nabawiyah, aqidah, parenting keluarga Muslim, hingga buku cerita anak Islami bergambar dari penerbit-penerbit terpercaya di Indonesia.",
      date: '19 Oktober 2026',
      publishedAt: '2026-10-19T09:00:00+08:00',
      image: '/images/features/feature-1.webp',
      imageAlt:
        "Koleksi mushaf Al-Qur'an bertashih Kemenag dan buku literatur Islami di Cordova Makassar",
      author: 'Tim Pustaka Cordova',
      focusKeyword: 'alquran bertashih kemenag',
      seoTitle: 'Mushaf AlQuran Bertashih Kemenag & Buku Islam Makassar',
      metaDescription:
        'Cordova Super Store menyediakan AlQuran bertashih Kemenag untuk hafalan, tajwid, wakaf masjid, dan ribuan buku literatur Islam resmi di Makassar.',
      keywords: [
        'alquran bertashih kemenag',
        'toko buku islam makassar',
        'mushaf wakaf makassar',
        'alquran tajwid cordova',
      ],
      updatedAt: nowIso,
    },
    {
      id: 4,
      slug: 'kurma-ajwa-madu-murni-herbal-makassar',
      featured: false,
      category: 'EDUKASI',
      status: 'published',
      title:
        'Jaminan Keaslian 100%: Kurma Pilihan, Madu Murni, dan Herbal Thibbun Nabawi',
      excerpt:
        'Panduan memilih kurma Ajwa dan herbal Makassar yang asli serta berizin edar di Cordova Super Store untuk menjaga kesehatan harian keluarga Muslim.',
      content:
        "Kesadaran keluarga Muslim terhadap pola hidup sehat berbasis Thibbun Nabawi terus meningkat, termasuk dalam memilih kurma dan herbal Makassar yang benar-benar terjamin keasliannya. Maraknya produk tiruan di pasaran sering kali membuat konsumen ragu saat memilih kurma, madu, maupun suplemen herbal.\n\nDi Cordova Super Store, setiap produk makanan dan herbal melewati proses seleksi ketat sebelum masuk ke etalase. Koleksi kurma seperti Ajwa Madinah, Sukari, dan Medjool disimpan pada suhu terkendali agar kesegaran, tekstur, dan rasa alaminya tetap terjaga hingga ke tangan pelanggan.\n\n## Produk Herbal Terdaftar dan Terjamin\n\nUntuk lini herbal seperti madu murni, habbatussauda, minyak zaitun extra virgin, dan propolis, Cordova hanya bekerja sama dengan produsen serta distributor resmi yang memiliki izin edar jelas dan sertifikasi halal.\n\nPengunjung yang datang ke outlet di Jl. Abdullah Dg. Sirua No. 431 Makassar juga dapat berkonsultasi langsung dengan staf kami untuk memilih produk nutrisi yang paling sesuai dengan kebutuhan harian keluarga.",
      date: '15 Oktober 2026',
      publishedAt: '2026-10-15T09:00:00+08:00',
      image: '/images/features/feature-4.webp',
      imageAlt:
        'Pilihan kurma Ajwa, madu murni, dan produk herbal Makassar di Cordova Super Store',
      author: 'Divisi Herbal Cordova',
      focusKeyword: 'herbal makassar',
      seoTitle: 'Kurma Ajwa, Madu Murni & Herbal Makassar Asli | Cordova',
      metaDescription:
        'Temukan kurma Ajwa segar, madu murni, habbatussauda, dan herbal Makassar 100% asli bersertifikat di Cordova Super Store Makassar.',
      keywords: [
        'herbal makassar',
        'kurma ajwa makassar',
        'madu murni makassar',
        'thibbun nabawi cordova',
      ],
      updatedAt: nowIso,
    },
    {
      id: 5,
      slug: 'kemitraan-mitra-travel-umrah-reseller-cordova',
      featured: false,
      category: 'KERJA SAMA',
      status: 'published',
      title:
        'Kolaborasi Strategis Cordova Bersama Puluhan Mitra Travel Umrah dan Komunitas',
      excerpt:
        'Program kemitraan mitra travel umrah dan reseller Cordova membuka akses harga grosir, pengadaan terorganisir, serta paket seragam jamaah di Makassar.',
      content:
        "Membangun ekosistem kebaikan tidak dapat dilakukan sendiri. Selama lebih dari dua dekade, Cordova Super Store telah menjalin sinergi erat bersama puluhan mitra travel umrah, pengurus masjid, sekolah Islam, yayasan dakwah, serta para reseller di Makassar dan berbagai kota di Sulawesi Selatan.\n\n## Skema Kemitraan yang Fleksibel\n\nMelalui jalur layanan khusus Admin Kerjasama & Reseller, mitra bisnis mendapatkan kemudahan mulai dari penawaran harga grosir yang kompetitif, penyediaan perlengkapan seragam jamaah, pengadaan bingkisan hari besar Islam, hingga peluang distribusi bagi penerbit dan produsen busana Muslim.\n\n> \"Kami ingin tumbuh bersama para mitra — memastikan setiap jamaah dan masyarakat mendapatkan produk ibadah berkualitas dengan proses pengadaan yang rapi dan tepat waktu.\"\n\nBagi biro travel, lembaga, maupun pelaku usaha yang tertarik menjalin kolaborasi, tim kemitraan Cordova siap mendiskusikan kebutuhan spesifik Anda melalui saluran WhatsApp resmi kami.",
      date: '10 Oktober 2026',
      publishedAt: '2026-10-10T09:00:00+08:00',
      image: '/images/features/feature-2.webp',
      imageAlt:
        'Kolaborasi Cordova Super Store bersama mitra travel umrah, reseller, dan komunitas Makassar',
      author: 'Tim Kemitraan Cordova',
      focusKeyword: 'mitra travel umrah',
      seoTitle: 'Kolaborasi Cordova Bersama Mitra Travel Umrah & Reseller',
      metaDescription:
        'Jalin kerja sama sebagai mitra travel umrah, reseller, atau pengadaan lembaga bersama Cordova Super Store Makassar dengan harga grosir terpercaya.',
      keywords: [
        'mitra travel umrah',
        'grosir perlengkapan haji makassar',
        'reseller produk islami',
        'kemitraan cordova super store',
      ],
      updatedAt: nowIso,
    },
  ];

  const defaultActivities: CmsActivity[] = [
    {
      id: 1,
      actor: 'Admin Cordova',
      initials: 'AC',
      avatarBg: 'bg-neutral-100 text-neutral-700',
      action: 'menyiapkan katalog awal',
      target: `${defaultCategories.length} kategori & ${defaultArticles.length} artikel News Room`,
      createdAt: nowIso,
      source: 'Portal Admin',
      badgeLabel: 'Aktif',
      badgeTone: 'blue',
      type: 'category',
    },
  ];

  return {
    categories: defaultCategories,
    articles: defaultArticles,
    activities: defaultActivities,
    analytics: createEmptyAnalytics(),
    lastUpdatedAt: nowIso,
  };
}

function normalizeAnalytics(raw?: Partial<CmsAnalytics>): CmsAnalytics {
  const empty = createEmptyAnalytics();
  if (!raw) return empty;
  return {
    pageViews: typeof raw.pageViews === 'number' ? raw.pageViews : 0,
    inquiries: typeof raw.inquiries === 'number' ? raw.inquiries : 0,
    ctaClicks: {
      whatsapp: raw.ctaClicks?.whatsapp ?? 0,
      maps: raw.ctaClicks?.maps ?? 0,
      socialMarketplace: raw.ctaClicks?.socialMarketplace ?? 0,
    },
    categoryClicks: raw.categoryClicks ?? {},
    dailyVisits: raw.dailyVisits ?? {},
  };
}

const LEGACY_IMAGE_MAP: Record<string, string> = {
  '/images/alquran.png': '/images/alquran.webp',
  '/images/buku-islami.png': '/images/buku-islami.webp',
  '/images/kebutuhan-ibadah.png': '/images/kebutuhan-ibadah.webp',
  '/images/fashion.png': '/images/fashion.webp',
  '/images/perlengkapan-haji.png': '/images/perlengkapan-haji.webp',
  '/images/paket-oleh.png': '/images/paket-oleh.webp',
  '/images/kurma.png': '/images/kurma.webp',
  '/images/herbal.png': '/images/herbal.webp',
  '/images/bg-outlet.png': '/images/bg-outlet.webp',
  '/images/features/feature-1.png': '/images/features/feature-1.webp',
  '/images/features/feature-2.png': '/images/features/feature-2.webp',
  '/images/features/feature-3.png': '/images/features/feature-3.webp',
  '/images/features/feature-4.png': '/images/features/feature-4.webp',
  '/images/features/feature-lengkap.jpg': '/images/features/feature-lengkap.webp',
  '/images/features/feature-mudah.jpg': '/images/features/feature-mudah.webp',
  '/images/features/feature-dekat.jpg': '/images/features/feature-dekat.webp',
  '/images/features/feature-fleksibel.jpg': '/images/features/feature-fleksibel.webp',
};

function migrateImagePath(url: string | undefined, fallback: string): string {
  const clean = (url || '').trim();
  if (!clean) return fallback;
  return LEGACY_IMAGE_MAP[clean] || clean;
}

function loadInitialState(): CmsState {
  if (typeof window === 'undefined') return createDefaultState();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<CmsState>;
    if (
      Array.isArray(parsed.categories) &&
      Array.isArray(parsed.articles) &&
      Array.isArray(parsed.activities)
    ) {
      const adminOnlyActivities = (parsed.activities as Array<CmsActivity & { type: string }>)
        .filter((a) => a.type === 'category' || a.type === 'article') as CmsActivity[];

      const defaultSeedArticles = createDefaultState().articles;
      const seedById = new Map(defaultSeedArticles.map((a) => [a.id, a]));

      const hydratedArticles: CmsArticle[] = parsed.articles.map((art) => {
        const seed = seedById.get(art.id);
        const fallbackExcerpt =
          seed?.excerpt ||
          `Informasi resmi dari ${art.author || 'Cordova Super Store'} mengenai ${art.title}.`;
        return {
          ...art,
          slug: art.slug?.trim() || seed?.slug || slugifyTitle(art.title) || `artikel-${art.id}`,
          status: art.status === 'draft' ? 'draft' : 'published',
          image: migrateImagePath(art.image, seed?.image || '/images/bg-outlet.webp'),
          excerpt: art.excerpt?.trim() || fallbackExcerpt,
          content:
            art.content?.trim() ||
            seed?.content ||
            `${art.title}\n\nCordova Super Store Makassar terus berkomitmen menyediakan kebutuhan ibadah dan keseharian keluarga Muslim dengan produk asli, lengkap, dan pelayanan terbaik.\n\nKunjungi gerai utama kami di Jl. Abdullah Dg. Sirua No. 431 Makassar atau hubungi admin WhatsApp resmi Cordova untuk informasi lebih lanjut.`,
          publishedAt: art.publishedAt || seed?.publishedAt || art.updatedAt || new Date().toISOString(),
          imageAlt:
            art.imageAlt?.trim() ||
            seed?.imageAlt ||
            `${art.title} — Cordova Super Store Makassar`,
          focusKeyword: art.focusKeyword?.trim() || seed?.focusKeyword || '',
          seoTitle: art.seoTitle?.trim() || seed?.seoTitle || art.title,
          metaDescription:
            art.metaDescription?.trim() || seed?.metaDescription || fallbackExcerpt,
          keywords:
            Array.isArray(art.keywords) && art.keywords.length > 0
              ? art.keywords
              : seed?.keywords || ['cordova super store', 'toko islami makassar'],
        };
      });

      const hydrated: CmsState = {
        categories: parsed.categories.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description,
          image: migrateImagePath(c.image, '/images/alquran.webp'),
          active: c.active ?? true,
          updatedAt: c.updatedAt || new Date().toISOString(),
        })),
        articles: hydratedArticles,
        activities: adminOnlyActivities,
        analytics: normalizeAnalytics(parsed.analytics),
        lastUpdatedAt: parsed.lastUpdatedAt || new Date().toISOString(),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(hydrated));
      return hydrated;
    }
  } catch {
    // Fallback to default state
  }
  return createDefaultState();
}

type CmsBroadcastMessage =
  | { kind: 'full_state'; data: CmsState }
  | { kind: 'supabase_sync' };

let state: CmsState = loadInitialState();
const listeners = new Set<() => void>();

let channel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event: MessageEvent<CmsBroadcastMessage | CmsState>) => {
    const payload = event.data;
    if (!payload || typeof payload !== 'object') return;

    if ('kind' in payload && payload.kind === 'supabase_sync') {
      void refreshCmsFromSupabase();
      return;
    }

    const incomingState =
      'kind' in payload && payload.kind === 'full_state'
        ? payload.data
        : (payload as CmsState);

    if (incomingState && Array.isArray(incomingState.categories)) {
      state = {
        ...incomingState,
        // Saat Supabase aktif, jangan biarkan tab publik menimpa analitik admin dengan state kosong
        analytics: isSupabaseConfigured
          ? state.analytics
          : normalizeAnalytics(incomingState.analytics),
      };
      notify();
      if (isSupabaseConfigured) {
        void refreshCmsFromSupabase();
      }
    }
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY && event.newValue) {
      try {
        const next = JSON.parse(event.newValue) as CmsState;
        if (Array.isArray(next.categories)) {
          state = {
            ...next,
            analytics: isSupabaseConfigured
              ? state.analytics
              : normalizeAnalytics(next.analytics),
          };
          notify();
          if (isSupabaseConfigured) {
            void refreshCmsFromSupabase();
          }
        }
      } catch {
        // Ignore malformed storage payloads
      }
    }
  });
}

function notify() {
  listeners.forEach((listener) => listener());
}

function commit(nextState: CmsState, options?: { broadcast?: boolean }) {
  state = nextState;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage quota errors
    }
  }
  if (options?.broadcast !== false) {
    channel?.postMessage({
      kind: 'full_state',
      data: nextState,
    } satisfies CmsBroadcastMessage);
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): CmsState {
  return state;
}

export function useCmsStore(): CmsState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// ==========================================
// SUPABASE REALTIME & DATABASE SYNC LAYER
// ==========================================
interface DbCategoryRow {
  id: string;
  title: string;
  description: string;
  image: string;
  active: boolean;
  sort_order: number;
  updated_at: string;
}

interface DbArticleRow {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  status: 'published' | 'draft';
  date: string;
  published_at: string;
  image: string;
  image_alt: string;
  featured: boolean;
  author: string;
  focus_keyword: string;
  seo_title: string;
  meta_description: string;
  keywords: string[] | null;
  updated_at: string;
}

interface DbActivityRow {
  id: number;
  actor: string;
  initials: string;
  avatar_bg: string;
  action: string;
  target: string;
  source: string;
  badge_label: string;
  badge_tone: CmsActivity['badgeTone'];
  type: CmsActivity['type'];
  created_at: string;
}

interface DbAnalyticsRow {
  event_type: 'page_view' | 'cta_click' | 'category_click' | 'inquiry';
  channel: CtaChannel | null;
  category_id: string | null;
  date_key: string | null;
}

function mapCategoryFromDb(row: DbCategoryRow): CmsCategory {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    image: migrateImagePath(row.image, '/images/alquran.webp'),
    active: row.active,
    updatedAt: row.updated_at,
  };
}

function mapArticleFromDb(row: DbArticleRow): CmsArticle {
  return {
    id: Number(row.id),
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    content: row.content,
    category: row.category,
    status: row.status === 'draft' ? 'draft' : 'published',
    date: row.date || formatIndoDate(new Date(row.published_at)),
    publishedAt: row.published_at,
    image: migrateImagePath(row.image, '/images/bg-outlet.webp'),
    imageAlt: row.image_alt,
    featured: row.featured,
    author: row.author,
    focusKeyword: row.focus_keyword,
    seoTitle: row.seo_title,
    metaDescription: row.meta_description,
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    updatedAt: row.updated_at,
  };
}

function mapActivityFromDb(row: DbActivityRow): CmsActivity {
  return {
    id: Number(row.id),
    actor: row.actor,
    initials: row.initials,
    avatarBg: row.avatar_bg,
    action: row.action,
    target: row.target,
    createdAt: row.created_at,
    source: row.source,
    badgeLabel: row.badge_label,
    badgeTone: row.badge_tone,
    type: row.type,
  };
}

function aggregateAnalyticsRows(rows: DbAnalyticsRow[]): CmsAnalytics {
  const result = createEmptyAnalytics();
  for (const row of rows) {
    if (row.event_type === 'page_view') {
      result.pageViews += 1;
      if (row.date_key) {
        result.dailyVisits[row.date_key] =
          (result.dailyVisits[row.date_key] || 0) + 1;
      }
    } else if (row.event_type === 'cta_click' && row.channel) {
      if (row.channel in result.ctaClicks) {
        result.ctaClicks[row.channel] += 1;
      }
    } else if (row.event_type === 'category_click' && row.category_id) {
      result.categoryClicks[row.category_id] =
        (result.categoryClicks[row.category_id] || 0) + 1;
    } else if (row.event_type === 'inquiry') {
      result.inquiries += 1;
    }
  }
  return result;
}

async function pushActivityToSupabase(activity: CmsActivity): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('cms_activities').insert({
    actor: activity.actor,
    initials: activity.initials,
    avatar_bg: activity.avatarBg,
    action: activity.action,
    target: activity.target,
    source: activity.source,
    badge_label: activity.badgeLabel,
    badge_tone: activity.badgeTone,
    type: activity.type,
    created_at: activity.createdAt,
  });
  if (error) {
    console.warn('[Cordova CMS] Gagal menyimpan aktivitas:', error.message);
  }
}

async function recordAnalyticsEventRemote(payload: {
  eventKey: string;
  eventType: 'page_view' | 'cta_click' | 'category_click' | 'inquiry';
  channel?: CtaChannel;
  categoryId?: string;
  dateKey?: string;
}): Promise<boolean> {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return false;
  const deviceId = getOrCreateDeviceId();

  const body = JSON.stringify({
    p_device_id: deviceId,
    p_event_key: payload.eventKey,
    p_event_type: payload.eventType,
    p_channel: payload.channel ?? null,
    p_category_id: payload.categoryId ?? null,
    p_date_key: payload.dateKey ?? null,
  });

  try {
    // Gunakan fetch dengan keepalive: true agar tetap terkirim meski browser langsung
    // berpindah ke aplikasi WhatsApp / Maps / tab baru
    const res = await fetch(
      `${supabaseUrl}/rest/v1/rpc/record_unique_analytics_event`,
      {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body,
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(
        `[Cordova Analytics] Gagal mencatat event ${payload.eventType} (${res.status}):`,
        errText
      );
      return false;
    }

    // Beri tahu tab admin di browser yang sama agar segera menarik data terbaru
    channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
    void refreshCmsFromSupabase();
    return true;
  } catch (err) {
    console.warn(`[Cordova Analytics] Network error saat mencatat ${payload.eventType}:`, err);
    return false;
  }
}

async function fetchAllAnalyticsRows(): Promise<DbAnalyticsRow[] | null> {
  if (!supabase) return null;
  const PAGE_SIZE = 1000;
  const allRows: DbAnalyticsRow[] = [];

  for (let offset = 0; offset < 50000; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('cms_analytics_events')
      .select('event_type, channel, category_id, date_key')
      .order('id', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      console.warn('[Cordova Analytics] Gagal memuat data analitik:', error.message);
      return null;
    }

    const batch = (data as DbAnalyticsRow[] | null) ?? [];
    allRows.push(...batch);
    if (batch.length < PAGE_SIZE) {
      break;
    }
  }

  return allRows;
}

let supabaseRealtimeStarted = false;
let activeRealtimeChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
let lastRealtimeAuthToken: string | null | undefined = undefined;
let refreshInFlight: Promise<void> | null = null;
let pendingRefresh = false;

export async function refreshCmsFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (refreshInFlight) {
    pendingRefresh = true;
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const [catRes, artRes, sessionRes] = await Promise.all([
        supabase
          .from('cms_categories')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('updated_at', { ascending: false }),
        supabase
          .from('cms_articles')
          .select('*')
          .order('published_at', { ascending: false }),
        supabase.auth.getSession(),
      ]);

      const nextCategories =
        !catRes.error && Array.isArray(catRes.data) && catRes.data.length > 0
          ? (catRes.data as DbCategoryRow[]).map(mapCategoryFromDb)
          : state.categories;

      const nextArticles =
        !artRes.error && Array.isArray(artRes.data) && artRes.data.length > 0
          ? (artRes.data as DbArticleRow[]).map(mapArticleFromDb)
          : state.articles;

      let nextActivities = state.activities;
      let nextAnalytics = state.analytics;

      const activeSession = sessionRes.data.session;
      if (activeSession?.user) {
        if (lastRealtimeAuthToken !== activeSession.access_token) {
          syncSupabaseRealtimeAuth(activeSession.access_token);
        }

        const [actRes, analyticsRows] = await Promise.all([
          supabase
            .from('cms_activities')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50),
          fetchAllAnalyticsRows(),
        ]);

        if (!actRes.error && Array.isArray(actRes.data)) {
          nextActivities = (actRes.data as DbActivityRow[]).map(mapActivityFromDb);
        }
        if (analyticsRows !== null) {
          nextAnalytics = aggregateAnalyticsRows(analyticsRows);
        }
      }

      commit(
        {
          categories: nextCategories,
          articles: nextArticles,
          activities: nextActivities,
          analytics: nextAnalytics,
          lastUpdatedAt: new Date().toISOString(),
        },
        { broadcast: false }
      );
    } catch {
      // Tetap gunakan state lokal terakhir bila offline
    } finally {
      refreshInFlight = null;
      if (pendingRefresh) {
        pendingRefresh = false;
        void refreshCmsFromSupabase();
      }
    }
  })();

  return refreshInFlight;
}

function subscribeRealtimeChannel() {
  if (!supabase) return;

  if (activeRealtimeChannel) {
    void supabase.removeChannel(activeRealtimeChannel);
    activeRealtimeChannel = null;
  }

  activeRealtimeChannel = supabase
    .channel('cordova-cms-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cms_categories' },
      () => {
        void refreshCmsFromSupabase();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cms_articles' },
      () => {
        void refreshCmsFromSupabase();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cms_activities' },
      () => {
        void refreshCmsFromSupabase();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cms_analytics_events' },
      () => {
        void refreshCmsFromSupabase();
      }
    )
    .subscribe();
}

/**
 * Memperbarui JWT Realtime dan mendaftarkan ulang channel agar Supabase RLS
 * mengizinkan event realtime untuk cms_analytics_events & cms_activities saat admin login.
 */
export function syncSupabaseRealtimeAuth(accessToken: string | null) {
  if (typeof window === 'undefined' || !isSupabaseConfigured || !supabase) return;
  const normalizedToken = accessToken || null;
  if (lastRealtimeAuthToken === normalizedToken && activeRealtimeChannel) {
    return;
  }
  lastRealtimeAuthToken = normalizedToken;
  void supabase.realtime.setAuth(normalizedToken || supabaseAnonKey);
  subscribeRealtimeChannel();
}

function initSupabaseRealtime() {
  if (typeof window === 'undefined' || !isSupabaseConfigured || !supabase) return;
  if (supabaseRealtimeStarted) return;
  supabaseRealtimeStarted = true;

  void supabase.auth.getSession().then(({ data }) => {
    syncSupabaseRealtimeAuth(data.session?.access_token ?? null);
    void refreshCmsFromSupabase();
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    syncSupabaseRealtimeAuth(session?.access_token ?? null);
    if (session?.user) {
      void refreshCmsFromSupabase();
    }
  });
}

initSupabaseRealtime();

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// ==========================================
// REALTIME VISITOR ANALYTICS TRACKING
// - Page View: unik 1x per perangkat per hari (WITA)
// - CTA / Kategori / Inquiry: setiap klik nyata (anti-double-click 2.5 dtk)
// ==========================================

export function trackPageView() {
  const now = new Date();
  const todayKey = getWitaDateKey(now);
  const ledger = readDeviceLedger();

  if (ledger.lastPageViewDate === todayKey || pageViewInFlightDate === todayKey) {
    return;
  }

  const nowIso = now.toISOString();
  pageViewInFlightDate = todayKey;

  if (!isSupabaseConfigured) {
    ledger.lastPageViewDate = todayKey;
    saveDeviceLedger(ledger);
    commit({
      ...state,
      analytics: {
        ...state.analytics,
        pageViews: state.analytics.pageViews + 1,
        dailyVisits: {
          ...state.analytics.dailyVisits,
          [todayKey]: (state.analytics.dailyVisits[todayKey] || 0) + 1,
        },
      },
      lastUpdatedAt: nowIso,
    });
    return;
  }

  commit(
    {
      ...state,
      analytics: {
        ...state.analytics,
        pageViews: state.analytics.pageViews + 1,
        dailyVisits: {
          ...state.analytics.dailyVisits,
          [todayKey]: (state.analytics.dailyVisits[todayKey] || 0) + 1,
        },
      },
      lastUpdatedAt: nowIso,
    },
    { broadcast: false }
  );

  void recordAnalyticsEventRemote({
    eventKey: `page_view:${todayKey}`,
    eventType: 'page_view',
    dateKey: todayKey,
  }).then((ok) => {
    if (ok) {
      const latestLedger = readDeviceLedger();
      latestLedger.lastPageViewDate = todayKey;
      saveDeviceLedger(latestLedger);
    } else {
      pageViewInFlightDate = null;
    }
  });
}

export function trackCtaClick(channelType: CtaChannel) {
  if (isWithinCooldown(`cta:${channelType}`)) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = getWitaDateKey(now);

  commit(
    {
      ...state,
      analytics: {
        ...state.analytics,
        ctaClicks: {
          ...state.analytics.ctaClicks,
          [channelType]: state.analytics.ctaClicks[channelType] + 1,
        },
      },
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured) {
    void recordAnalyticsEventRemote({
      eventKey: generateInteractionKey(`cta:${channelType}`),
      eventType: 'cta_click',
      channel: channelType,
      dateKey: todayKey,
    });
  }
}

export function trackCategoryClick(categoryId: string) {
  if (isWithinCooldown(`category:${categoryId}`)) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = getWitaDateKey(now);

  commit(
    {
      ...state,
      analytics: {
        ...state.analytics,
        categoryClicks: {
          ...state.analytics.categoryClicks,
          [categoryId]: (state.analytics.categoryClicks[categoryId] || 0) + 1,
        },
      },
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured) {
    void recordAnalyticsEventRemote({
      eventKey: generateInteractionKey(`category:${categoryId}`),
      eventType: 'category_click',
      categoryId,
      dateKey: todayKey,
    });
  }
}

// ==========================================
// CMS MUTATION ACTIONS (REALTIME + PERSISTED)
// ==========================================

export function addCategory(input: {
  title: string;
  description: string;
  image: string;
}): CmsCategory {
  const nowIso = new Date().toISOString();
  const baseSlug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const uniqueId =
    state.categories.some((c) => c.id === baseSlug) || !baseSlug
      ? `${baseSlug || 'kategori'}-${Date.now().toString().slice(-4)}`
      : baseSlug;

  const created: CmsCategory = {
    id: uniqueId,
    title: input.title.trim(),
    description:
      input.description.trim() ||
      'Kategori kebutuhan muslim Cordova Super Store.',
    image: input.image.trim() || '/images/alquran.webp',
    active: true,
    updatedAt: nowIso,
  };

  const activity: CmsActivity = {
    id: Date.now(),
    actor: 'Admin Cordova',
    initials: 'AC',
    avatarBg: 'bg-blue-100 text-blue-700',
    action: 'menambahkan kategori',
    target: created.title,
    createdAt: nowIso,
    source: 'Katalog Produk',
    badgeLabel: 'Ditambahkan',
    badgeTone: 'blue',
    type: 'category',
  };

  commit(
    {
      ...state,
      categories: [created, ...state.categories],
      activities: [activity, ...state.activities].slice(0, 50),
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    void (async () => {
      const { error } = await client.from('cms_categories').insert({
        id: created.id,
        title: created.title,
        description: created.description,
        image: created.image,
        active: created.active,
        sort_order: 0,
        updated_at: created.updatedAt,
      });
      if (error) {
        console.warn('[Cordova CMS] Gagal menambah kategori:', error.message);
        await refreshCmsFromSupabase();
        return;
      }
      await pushActivityToSupabase(activity);
      channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
    })();
  }

  return created;
}

export async function updateCategory(
  id: string,
  patch: Partial<Omit<CmsCategory, 'id' | 'updatedAt'>>
): Promise<boolean> {
  const nowIso = new Date().toISOString();
  const existing = state.categories.find((c) => c.id === id);
  if (!existing) return false;

  const updatedTitle = (patch.title ?? existing.title).trim() || existing.title;
  const nextCategories = state.categories.map((c) =>
    c.id === id
      ? {
          ...c,
          ...patch,
          title: updatedTitle,
          updatedAt: nowIso,
        }
      : c
  );

  const isVisibilityOnly =
    patch.active !== undefined &&
    patch.title === undefined &&
    patch.description === undefined &&
    patch.image === undefined;

  const activity: CmsActivity = {
    id: Date.now(),
    actor: 'Admin Cordova',
    initials: 'AC',
    avatarBg: 'bg-amber-100 text-amber-700',
    action: isVisibilityOnly
      ? patch.active
        ? 'menampilkan kategori'
        : 'menyembunyikan kategori'
      : 'memperbarui kategori',
    target: updatedTitle,
    createdAt: nowIso,
    source: 'Katalog Produk',
    badgeLabel: isVisibilityOnly
      ? patch.active
        ? 'Ditampilkan'
        : 'Tersembunyi'
      : 'Diperbarui',
    badgeTone: isVisibilityOnly ? (patch.active ? 'green' : 'neutral') : 'amber',
    type: 'category',
  };

  commit(
    {
      ...state,
      categories: nextCategories,
      activities: [activity, ...state.activities].slice(0, 50),
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured && supabase) {
    const updatedRow = nextCategories.find((c) => c.id === id);
    if (!updatedRow) return false;

    const { error } = await supabase
      .from('cms_categories')
      .update({
        title: updatedRow.title,
        description: updatedRow.description,
        image: updatedRow.image,
        active: updatedRow.active,
        updated_at: updatedRow.updatedAt,
      })
      .eq('id', id);

    if (error) {
      console.warn('[Cordova CMS] Gagal memperbarui kategori:', error.message);
      await refreshCmsFromSupabase();
      return false;
    }

    await pushActivityToSupabase(activity);
    channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
  }

  return true;
}

export async function deleteCategory(id: string): Promise<boolean> {
  const existing = state.categories.find((c) => c.id === id);
  if (!existing) return false;

  const nowIso = new Date().toISOString();
  const activity: CmsActivity = {
    id: Date.now(),
    actor: 'Admin Cordova',
    initials: 'AC',
    avatarBg: 'bg-rose-100 text-rose-700',
    action: 'menghapus kategori',
    target: existing.title,
    createdAt: nowIso,
    source: 'Katalog Produk',
    badgeLabel: 'Dihapus',
    badgeTone: 'rose',
    type: 'category',
  };

  commit(
    {
      ...state,
      categories: state.categories.filter((c) => c.id !== id),
      activities: [activity, ...state.activities].slice(0, 50),
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('cms_categories').delete().eq('id', id);
    if (error) {
      console.warn('[Cordova CMS] Gagal menghapus kategori:', error.message);
      await refreshCmsFromSupabase();
      return false;
    }
    await pushActivityToSupabase(activity);
    channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
  }

  return true;
}

export function addArticle(input: {
  title: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  category: string;
  status?: 'published' | 'draft';
  image: string;
  imageAlt?: string;
  featured: boolean;
  author: string;
  focusKeyword?: string;
  seoTitle?: string;
  metaDescription?: string;
  keywords?: string[];
}): CmsArticle {
  const now = new Date();
  const nowIso = now.toISOString();
  const cleanTitle = input.title.trim();
  const status: 'published' | 'draft' = input.status === 'draft' ? 'draft' : 'published';
  const baseSlug = slugifyTitle(input.slug?.trim() || cleanTitle) || `artikel-${Date.now()}`;
  const uniqueSlug = state.articles.some((a) => a.slug === baseSlug)
    ? `${baseSlug}-${Date.now().toString().slice(-4)}`
    : baseSlug;
  const cleanExcerpt =
    input.excerpt?.trim() ||
    `Publikasi terbaru Cordova Super Store terkait ${cleanTitle}.`;

  const created: CmsArticle = {
    id: Date.now(),
    slug: uniqueSlug,
    title: cleanTitle,
    excerpt: cleanExcerpt,
    content:
      input.content?.trim() ||
      `${cleanTitle}\n\nCordova Super Store Makassar hadir sebagai One-Stop Islamic Store yang melayani kebutuhan ibadah dan keseharian keluarga Muslim sejak 1998.\n\nUntuk informasi produk, ketersediaan stok, atau pemesanan, silakan kunjungi outlet kami di Jl. Abdullah Dg. Sirua No. 431 Makassar atau hubungi admin WhatsApp resmi Cordova.`,
    category: input.category,
    status,
    date: formatIndoDate(now),
    publishedAt: nowIso,
    image: input.image.trim() || '/images/features/feature-1.webp',
    imageAlt:
      input.imageAlt?.trim() || `${cleanTitle} — Cordova Super Store Makassar`,
    featured: status === 'published' ? input.featured : false,
    author: input.author.trim() || 'Admin Cordova',
    focusKeyword: input.focusKeyword?.trim() || '',
    seoTitle: input.seoTitle?.trim() || cleanTitle,
    metaDescription: input.metaDescription?.trim() || cleanExcerpt,
    keywords:
      input.keywords && input.keywords.length > 0
        ? input.keywords
        : [
            ...(input.focusKeyword?.trim() ? [input.focusKeyword.trim()] : []),
            'cordova super store',
            'toko islami makassar',
          ],
    updatedAt: nowIso,
  };

  const baseArticles = created.featured
    ? state.articles.map((a) => ({ ...a, featured: false }))
    : state.articles;

  const activity: CmsActivity = {
    id: Date.now() + 1,
    actor: created.author,
    initials: makeInitials(created.author),
    avatarBg: 'bg-emerald-100 text-emerald-700',
    action: status === 'draft' ? 'menyimpan draft artikel' : 'menerbitkan artikel',
    target: created.title,
    createdAt: nowIso,
    source: 'News Room',
    badgeLabel: status === 'draft' ? 'Draft' : created.featured ? 'Utama' : 'Terbit',
    badgeTone: status === 'draft' ? 'neutral' : created.featured ? 'amber' : 'green',
    type: 'article',
  };

  commit(
    {
      ...state,
      articles: [created, ...baseArticles],
      activities: [activity, ...state.activities].slice(0, 50),
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    void (async () => {
      if (created.featured) {
        await client
          .from('cms_articles')
          .update({ featured: false })
          .eq('featured', true);
      }
      const { error } = await client.from('cms_articles').insert({
        id: created.id,
        slug: created.slug,
        title: created.title,
        excerpt: created.excerpt,
        content: created.content,
        category: created.category,
        status: created.status,
        date: created.date,
        published_at: created.publishedAt,
        image: created.image,
        image_alt: created.imageAlt,
        featured: created.featured,
        author: created.author,
        focus_keyword: created.focusKeyword,
        seo_title: created.seoTitle,
        meta_description: created.metaDescription,
        keywords: created.keywords,
        updated_at: created.updatedAt,
      });
      if (error) {
        console.warn('[Cordova CMS] Gagal menambah artikel:', error.message);
        await refreshCmsFromSupabase();
        return;
      }
      await pushActivityToSupabase(activity);
      channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
    })();
  }

  return created;
}

export function updateArticle(
  id: number,
  patch: Partial<Omit<CmsArticle, 'id' | 'updatedAt'>>
) {
  const existing = state.articles.find((a) => a.id === id);
  if (!existing) return;

  const nowIso = new Date().toISOString();
  const updatedTitle = (patch.title ?? existing.title).trim() || existing.title;
  const updatedSlug =
    patch.slug !== undefined
      ? slugifyTitle(patch.slug.trim() || updatedTitle) || existing.slug
      : existing.slug;
  const updatedStatus = patch.status ?? existing.status;
  const setAsFeatured = updatedStatus === 'published' && patch.featured === true;

  const nextArticles = state.articles.map((a) => {
    if (a.id === id) {
      return {
        ...a,
        ...patch,
        title: updatedTitle,
        slug: updatedSlug,
        status: updatedStatus,
        featured: updatedStatus === 'draft' ? false : (patch.featured ?? a.featured),
        updatedAt: nowIso,
      };
    }
    return setAsFeatured ? { ...a, featured: false } : a;
  });

  const activity: CmsActivity = {
    id: Date.now(),
    actor: patch.author || existing.author,
    initials: makeInitials(patch.author || existing.author),
    avatarBg: 'bg-blue-100 text-blue-700',
    action: 'memperbarui artikel',
    target: updatedTitle,
    createdAt: nowIso,
    source: 'News Room',
    badgeLabel: 'Diperbarui',
    badgeTone: 'blue',
    type: 'article',
  };

  commit(
    {
      ...state,
      articles: nextArticles,
      activities: [activity, ...state.activities].slice(0, 50),
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    const updatedRow = nextArticles.find((a) => a.id === id);
    if (updatedRow) {
      void (async () => {
        if (setAsFeatured) {
          await client
            .from('cms_articles')
            .update({ featured: false })
            .neq('id', id)
            .eq('featured', true);
        }
        const { error } = await client
          .from('cms_articles')
          .update({
            slug: updatedRow.slug,
            title: updatedRow.title,
            excerpt: updatedRow.excerpt,
            content: updatedRow.content,
            category: updatedRow.category,
            status: updatedRow.status,
            image: updatedRow.image,
            image_alt: updatedRow.imageAlt,
            featured: updatedRow.featured,
            author: updatedRow.author,
            focus_keyword: updatedRow.focusKeyword,
            seo_title: updatedRow.seoTitle,
            meta_description: updatedRow.metaDescription,
            keywords: updatedRow.keywords,
            updated_at: updatedRow.updatedAt,
          })
          .eq('id', id);
        if (error) {
          console.warn('[Cordova CMS] Gagal memperbarui artikel:', error.message);
          await refreshCmsFromSupabase();
          return;
        }
        await pushActivityToSupabase(activity);
        channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
      })();
    }
  }
}

export function toggleFeaturedArticle(id: number) {
  const target = state.articles.find((a) => a.id === id);
  if (!target) return;

  const nowIso = new Date().toISOString();
  const nextFeatured = !target.featured;

  const nextArticles = state.articles.map((a) =>
    a.id === id
      ? { ...a, featured: nextFeatured, updatedAt: nowIso }
      : { ...a, featured: false }
  );

  const activity: CmsActivity = {
    id: Date.now(),
    actor: 'Admin Cordova',
    initials: 'AC',
    avatarBg: 'bg-amber-100 text-amber-700',
    action: nextFeatured
      ? 'menjadikan artikel utama'
      : 'melepas status utama',
    target: target.title,
    createdAt: nowIso,
    source: 'News Room',
    badgeLabel: nextFeatured ? 'Utama' : 'Reguler',
    badgeTone: nextFeatured ? 'amber' : 'neutral',
    type: 'article',
  };

  commit(
    {
      ...state,
      articles: nextArticles,
      activities: [activity, ...state.activities].slice(0, 50),
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured && supabase) {
    const client = supabase;
    void (async () => {
      await client
        .from('cms_articles')
        .update({ featured: false })
        .neq('id', id)
        .eq('featured', true);
      const { error } = await client
        .from('cms_articles')
        .update({ featured: nextFeatured, updated_at: nowIso })
        .eq('id', id);
      if (error) {
        console.warn('[Cordova CMS] Gagal mengubah status artikel utama:', error.message);
        await refreshCmsFromSupabase();
        return;
      }
      await pushActivityToSupabase(activity);
      channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
    })();
  }
}

export async function deleteArticle(id: number): Promise<boolean> {
  const existing = state.articles.find((a) => a.id === id);
  if (!existing) return false;

  const nowIso = new Date().toISOString();
  const activity: CmsActivity = {
    id: Date.now(),
    actor: 'Admin Cordova',
    initials: 'AC',
    avatarBg: 'bg-rose-100 text-rose-700',
    action: 'menghapus artikel',
    target: existing.title,
    createdAt: nowIso,
    source: 'News Room',
    badgeLabel: 'Dihapus',
    badgeTone: 'rose',
    type: 'article',
  };

  commit(
    {
      ...state,
      articles: state.articles.filter((a) => a.id !== id),
      activities: [activity, ...state.activities].slice(0, 50),
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('cms_articles').delete().eq('id', id);
    if (error) {
      console.warn('[Cordova CMS] Gagal menghapus artikel:', error.message);
      await refreshCmsFromSupabase();
      return false;
    }
    await pushActivityToSupabase(activity);
    channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
  }

  return true;
}

export function logContactInquiry() {
  if (isWithinCooldown('inquiry')) return;

  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = getWitaDateKey(now);

  commit(
    {
      ...state,
      analytics: {
        ...state.analytics,
        inquiries: state.analytics.inquiries + 1,
        ctaClicks: {
          ...state.analytics.ctaClicks,
          whatsapp: state.analytics.ctaClicks.whatsapp + 1,
        },
      },
      lastUpdatedAt: nowIso,
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured) {
    void recordAnalyticsEventRemote({
      eventKey: generateInteractionKey('inquiry'),
      eventType: 'inquiry',
      dateKey: todayKey,
    });
    void recordAnalyticsEventRemote({
      eventKey: generateInteractionKey('cta:whatsapp'),
      eventType: 'cta_click',
      channel: 'whatsapp',
      dateKey: todayKey,
    });
  }
}

export async function resetAnalyticsData(): Promise<boolean> {
  pageViewInFlightDate = null;
  recentInteractionTimestamps.clear();

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DEVICE_LEDGER_KEY);
      window.localStorage.removeItem(LEGACY_DEVICE_LEDGER_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('cms_analytics_events')
      .delete()
      .gte('id', 0);

    if (error) {
      console.warn('[Cordova Analytics] Gagal mereset analitik:', error.message);
      return false;
    }
  }

  commit(
    {
      ...state,
      analytics: createEmptyAnalytics(),
      lastUpdatedAt: new Date().toISOString(),
    },
    { broadcast: !isSupabaseConfigured }
  );

  if (isSupabaseConfigured) {
    channel?.postMessage({ kind: 'supabase_sync' } satisfies CmsBroadcastMessage);
  }

  return true;
}

export function resetCmsData() {
  pageViewInFlightDate = null;
  recentInteractionTimestamps.clear();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DEVICE_LEDGER_KEY);
      window.localStorage.removeItem(LEGACY_DEVICE_LEDGER_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  const fresh = createDefaultState();
  commit(fresh);
}

export function formatRelativeTime(isoDate: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 10) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} detik lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'Kemarin';
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return formatIndoDate(new Date(isoDate));
}
