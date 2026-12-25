import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Home,
  FileEdit,
  Layers,
  MoreHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Inbox,
  Plus,
  Info,
  Briefcase,
  MousePointerClick,
  LogOut,
  Trash2,
  Star,
  X,
  Menu,
  Pencil,
  RotateCcw,
  Search,
  LayoutGrid,
  List,
  Globe,
  Check,
  ArrowLeft,
  Save,
  Heading2,
  Quote,
  Upload,
  RefreshCw,
  ImagePlus,
  AlertTriangle,
  Calendar,
  Clock,
  User,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { analyzeArticleSeo, slugifyTitle } from '@/lib/articleSeo';
import { processUploadedImage } from '@/lib/imageUpload';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  useCmsStore,
  addCategory,
  updateCategory,
  deleteCategory,
  addArticle,
  updateArticle,
  deleteArticle,
  toggleFeaturedArticle,
  resetCmsData,
  resetAnalyticsData,
  refreshCmsFromSupabase,
  formatRelativeTime,
  getWitaDateKey,
  type CmsCategory,
  type CmsArticle,
  type CmsActivity,
} from '@/lib/cmsStore';

type AdminSection =
  | 'summary'
  | 'categories'
  | 'articles'
  | 'featured'
  | 'activity'
  | 'article-editor';

interface AdminDashboardPageProps {
  adminEmail?: string | null;
  onNavigateHome?: () => void;
  onLogout?: () => void;
  onPreviewArticle?: (articleSlug: string) => void;
}

interface ConfirmModalState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'warning';
  onConfirm: () => void;
}

const HATCH_BG: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(-45deg, rgba(148,163,184,0.16) 0px, rgba(148,163,184,0.16) 2px, transparent 2px, transparent 7px)',
};

const DOT_GRID_BG: React.CSSProperties = {
  backgroundImage:
    'radial-gradient(rgba(148,163,184,0.28) 1px, transparent 1px)',
  backgroundSize: '12px 12px',
};

const BAR_HIGHLIGHT = {
  color: 'bg-[#1F66B5]',
  textColor: 'text-white',
  pillBg: 'bg-[#EEF6FD] text-[#14355A]',
};

const BAR_DEFAULT = {
  color: 'bg-[#E5EAF0]',
  textColor: 'text-neutral-700',
  pillBg: 'bg-neutral-100 text-neutral-600',
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  adminEmail,
  onLogout,
  onPreviewArticle,
}) => {
  const { categories, articles, activities, analytics } = useCmsStore();

  const [activeSection, setActiveSection] = useState<AdminSection>('summary');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activityFilter, setActivityFilter] = useState<'all' | 'category' | 'article'>('all');
  const [chartMode, setChartMode] = useState<'categories' | 'visits'>('categories');
  const [categorySearch, setCategorySearch] = useState<string>('');
  const [categoryStatusFilter, setCategoryStatusFilter] = useState<'ALL' | 'active' | 'hidden'>('ALL');
  const [categoryViewMode, setCategoryViewMode] = useState<'grid' | 'list'>('grid');
  const [articleFilter, setArticleFilter] = useState<string>('SEMUA');
  const [articleStatusFilter, setArticleStatusFilter] = useState<'ALL' | 'published' | 'draft'>('ALL');
  const [articleSearch, setArticleSearch] = useState<string>('');
  const [articleViewMode, setArticleViewMode] = useState<'grid' | 'list'>('grid');
  const [articlePage, setArticlePage] = useState<number>(1);
  const [uploadingTarget, setUploadingTarget] = useState<'article' | 'category' | null>(null);
  const [dragTarget, setDragTarget] = useState<'article' | 'category' | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);

  // Ticker ringan untuk memperbarui waktu relatif aktivitas
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-sync analitik & CMS dari Supabase saat dashboard dibuka, tab fokus, dan tiap 15 detik
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    void refreshCmsFromSupabase();

    const syncIfVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshCmsFromSupabase();
      }
    };

    const pollTimer = window.setInterval(syncIfVisible, 15000);
    window.addEventListener('focus', syncIfVisible);
    document.addEventListener('visibilitychange', syncIfVisible);

    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener('focus', syncIfVisible);
      document.removeEventListener('visibilitychange', syncIfVisible);
    };
  }, []);

  // ==========================================
  // MODAL STATES
  // ==========================================
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  useEffect(() => {
    if (!confirmModal && !isCategoryModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmModal) setConfirmModal(null);
        else if (isCategoryModalOpen) setIsCategoryModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmModal, isCategoryModalOpen]);

  const displayAdminEmail =
    adminEmail?.trim() ||
    (isSupabaseConfigured ? 'Admin Cordova (Cloud)' : 'admin@cordova.local');
  const adminInitials =
    displayAdminEmail
      .replace(/@.*$/, '')
      .split(/[._\-\s]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'AC';

  const filteredCategories = categories.filter((cat) => {
    const matchesStatus =
      categoryStatusFilter === 'ALL' ||
      (categoryStatusFilter === 'active' ? cat.active : !cat.active);
    const q = categorySearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      cat.title.toLowerCase().includes(q) ||
      cat.id.toLowerCase().includes(q) ||
      cat.description.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    title: '',
    description: '',
    image: '',
  });

  const [editingArticleId, setEditingArticleId] = useState<number | null>(null);
  const [editorReturnSection, setEditorReturnSection] =
    useState<Exclude<AdminSection, 'article-editor'>>('articles');
  const [slugTouched, setSlugTouched] = useState(false);
  const [articleForm, setArticleForm] = useState({
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    category: 'PRESS RELEASE',
    image: '',
    imageAlt: '',
    status: 'published' as 'published' | 'draft',
    featured: false,
    author: 'Admin Cordova',
    focusKeyword: '',
    seoTitle: '',
    metaDescription: '',
    keywordsText: '',
  });
  const [articleImgError, setArticleImgError] = useState(false);
  const [categoryImgError, setCategoryImgError] = useState(false);
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');
  const [initialArticleSnapshot, setInitialArticleSnapshot] = useState<string>('');
  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isArticleDirty =
    activeSection === 'article-editor' &&
    initialArticleSnapshot !== '' &&
    JSON.stringify(articleForm) !== initialArticleSnapshot;

  useEffect(() => {
    setArticleImgError(false);
  }, [articleForm.image]);

  useEffect(() => {
    setCategoryImgError(false);
  }, [categoryForm.image]);

  useEffect(() => {
    if (!isArticleDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isArticleDirty]);

  const liveSeoAnalysis = useMemo(
    () =>
      analyzeArticleSeo({
        title: articleForm.title,
        slug: articleForm.slug,
        seoTitle: articleForm.seoTitle,
        metaDescription: articleForm.metaDescription,
        excerpt: articleForm.excerpt,
        content: articleForm.content,
        focusKeyword: articleForm.focusKeyword,
        imageAlt: articleForm.imageAlt,
      }),
    [articleForm]
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 3000);
  };

  const handleImageFileUpload = async (
    target: 'article' | 'category',
    file: File | undefined | null
  ) => {
    if (!file) return;
    setUploadingTarget(target);
    try {
      const processed = await processUploadedImage(file, {
        maxWidth: target === 'article' ? 1200 : 800,
        quality: 0.82,
        folder: target === 'article' ? 'articles' : 'categories',
      });
      if (target === 'article') {
        setArticleForm((prev) => ({ ...prev, image: processed.url }));
      } else {
        setCategoryForm((prev) => ({ ...prev, image: processed.url }));
      }
      showToast(
        processed.storage === 'supabase'
          ? `Foto tersimpan di Cloud (${processed.sizeKb} KB · ${processed.width}×${processed.height}px).`
          : `Gambar siap (${processed.sizeKb} KB · ${processed.width}×${processed.height}px).`
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gagal memproses gambar yang dipilih.';
      showToast(message);
    } finally {
      setUploadingTarget(null);
      setDragTarget(null);
    }
  };

  // ==========================================
  // HANDLERS KATEGORI
  // ==========================================
  const openCreateCategory = () => {
    setEditingCategoryId(null);
    setCategoryForm({
      title: '',
      description: '',
      image: '',
    });
    setIsCategoryModalOpen(true);
  };

  const openEditCategory = (cat: CmsCategory) => {
    setEditingCategoryId(cat.id);
    setCategoryForm({
      title: cat.title,
      description: cat.description,
      image: cat.image,
    });
    setIsCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.title.trim()) return;

    if (editingCategoryId) {
      const ok = await updateCategory(editingCategoryId, {
        title: categoryForm.title,
        description: categoryForm.description,
        image: categoryForm.image || '/images/alquran.webp',
      });
      showToast(
        ok
          ? `Kategori "${categoryForm.title.trim()}" diperbarui secara realtime.`
          : 'Gagal memperbarui kategori di server.'
      );
    } else {
      const created = addCategory({
        title: categoryForm.title,
        description: categoryForm.description,
        image: categoryForm.image,
      });
      showToast(`Kategori "${created.title}" ditambahkan ke website.`);
    }

    setIsCategoryModalOpen(false);
    setEditingCategoryId(null);
  };

  const handleDeleteCategory = (cat: CmsCategory) => {
    setConfirmModal({
      title: 'Hapus Kategori Produk?',
      description: `Kategori "${cat.title}" akan dihapus secara permanen dan langsung hilang dari tampilan website publik.`,
      confirmLabel: 'Ya, Hapus Kategori',
      tone: 'danger',
      onConfirm: () => {
        void (async () => {
          const ok = await deleteCategory(cat.id);
          showToast(
            ok
              ? `Kategori "${cat.title}" dihapus.`
              : 'Gagal menghapus kategori di server.'
          );
        })();
      },
    });
  };

  const handleToggleCategoryActive = async (cat: CmsCategory) => {
    const nextActive = !cat.active;
    const ok = await updateCategory(cat.id, { active: nextActive });
    showToast(
      ok
        ? nextActive
          ? `Kategori "${cat.title}" ditampilkan di website.`
          : `Kategori "${cat.title}" disembunyikan dari website.`
        : 'Gagal mengubah visibilitas kategori di server.'
    );
  };

  // ==========================================
  // HANDLERS ARTIKEL (EDITOR TAB PENUH)
  // ==========================================
  const openCreateArticle = () => {
    if (activeSection !== 'article-editor') {
      setEditorReturnSection(activeSection);
    }
    const freshForm = {
      title: '',
      slug: '',
      excerpt: '',
      content: '',
      category: 'PRESS RELEASE',
      image: '',
      imageAlt: '',
      status: 'published' as 'published' | 'draft',
      featured: false,
      author: 'Admin Cordova',
      focusKeyword: '',
      seoTitle: '',
      metaDescription: '',
      keywordsText: 'cordova super store, toko islami makassar',
    };
    setEditingArticleId(null);
    setSlugTouched(false);
    setArticleForm(freshForm);
    setInitialArticleSnapshot(JSON.stringify(freshForm));
    setEditorTab('write');
    setActiveSection('article-editor');
    setSidebarOpen(false);
  };

  const openEditArticle = (art: CmsArticle) => {
    if (activeSection !== 'article-editor') {
      setEditorReturnSection(activeSection);
    }
    const loadedForm = {
      title: art.title,
      slug: art.slug,
      excerpt: art.excerpt,
      content: art.content,
      category: art.category,
      image: art.image,
      imageAlt: art.imageAlt,
      status: art.status,
      featured: art.featured,
      author: art.author,
      focusKeyword: art.focusKeyword,
      seoTitle: art.seoTitle,
      metaDescription: art.metaDescription,
      keywordsText: (art.keywords || []).join(', '),
    };
    setEditingArticleId(art.id);
    setSlugTouched(true);
    setArticleForm(loadedForm);
    setInitialArticleSnapshot(JSON.stringify(loadedForm));
    setEditorTab('write');
    setActiveSection('article-editor');
    setSidebarOpen(false);
  };

  const navigateAdminSection = (
    targetSection: Exclude<AdminSection, 'article-editor'>
  ) => {
    if (activeSection === 'article-editor' && isArticleDirty) {
      setConfirmModal({
        title: 'Tinggalkan Editor Tanpa Menyimpan?',
        description:
          'Perubahan pada artikel yang sedang Anda tulis belum disimpan dan akan hilang jika keluar sekarang.',
        confirmLabel: 'Ya, Tinggalkan',
        tone: 'warning',
        onConfirm: () => {
          setInitialArticleSnapshot('');
          setEditingArticleId(null);
          setEditorTab('write');
          setActiveSection(targetSection);
          setSidebarOpen(false);
        },
      });
      return;
    }

    if (activeSection === 'article-editor') {
      setInitialArticleSnapshot('');
      setEditingArticleId(null);
      setEditorTab('write');
    }
    setActiveSection(targetSection);
    setSidebarOpen(false);
  };

  const closeArticleEditor = () => {
    navigateAdminSection(editorReturnSection);
  };

  const insertContentBlock = (kind: 'subheading' | 'quote') => {
    const el = contentTextareaRef.current;
    const current = articleForm.content;
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? start;
    const before = current.slice(0, start);
    const selected = current.slice(start, end).trim();
    const after = current.slice(end);

    let prefix = '';
    let suffix = '';
    let innerText = '';

    if (kind === 'subheading') {
      prefix = '## ';
      innerText = selected.replace(/^#+\s*/, '') || 'Subjudul Bagian Baru';
    } else {
      prefix = '> "';
      suffix = '"';
      innerText =
        selected.replace(/^>\s*/, '').replace(/^"|"$/g, '') ||
        'Tulis kutipan penting di sini...';
    }

    const block = `${prefix}${innerText}${suffix}`;
    const leadBreak =
      before.length === 0
        ? ''
        : before.endsWith('\n\n')
        ? ''
        : before.endsWith('\n')
        ? '\n'
        : '\n\n';
    const trailBreak =
      after.length === 0
        ? '\n\n'
        : after.startsWith('\n\n')
        ? ''
        : after.startsWith('\n')
        ? '\n'
        : '\n\n';

    const nextContent = `${before}${leadBreak}${block}${trailBreak}${after}`;
    const selectStart = before.length + leadBreak.length + prefix.length;
    const selectEnd = selectStart + innerText.length;

    setArticleForm((prev) => ({
      ...prev,
      content: nextContent,
    }));

    window.requestAnimationFrame(() => {
      if (contentTextareaRef.current) {
        contentTextareaRef.current.focus();
        contentTextareaRef.current.setSelectionRange(selectStart, selectEnd);
      }
    });
  };

  const saveArticleWithStatus = (overrideStatus?: 'published' | 'draft') => {
    if (!articleForm.title.trim()) {
      setEditorTab('write');
      showToast('Judul artikel wajib diisi terlebih dahulu.');
      return;
    }

    const finalStatus = overrideStatus ?? articleForm.status;
    const finalFeatured = finalStatus === 'draft' ? false : articleForm.featured;
    const parsedKeywords = articleForm.keywordsText
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    if (editingArticleId !== null) {
      updateArticle(editingArticleId, {
        title: articleForm.title,
        slug: articleForm.slug,
        excerpt: articleForm.excerpt,
        content: articleForm.content,
        category: articleForm.category,
        image: articleForm.image || '/images/features/feature-1.webp',
        imageAlt: articleForm.imageAlt,
        status: finalStatus,
        featured: finalFeatured,
        author: articleForm.author,
        focusKeyword: articleForm.focusKeyword,
        seoTitle: articleForm.seoTitle,
        metaDescription: articleForm.metaDescription,
        keywords: parsedKeywords,
      });
      showToast(
        finalStatus === 'draft'
          ? 'Artikel disimpan sebagai draft (belum tampil di publik).'
          : 'Artikel & pengaturan SEO diperbarui secara realtime.'
      );
    } else {
      addArticle({
        title: articleForm.title,
        slug: articleForm.slug,
        excerpt: articleForm.excerpt,
        content: articleForm.content,
        category: articleForm.category,
        image: articleForm.image,
        imageAlt: articleForm.imageAlt,
        status: finalStatus,
        featured: finalFeatured,
        author: articleForm.author,
        focusKeyword: articleForm.focusKeyword,
        seoTitle: articleForm.seoTitle,
        metaDescription: articleForm.metaDescription,
        keywords: parsedKeywords,
      });
      showToast(
        finalStatus === 'draft'
          ? 'Draft artikel tersimpan.'
          : 'Artikel SEO baru dipublikasikan ke News Room.'
      );
    }

    setInitialArticleSnapshot('');
    setEditorTab('write');
    setActiveSection('articles');
    setEditingArticleId(null);
  };

  const handleSaveArticle = (e: React.FormEvent) => {
    e.preventDefault();
    saveArticleWithStatus();
  };

  const handleDeleteArticle = (art: CmsArticle) => {
    setConfirmModal({
      title: 'Hapus Artikel News Room?',
      description: `Artikel "${art.title}" akan dihapus secara permanen dari daftar publikasi News Room.`,
      confirmLabel: 'Ya, Hapus Artikel',
      tone: 'danger',
      onConfirm: () => {
        void (async () => {
          const ok = await deleteArticle(art.id);
          showToast(
            ok
              ? 'Artikel dihapus dari News Room.'
              : 'Gagal menghapus artikel di server.'
          );
        })();
      },
    });
  };

  const handleToggleFeatured = (id: number) => {
    toggleFeaturedArticle(id);
    showToast('Artikel utama News Room diperbarui.');
  };

  const handleResetData = () => {
    setConfirmModal({
      title: 'Reset Seluruh Data Lokal?',
      description:
        'Seluruh kategori, artikel, riwayat aktivitas, dan statistik interaksi di browser ini akan dikembalikan ke data awal bawaan.',
      confirmLabel: 'Ya, Reset Data',
      tone: 'warning',
      onConfirm: () => {
        resetCmsData();
        showToast('Data dikembalikan ke kondisi awal.');
      },
    });
  };

  const handleManualSync = async () => {
    if (!isSupabaseConfigured || isSyncing) return;
    setIsSyncing(true);
    await refreshCmsFromSupabase();
    setIsSyncing(false);
    showToast('Data trafik & konten berhasil disinkronkan.');
  };

  const handleResetAnalytics = () => {
    setConfirmModal({
      title: 'Reset Statistik Analitik?',
      description:
        'Seluruh statistik kunjungan, klik CTA, dan klik kategori akan direset menjadi 0.',
      confirmLabel: 'Ya, Reset Analitik',
      tone: 'warning',
      onConfirm: () => {
        void (async () => {
          const ok = await resetAnalyticsData();
          showToast(
            ok
              ? 'Data analitik berhasil direset ke 0.'
              : 'Gagal mereset analitik di server. Pastikan Anda login sebagai admin.'
          );
        })();
      },
    });
  };

  // ==========================================
  // REALTIME ANALYTICS COMPUTATIONS (OPSI 1)
  // ==========================================
  const activeCategoriesCount = categories.filter((c) => c.active).length;
  const publishedArticlesCount = articles.filter((a) => a.status === 'published').length;
  const draftArticlesCount = articles.length - publishedArticlesCount;
  const featuredArticles = articles.filter((a) => a.featured && a.status === 'published');
  const uniqueArticleTopics = new Set(articles.map((a) => a.category)).size;
  const inquiryCount = analytics.inquiries;

  const totalCtaClicks =
    analytics.ctaClicks.whatsapp +
    analytics.ctaClicks.maps +
    analytics.ctaClicks.socialMarketplace;

  const ctaStats = useMemo(() => {
    const wa = analytics.ctaClicks.whatsapp;
    const maps = analytics.ctaClicks.maps;
    const social = analytics.ctaClicks.socialMarketplace;
    const sum = wa + maps + social;

    if (sum === 0) {
      return {
        total: 0,
        whatsapp: { count: 0, pct: 0 },
        maps: { count: 0, pct: 0 },
        social: { count: 0, pct: 0 },
      };
    }

    const pWa = Math.round((wa / sum) * 100);
    const pMaps = Math.round((maps / sum) * 100);
    const pSocial = Math.max(0, 100 - pWa - pMaps);

    return {
      total: sum,
      whatsapp: { count: wa, pct: pWa },
      maps: { count: maps, pct: pMaps },
      social: { count: social, pct: pSocial },
    };
  }, [analytics.ctaClicks]);

  // Grafik Batang: Kategori Paling Diminati (klik nyata) ATAU Kunjungan 4 Hari Terakhir
  const chartData = useMemo(() => {
    if (chartMode === 'categories') {
      const ranked = [...categories]
        .map((cat) => ({
          cat,
          clicks: analytics.categoryClicks[cat.id] || 0,
        }))
        .sort((a, b) => b.clicks - a.clicks)
        .slice(0, 4);

      const totalCatClicks = ranked.reduce((s, r) => s + r.clicks, 0);
      const maxVal = Math.max(...ranked.map((r) => r.clicks), 0);
      const avgVal =
        ranked.length > 0 ? +(totalCatClicks / ranked.length).toFixed(1) : 0;

      const ordered =
        ranked.length === 4
          ? [ranked[3], ranked[1], ranked[0], ranked[2]]
          : ranked;

      const highestIndex =
        maxVal > 0 ? ordered.findIndex((item) => item.clicks === maxVal) : -1;

      return {
        hasData: maxVal > 0,
        unit: 'klik',
        avgLabel: maxVal > 0 ? `Rata-rata ${avgVal} klik` : 'Belum ada klik',
        avgPct:
          maxVal > 0
            ? Math.min(90, Math.max(16, Math.round((avgVal / maxVal) * 84)))
            : 40,
        bars: ordered.map(({ cat, clicks }, idx) => {
          const heightPct =
            maxVal > 0
              ? clicks === 0
                ? 10
                : Math.max(20, Math.round((clicks / maxVal) * 84))
              : 14;
          const sharePct =
            totalCatClicks > 0 ? Math.round((clicks / totalCatClicks) * 100) : 0;
          const isHighest = idx === highestIndex;
          const style = isHighest ? BAR_HIGHLIGHT : BAR_DEFAULT;
          return {
            key: cat.id,
            label: cat.title.split(' ')[0],
            fullLabel: cat.title,
            initials: cat.title.slice(0, 1).toUpperCase(),
            value: clicks,
            displayInside: maxVal > 0 ? `${sharePct}%` : '0',
            heightPct,
            isHighest,
            ...style,
          };
        }),
      };
    }

    // Mode Kunjungan 4 Hari Terakhir (WITA)
    const today = new Date(nowMs);
    const last4Days = [3, 2, 1, 0].map((daysAgo) => {
      const d = new Date(today);
      d.setDate(d.getDate() - daysAgo);
      const key = getWitaDateKey(d);
      const shortDay =
        daysAgo === 0
          ? 'Hari ini'
          : daysAgo === 1
          ? 'Kemarin'
          : new Intl.DateTimeFormat('id-ID', {
              weekday: 'short',
              timeZone: 'Asia/Makassar',
            }).format(d);
      const fullDate = new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Makassar',
      }).format(d);

      return {
        key,
        shortDay,
        fullDate,
        visits: analytics.dailyVisits[key] || 0,
      };
    });

    const totalVisits4d = last4Days.reduce((s, d) => s + d.visits, 0);
    const maxVal = Math.max(...last4Days.map((d) => d.visits), 0);
    const avgVal = +(totalVisits4d / last4Days.length).toFixed(1);
    const highestDayIndex =
      maxVal > 0
        ? last4Days.reduce(
            (bestIdx, day, idx) =>
              day.visits >= last4Days[bestIdx].visits ? idx : bestIdx,
            0
          )
        : -1;

    return {
      hasData: maxVal > 0,
      unit: 'kunj.',
      avgLabel: maxVal > 0 ? `Rata-rata ${avgVal}/hari` : 'Belum ada kunjungan',
      avgPct:
        maxVal > 0
          ? Math.min(90, Math.max(16, Math.round((avgVal / maxVal) * 84)))
          : 40,
      bars: last4Days.map((day, idx) => {
        const heightPct =
          maxVal > 0
            ? day.visits === 0
              ? 10
              : Math.max(22, Math.round((day.visits / maxVal) * 84))
            : 14;
        const isHighest = idx === highestDayIndex;
        const style = isHighest ? BAR_HIGHLIGHT : BAR_DEFAULT;
        return {
          key: day.key,
          label: day.shortDay,
          fullLabel: `${day.shortDay} (${day.fullDate})`,
          initials: day.shortDay.slice(0, 1).toUpperCase(),
          value: day.visits,
          displayInside: `${day.visits}`,
          heightPct,
          isHighest,
          ...style,
        };
      }),
    };
  }, [categories, analytics.categoryClicks, analytics.dailyVisits, chartMode, nowMs]);

  const filteredArticles = articles.filter((a) => {
    const matchesCategory =
      articleFilter === 'SEMUA' || a.category === articleFilter;
    const matchesStatus =
      articleStatusFilter === 'ALL' || a.status === articleStatusFilter;
    const q = articleSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.author.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q);
    return matchesCategory && matchesStatus && matchesQuery;
  });

  const filteredActivities = activities.filter(
    (act) => activityFilter === 'all' || act.type === activityFilter
  );

  const sectionTitleMap: Record<AdminSection, string> = {
    summary: 'Ringkasan',
    categories: 'Kategori Produk',
    articles: 'News Room',
    featured: 'Artikel Utama',
    activity: 'Aktivitas',
    'article-editor': editingArticleId !== null ? 'Edit Artikel' : 'Tulis Artikel',
  };

  const navItems: {
    id: AdminSection;
    label: string;
    icon: LucideIcon;
    count?: number;
  }[] = [
    { id: 'summary', label: 'Ringkasan', icon: Home },
    { id: 'categories', label: 'Kategori Produk', icon: Layers, count: categories.length },
    { id: 'articles', label: 'News Room', icon: FileEdit, count: articles.length },
    { id: 'featured', label: 'Artikel Utama', icon: Star, count: featuredArticles.length },
    { id: 'activity', label: 'Aktivitas', icon: Inbox, count: activities.length },
  ];

  const badgeToneClasses: Record<CmsActivity['badgeTone'], string> = {
    blue: 'bg-[#EEF6FD] text-[#14355A] border-[#D8E7F8]',
    neutral: 'bg-neutral-100 text-neutral-600 border-neutral-200/70',
    green: 'bg-neutral-100 text-neutral-700 border-neutral-200/80',
    rose: 'bg-neutral-100 text-neutral-500 border-neutral-200/70',
    amber: 'bg-[#EEF6FD] text-[#1F66B5] border-[#D8E7F8]',
  };

  const badgeDotClasses: Record<CmsActivity['badgeTone'], string> = {
    blue: 'bg-[#1F66B5]',
    neutral: 'bg-neutral-400',
    green: 'bg-[#14355A]',
    rose: 'bg-neutral-400',
    amber: 'bg-[#1F66B5]',
  };

  return (
    <div className="w-full h-screen min-h-screen bg-white text-neutral-900 font-['Plus_Jakarta_Sans','Inter','Poppins',sans-serif] flex flex-col overflow-hidden">
      {/* Toast Notifikasi */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-[60] bg-neutral-900 text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 text-xs font-medium border border-neutral-800">
          <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ========================================================
          TOP HEADER BAR
          ======================================================== */}
      <header className="h-[52px] bg-white border-b border-neutral-200/80 px-4 lg:px-5 flex items-center justify-between gap-3 shrink-0 z-20">
        {/* Left: Mobile Menu + Logo + Breadcrumb + Realtime Clock */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 cursor-pointer"
            aria-label="Toggle Menu"
          >
            <Menu size={18} />
          </button>

          <button
            onClick={() => navigateAdminSection('summary')}
            title="Cordova Super Store"
            className="w-7 h-7 rounded-lg bg-[#14355A] flex items-center justify-center p-1 shrink-0 cursor-pointer hover:bg-[#1F66B5] transition"
          >
            <img
              src="/images/icon.png"
              alt="Cordova"
              className="w-full h-full object-contain brightness-0 invert"
            />
          </button>

          <div className="flex items-center gap-1.5 text-xs sm:text-[13px] truncate">
            <span className="text-neutral-400 font-medium">Cordova</span>
            <span className="text-neutral-300">/</span>
            {activeSection === 'article-editor' && (
              <>
                <button
                  type="button"
                  onClick={() => navigateAdminSection('articles')}
                  className="text-neutral-400 hover:text-neutral-700 font-medium cursor-pointer"
                >
                  News Room
                </button>
                <span className="text-neutral-300">/</span>
              </>
            )}
            <span className="text-neutral-900 font-semibold truncate">
              {sectionTitleMap[activeSection]}
            </span>
          </div>
        </div>

        {/* Right: Admin Email Profile + Logout */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            title={displayAdminEmail}
            className="inline-flex items-center gap-2 h-8 pl-1.5 pr-3 rounded-full border border-neutral-200/80 bg-neutral-50/70"
          >
            <span className="w-5 h-5 rounded-full bg-[#14355A] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
              {adminInitials}
            </span>
            <span className="text-xs font-medium text-neutral-700 max-w-[140px] sm:max-w-[220px] truncate">
              {displayAdminEmail}
            </span>
          </div>

          <button
            onClick={onLogout}
            title="Keluar dari Portal Admin"
            className="w-8 h-8 rounded-lg border border-neutral-200/90 bg-white hover:bg-rose-50 hover:border-rose-200 text-neutral-500 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* ========================================================
          BODY: SIDEBAR + MAIN CONTENT
          ======================================================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px] z-30 lg:hidden"
          />
        )}

        {/* SIDEBAR NAVIGASI TUNGGAL */}
        <aside
          className={`${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } fixed lg:static inset-y-0 left-0 top-[52px] lg:top-0 w-[220px] bg-white border-r border-neutral-200/80 flex flex-col justify-between p-3 shrink-0 z-40 transition-transform duration-200 overflow-y-auto`}
        >
          <nav className="space-y-0.5">
            <div className="px-2 pb-1.5 text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">
              Menu
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeSection === item.id ||
                (activeSection === 'article-editor' && item.id === 'articles');
              return (
                <button
                  key={item.id}
                  onClick={() =>
                    navigateAdminSection(
                      item.id as Exclude<AdminSection, 'article-editor'>
                    )
                  }
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F3F4F6] text-neutral-900 font-semibold'
                      : 'text-neutral-600 hover:bg-neutral-100/70 hover:text-neutral-900 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      size={14}
                      className={isActive ? 'text-neutral-900' : 'text-neutral-400'}
                    />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-[11px] tabular-nums ${
                        isActive ? 'font-semibold text-neutral-800' : 'text-neutral-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-3 mt-4 border-t border-neutral-100 space-y-1">
            {isSupabaseConfigured ? (
              <button
                onClick={handleResetAnalytics}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-neutral-400 hover:bg-neutral-100/70 hover:text-neutral-700 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset Analitik</span>
              </button>
            ) : (
              <button
                onClick={handleResetData}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-neutral-400 hover:bg-neutral-100/70 hover:text-neutral-700 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset Data Awal</span>
              </button>
            )}
          </div>
        </aside>

        {/* MAIN WORKSPACE */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-white">
          <div className="p-5 sm:p-6 space-y-6 max-w-6xl mx-auto">
            {/* ====================================================
                VIEW 1: RINGKASAN (REALTIME INTERAKSI & KONVERSI)
                ==================================================== */}
            {activeSection === 'summary' && (
              <>
                {/* 1. OVERVIEW KPI CARDS */}
                <section>
                  <h2 className="text-[13px] font-bold text-neutral-900 mb-3">
                    Overview
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {/* KPI 1: Kategori Produk */}
                    <div
                      onClick={() => setActiveSection('categories')}
                      className="relative rounded-2xl border border-neutral-200/80 bg-white p-4 overflow-hidden hover:border-neutral-300 transition-all cursor-pointer"
                    >
                      <div
                        className="absolute right-0 top-0 w-24 h-24 opacity-60 pointer-events-none"
                        style={DOT_GRID_BG}
                      />
                      <div className="relative flex items-start justify-between mb-3">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                          <span>Kategori produk</span>
                          <Info size={11} className="text-neutral-400" />
                        </span>
                        <span className="w-7 h-7 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center">
                          <FileText size={14} />
                        </span>
                      </div>
                      <div className="relative text-2xl font-bold text-neutral-900 tracking-tight leading-none mb-2 tabular-nums">
                        {categories.length}
                      </div>
                      <div className="relative flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1F66B5]" />
                        <span className="text-neutral-800 font-semibold tabular-nums">
                          {activeCategoriesCount} aktif
                        </span>
                        <span>tampil di web</span>
                      </div>
                    </div>

                    {/* KPI 2: Artikel News Room */}
                    <div
                      onClick={() => setActiveSection('articles')}
                      className="relative rounded-2xl border border-neutral-200/80 bg-white p-4 overflow-hidden hover:border-neutral-300 transition-all cursor-pointer"
                    >
                      <div
                        className="absolute right-0 top-0 w-24 h-24 opacity-60 pointer-events-none"
                        style={DOT_GRID_BG}
                      />
                      <div className="relative flex items-start justify-between mb-3">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                          <span>Artikel News Room</span>
                          <Info size={11} className="text-neutral-400" />
                        </span>
                        <span className="w-7 h-7 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center">
                          <Briefcase size={14} />
                        </span>
                      </div>
                      <div className="relative text-2xl font-bold text-neutral-900 tracking-tight leading-none mb-2 tabular-nums">
                        {articles.length}
                      </div>
                      <div className="relative flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
                        {draftArticlesCount > 0 ? (
                          <>
                            <span className="text-neutral-800 font-semibold tabular-nums">
                              {publishedArticlesCount} terbit
                            </span>
                            <span>· {draftArticlesCount} draft</span>
                          </>
                        ) : (
                          <>
                            <span className="text-neutral-800 font-semibold tabular-nums">
                              {featuredArticles.length} utama
                            </span>
                            <span>· {uniqueArticleTopics} topik berita</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* KPI 3: Kunjungan & Interaksi Pengunjung */}
                    <div
                      onClick={() => setActiveSection('activity')}
                      className="relative rounded-2xl border border-neutral-200/80 bg-white p-4 overflow-hidden hover:border-neutral-300 transition-all cursor-pointer"
                    >
                      <div
                        className="absolute right-0 top-0 w-24 h-24 opacity-60 pointer-events-none"
                        style={DOT_GRID_BG}
                      />
                      <div className="relative flex items-start justify-between mb-3">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                          <span>Kunjungan website</span>
                          <Info size={11} className="text-neutral-400" />
                        </span>
                        <span className="w-7 h-7 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center">
                          <MousePointerClick size={14} />
                        </span>
                      </div>
                      <div className="relative text-2xl font-bold text-neutral-900 tracking-tight leading-none mb-2 tabular-nums">
                        {analytics.pageViews}
                      </div>
                      <div className="relative flex items-center gap-1.5 text-[11px] font-medium text-neutral-500">
                        <span className="text-neutral-800 font-semibold tabular-nums">
                          {totalCtaClicks} klik CTA
                        </span>
                        <span>· {inquiryCount} pesan masuk</span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 2. ANALYTICS ROW (OPSI 1): KONVERSI KANAL BELANJA + MINAT KATEGORI / KUNJUNGAN */}
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left Card: Konversi Kanal Belanja (Real CTA Clicks) */}
                  <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 sm:p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-4">
                        <div>
                          <h3 className="text-[13px] font-bold text-neutral-900">
                            Konversi Kanal Belanja
                          </h3>
                          <p className="text-[11px] text-neutral-400 mt-0.5">
                            Total interaksi klik pengunjung per kanal secara realtime
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void handleManualSync();
                          }}
                          disabled={!isSupabaseConfigured || isSyncing}
                          title={
                            isSupabaseConfigured
                              ? 'Klik untuk menyinkronkan data trafik terbaru dari server'
                              : 'Mode penyimpanan lokal aktif'
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-neutral-200/80 hover:bg-neutral-50 text-[11px] font-medium text-neutral-600 transition-colors cursor-pointer disabled:cursor-default"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>{isSupabaseConfigured ? 'Realtime' : 'Lokal'}</span>
                          {isSupabaseConfigured && (
                            <RefreshCw
                              size={11}
                              className={`text-neutral-400 ${
                                isSyncing ? 'animate-spin text-[#1F66B5]' : ''
                              }`}
                            />
                          )}
                        </button>
                      </div>

                      <div className="flex items-baseline gap-2 mb-5">
                        <span className="text-[28px] font-bold text-neutral-900 tracking-tight leading-none tabular-nums">
                          {ctaStats.total}
                        </span>
                        <span className="text-xs text-neutral-400 font-medium">
                          Total klik kanal · {analytics.pageViews} kunjungan
                        </span>
                      </div>

                      {/* Real CTA Breakdown Columns */}
                      <div className="grid grid-cols-3 gap-2 mb-2">
                        <div className="border-l border-neutral-200/80 pl-2 pb-10">
                          <span className="text-xs font-bold text-neutral-900 tabular-nums">
                            {ctaStats.whatsapp.pct}%
                          </span>{' '}
                          <span className="text-[11px] text-neutral-400 tabular-nums">
                            {ctaStats.whatsapp.count} klik
                          </span>
                        </div>
                        <div className="border-l border-neutral-200/80 pl-2 pb-10">
                          <span className="text-xs font-bold text-neutral-900 tabular-nums">
                            {ctaStats.maps.pct}%
                          </span>{' '}
                          <span className="text-[11px] text-neutral-400 tabular-nums">
                            {ctaStats.maps.count} klik
                          </span>
                        </div>
                        <div className="border-l border-neutral-200/80 pl-2 pb-10">
                          <span className="text-xs font-bold text-neutral-900 tabular-nums">
                            {ctaStats.social.pct}%
                          </span>{' '}
                          <span className="text-[11px] text-neutral-400 tabular-nums">
                            {ctaStats.social.count} klik
                          </span>
                        </div>
                      </div>

                      {/* Segmented Bar Dinamis (Palet Monokrom Biru Cordova & Netral) */}
                      <div className="w-full h-3 rounded-full overflow-hidden flex gap-1 mb-4 bg-neutral-100">
                        {ctaStats.total === 0 ? (
                          <div
                            className="w-full h-full rounded-full border border-neutral-200/70"
                            style={HATCH_BG}
                          />
                        ) : (
                          <>
                            {ctaStats.whatsapp.pct > 0 && (
                              <div
                                className="h-full rounded-full bg-[#1F66B5] transition-all duration-500"
                                style={{ width: `${ctaStats.whatsapp.pct}%` }}
                              />
                            )}
                            {ctaStats.maps.pct > 0 && (
                              <div
                                className="h-full rounded-full bg-[#8FAFD6] transition-all duration-500"
                                style={{ width: `${ctaStats.maps.pct}%` }}
                              />
                            )}
                            {ctaStats.social.pct > 0 && (
                              <div
                                className="h-full rounded-full bg-neutral-100 border border-neutral-200/70 transition-all duration-500"
                                style={{
                                  ...HATCH_BG,
                                  width: `${ctaStats.social.pct}%`,
                                }}
                              />
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-neutral-500">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#1F66B5]" />
                          <span>WhatsApp</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#8FAFD6]" />
                          <span>Google Maps</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-neutral-300" />
                          <span>Sosmed &amp; Marketplace</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Card: Kategori Paling Diminati / Kunjungan 4 Hari Terakhir */}
                  <div className="rounded-2xl border border-neutral-200/80 bg-white p-4 sm:p-5 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2 mb-4">
                      <div>
                        <h3 className="text-[13px] font-bold text-neutral-900">
                          {chartMode === 'categories'
                            ? 'Kategori Paling Diminati'
                            : 'Kunjungan 4 Hari Terakhir'}
                        </h3>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          {chartMode === 'categories'
                            ? 'Total klik pengunjung pada tiap kategori produk'
                            : 'Pengunjung unik per perangkat setiap hari (WITA)'}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setChartMode((prev) =>
                            prev === 'categories' ? 'visits' : 'categories'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-neutral-200/80 bg-white hover:bg-neutral-50 text-[11px] font-medium text-neutral-700 cursor-pointer shrink-0"
                      >
                        <span>
                          {chartMode === 'categories'
                            ? 'Minat Kategori'
                            : 'Kunjungan Harian'}
                        </span>
                        <ChevronDown size={12} className="text-neutral-400" />
                      </button>
                    </div>

                    <div className="relative pt-4">
                      {/* Garis Rata-Rata Dinamis */}
                      <div
                        className="absolute left-0 right-0 border-t border-dashed border-neutral-300 z-10 pointer-events-none flex justify-end transition-all duration-500"
                        style={{ bottom: `calc(${chartData.avgPct}% + 28px)` }}
                      >
                        <span className="-mt-4 bg-white/95 px-1 text-[10px] font-medium text-neutral-400">
                          {chartData.avgLabel}
                        </span>
                      </div>

                      <div
                        className="grid gap-3 h-[168px] items-end"
                        style={{
                          gridTemplateColumns: `repeat(${Math.max(
                            1,
                            chartData.bars.length
                          )}, minmax(0, 1fr))`,
                        }}
                      >
                        {chartData.bars.map((bar) => (
                          <div
                            key={bar.key}
                            title={`${bar.fullLabel}: ${bar.value} ${chartData.unit}`}
                            className="h-full flex flex-col justify-end relative"
                          >
                            <div
                              className="w-full h-full rounded-xl bg-neutral-50/70 relative flex items-end overflow-visible"
                              style={HATCH_BG}
                            >
                              {bar.isHighest && (
                                <span
                                  className="absolute left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded-full bg-neutral-900 text-white text-[10px] font-semibold whitespace-nowrap shadow-sm tabular-nums"
                                  style={{ bottom: `calc(${bar.heightPct}% + 6px)` }}
                                >
                                  {bar.value} {chartData.unit}
                                </span>
                              )}

                              <div
                                className={`w-full rounded-xl flex items-end p-2 transition-all duration-500 ${
                                  chartData.hasData && bar.value > 0
                                    ? `${bar.color} ${bar.textColor}`
                                    : 'bg-neutral-200/80 text-neutral-500'
                                }`}
                                style={{ height: `${bar.heightPct}%` }}
                              >
                                <span className="text-[11px] font-bold leading-none tabular-nums">
                                  {bar.displayInside}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div
                        className="grid gap-3 mt-2.5"
                        style={{
                          gridTemplateColumns: `repeat(${Math.max(
                            1,
                            chartData.bars.length
                          )}, minmax(0, 1fr))`,
                        }}
                      >
                        {chartData.bars.map((bar) => (
                          <div
                            key={bar.key}
                            title={bar.fullLabel}
                            className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-600 font-medium truncate"
                          >
                            <span
                              className={`w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center shrink-0 ${bar.pillBg}`}
                            >
                              {bar.initials}
                            </span>
                            <span className="truncate">{bar.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>

                {/* 3. AKTIVITAS ADMIN TERBARU */}
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-[13px] font-bold text-neutral-900">
                      Aktivitas Admin Terbaru
                    </h2>

                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center bg-[#F4F5F7] p-0.5 rounded-lg text-[11px] overflow-x-auto">
                        {(
                          [
                            { id: 'all', label: 'Semua' },
                            { id: 'category', label: 'Kategori' },
                            { id: 'article', label: 'Artikel' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            onClick={() => setActivityFilter(f.id)}
                            className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-all cursor-pointer ${
                              activityFilter === f.id
                                ? 'bg-white text-neutral-900 shadow-2xs'
                                : 'text-neutral-500 hover:text-neutral-800'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <button
                        onClick={() => setActiveSection('activity')}
                        className="text-[11px] font-semibold text-neutral-600 hover:text-neutral-900 cursor-pointer shrink-0"
                      >
                        Lihat semua
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-neutral-200/80 bg-white divide-y divide-neutral-100 overflow-hidden">
                    {filteredActivities.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-neutral-400">
                        Belum ada aktivitas untuk filter ini.
                      </div>
                    ) : (
                      filteredActivities.slice(0, 6).map((act) => (
                        <div
                          key={act.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-neutral-50/60 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 bg-neutral-100 text-neutral-700">
                              {act.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs text-neutral-800 truncate">
                                <span className="font-semibold text-neutral-900">
                                  {act.actor}
                                </span>{' '}
                                <span className="text-neutral-500">{act.action}</span>{' '}
                                <span className="font-semibold text-neutral-900">
                                  {act.target}
                                </span>
                              </p>
                              <p className="text-[11px] text-neutral-400 mt-0.5">
                                {formatRelativeTime(act.createdAt, nowMs)} · {act.source}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-semibold ${badgeToneClasses[act.badgeTone]}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${badgeDotClasses[act.badgeTone]}`}
                              />
                              <span>{act.badgeLabel}</span>
                            </span>
                            <button
                              onClick={() =>
                                setActiveSection(
                                  act.type === 'category'
                                    ? 'categories'
                                    : act.type === 'article'
                                    ? 'articles'
                                    : 'activity'
                                )
                              }
                              className="text-neutral-400 hover:text-neutral-700 p-1 rounded cursor-pointer"
                              title="Lihat detail"
                            >
                              <MoreHorizontal size={14} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </>
            )}

            {/* ====================================================
                VIEW 2: KATEGORI PRODUK (CREATE, EDIT, TOGGLE, DELETE)
                ==================================================== */}
            {activeSection === 'categories' && (
              <section className="space-y-5">
                {/* Header & Controls Bar */}
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-neutral-900">
                        Daftar Kategori Produk
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[11px] font-semibold tabular-nums">
                        {filteredCategories.length}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Perubahan di sini langsung tersinkronisasi secara realtime ke section Kategori &amp; Tentang di website publik.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Pencarian Kategori */}
                    <div className="relative">
                      <Search
                        size={13}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        placeholder="Cari kategori..."
                        className="h-8 w-44 sm:w-52 pl-8 pr-7 rounded-lg border border-neutral-200/90 bg-white text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5] transition-colors"
                      />
                      {categorySearch && (
                        <button
                          type="button"
                          onClick={() => setCategorySearch('')}
                          aria-label="Hapus pencarian kategori"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>

                    {/* Filter Status Kategori */}
                    <div className="relative inline-flex items-center">
                      <select
                        aria-label="Filter status kategori"
                        value={categoryStatusFilter}
                        onChange={(e) =>
                          setCategoryStatusFilter(
                            e.target.value as 'ALL' | 'active' | 'hidden'
                          )
                        }
                        className="appearance-none h-8 pl-3 pr-8 rounded-lg border border-neutral-200/90 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 focus:outline-none focus:border-[#1F66B5] transition-colors cursor-pointer"
                      >
                        <option value="ALL">Semua Status</option>
                        <option value="active">Aktif</option>
                        <option value="hidden">Tersembunyi</option>
                      </select>
                      <ChevronDown
                        size={13}
                        className="absolute right-2.5 text-neutral-400 pointer-events-none"
                      />
                    </div>

                    {/* Toggle Tampilan Grid / Tabel */}
                    <div className="inline-flex items-center rounded-lg border border-neutral-200/90 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setCategoryViewMode('grid')}
                        title="Tampilan Grid"
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                          categoryViewMode === 'grid'
                            ? 'bg-neutral-900 text-white'
                            : 'text-neutral-400 hover:text-neutral-800'
                        }`}
                      >
                        <LayoutGrid size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCategoryViewMode('list')}
                        title="Tampilan Tabel"
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                          categoryViewMode === 'list'
                            ? 'bg-neutral-900 text-white'
                            : 'text-neutral-400 hover:text-neutral-800'
                        }`}
                      >
                        <List size={14} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={openCreateCategory}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
                    >
                      <Plus size={14} />
                      <span>Tambah Kategori</span>
                    </button>
                  </div>
                </div>

                {/* Empty State */}
                {filteredCategories.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/40 py-14 px-6 text-center">
                    <div className="w-10 h-10 rounded-xl bg-white border border-neutral-200/80 text-neutral-400 flex items-center justify-center mx-auto mb-3">
                      <Layers size={18} />
                    </div>
                    <p className="text-xs font-semibold text-neutral-700 mb-1">
                      {categorySearch.trim()
                        ? `Tidak ditemukan kategori untuk "${categorySearch}"`
                        : 'Belum ada kategori di status ini'}
                    </p>
                    <p className="text-[11px] text-neutral-400 mb-4">
                      Tambahkan kategori baru atau ubah kata kunci dan filter status.
                    </p>
                    <button
                      onClick={openCreateCategory}
                      className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Tambah Kategori</span>
                    </button>
                  </div>
                ) : categoryViewMode === 'grid' ? (
                  /* TAMPILAN GRID KATEGORI (THUMBNAIL BERSIH TANPA LABEL OVERLAY) */
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredCategories.map((cat) => {
                      const clickCount = analytics.categoryClicks[cat.id] || 0;
                      return (
                        <div
                          key={cat.id}
                          className={`rounded-2xl border bg-white overflow-hidden transition-all flex flex-col justify-between group ${
                            cat.active
                              ? 'border-neutral-200/80 hover:border-neutral-300'
                              : 'border-neutral-200/60 opacity-75'
                          }`}
                        >
                          <div>
                            <div className="relative h-32 bg-neutral-100 overflow-hidden border-b border-neutral-100">
                              <img
                                src={cat.image}
                                alt={cat.title}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                                onError={(e) => {
                                  e.currentTarget.src = '/images/alquran.webp';
                                }}
                              />
                            </div>
                            <div className="p-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                                {cat.active ? (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span>Aktif</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[10px] font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
                                    <span>Tersembunyi</span>
                                  </span>
                                )}
                                <span className="text-[10px] font-mono text-neutral-400">
                                  #{cat.id}
                                </span>
                              </div>
                              <h3 className="text-xs font-bold text-neutral-900 mb-1">
                                {cat.title}
                              </h3>
                              <p className="text-[11px] text-neutral-500 line-clamp-2 leading-relaxed">
                                {cat.description}
                              </p>
                            </div>
                          </div>

                          <div className="px-3.5 py-2.5 border-t border-neutral-100 bg-neutral-50/40 flex items-center justify-between">
                            <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
                              {clickCount} klik pengunjung
                            </span>

                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleToggleCategoryActive(cat)}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
                                title={cat.active ? 'Sembunyikan di web' : 'Tampilkan di web'}
                              >
                                {cat.active ? <Eye size={13} /> : <EyeOff size={13} />}
                              </button>
                              <button
                                onClick={() => openEditCategory(cat)}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-[#1F66B5] hover:bg-[#EEF6FD] transition-colors cursor-pointer"
                                title="Edit kategori"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                onClick={() => handleDeleteCategory(cat)}
                                className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Hapus kategori"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* TAMPILAN TABEL KATEGORI */
                  <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[720px]">
                        <thead>
                          <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                            <th className="py-3 pl-4 pr-3 w-10 text-center">No</th>
                            <th className="py-3 px-3">Kategori</th>
                            <th className="py-3 px-3">Deskripsi</th>
                            <th className="py-3 px-3 whitespace-nowrap">Status</th>
                            <th className="py-3 px-3 whitespace-nowrap">Interaksi</th>
                            <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 text-xs">
                          {filteredCategories.map((cat, idx) => {
                            const clickCount = analytics.categoryClicks[cat.id] || 0;
                            return (
                              <tr
                                key={cat.id}
                                className="hover:bg-neutral-50/70 transition-colors"
                              >
                                <td className="py-3 pl-4 pr-3 text-center text-[11px] text-neutral-400 tabular-nums font-medium">
                                  {idx + 1}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={cat.image}
                                      alt={cat.title}
                                      loading="lazy"
                                      className="w-10 h-10 rounded-lg object-cover border border-neutral-200/80 shrink-0 bg-neutral-100"
                                      onError={(e) => {
                                        e.currentTarget.src = '/images/alquran.webp';
                                      }}
                                    />
                                    <div className="min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => openEditCategory(cat)}
                                        className="block text-left text-xs font-semibold text-neutral-900 hover:text-[#1F66B5] transition-colors cursor-pointer"
                                      >
                                        {cat.title}
                                      </button>
                                      <p className="text-[11px] text-neutral-400 font-mono mt-0.5">
                                        #{cat.id}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-3 max-w-[300px] xl:max-w-[360px]">
                                  <p
                                    title={cat.description}
                                    className="text-neutral-500 truncate"
                                  >
                                    {cat.description}
                                  </p>
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap">
                                  {cat.active ? (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-medium">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                      <span>Aktif</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200/80 text-[11px] font-medium">
                                      <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
                                      <span>Tersembunyi</span>
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 whitespace-nowrap text-neutral-600 font-medium tabular-nums">
                                  {clickCount} klik
                                </td>
                                <td className="py-3 pl-3 pr-4 whitespace-nowrap text-right">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    <button
                                      onClick={() => handleToggleCategoryActive(cat)}
                                      className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-400 hover:text-neutral-900 hover:bg-neutral-50 transition-colors cursor-pointer"
                                      title={cat.active ? 'Sembunyikan di web' : 'Tampilkan di web'}
                                    >
                                      {cat.active ? <Eye size={13} /> : <EyeOff size={13} />}
                                    </button>
                                    <button
                                      onClick={() => openEditCategory(cat)}
                                      className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-400 hover:text-[#1F66B5] hover:bg-[#EEF6FD] transition-colors cursor-pointer"
                                      title="Edit kategori"
                                    >
                                      <Pencil size={13} />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCategory(cat)}
                                      className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                      title="Hapus kategori"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* ====================================================
                VIEW 3 & 4: NEWS ROOM & ARTIKEL UTAMA (SCALABLE EDITORIAL LAYOUT)
                ==================================================== */}
            {(activeSection === 'articles' || activeSection === 'featured') && (() => {
              const displayedArticles =
                activeSection === 'featured' ? featuredArticles : filteredArticles;
              const isSearching = articleSearch.trim().length > 0;
              const isGridView =
                activeSection === 'featured' || articleViewMode === 'grid';

              const pageSize = isGridView ? 6 : 8;
              const totalPages = Math.max(
                1,
                Math.ceil(displayedArticles.length / pageSize)
              );
              const safePage = Math.min(articlePage, totalPages);
              const startIdx = (safePage - 1) * pageSize;
              const paginatedArticles = displayedArticles.slice(
                startIdx,
                startIdx + pageSize
              );

              return (
                <section className="space-y-5">
                  {/* Header & Controls Bar */}
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-bold text-neutral-900">
                          {activeSection === 'featured'
                            ? 'Artikel Utama'
                            : 'Publikasi News Room'}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[11px] font-semibold tabular-nums">
                          {displayedArticles.length}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        {activeSection === 'featured'
                          ? 'Berita sorotan utama yang tampil besar di halaman Cordova News Room.'
                          : 'Kelola siaran pers dan berita yang tampil realtime di website publik.'}
                      </p>
                    </div>

                    {activeSection === 'articles' && (
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Pencarian Judul Ringkas */}
                        <div className="relative">
                          <Search
                            size={13}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                          />
                          <input
                            type="text"
                            value={articleSearch}
                            onChange={(e) => {
                              setArticleSearch(e.target.value);
                              setArticlePage(1);
                            }}
                            placeholder="Cari judul artikel..."
                            className="h-8 w-44 sm:w-52 pl-8 pr-7 rounded-lg border border-neutral-200/90 bg-white text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5] transition-colors"
                          />
                          {articleSearch && (
                            <button
                              type="button"
                              onClick={() => {
                                setArticleSearch('');
                                setArticlePage(1);
                              }}
                              aria-label="Hapus pencarian"
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>

                        {/* Dropdown Filter Status */}
                        <div className="relative inline-flex items-center">
                          <select
                            aria-label="Filter status publikasi"
                            value={articleStatusFilter}
                            onChange={(e) => {
                              setArticleStatusFilter(
                                e.target.value as 'ALL' | 'published' | 'draft'
                              );
                              setArticlePage(1);
                            }}
                            className="appearance-none h-8 pl-3 pr-8 rounded-lg border border-neutral-200/90 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 focus:outline-none focus:border-[#1F66B5] transition-colors cursor-pointer"
                          >
                            <option value="ALL">Semua Status</option>
                            <option value="published">Terbit</option>
                            <option value="draft">Draft</option>
                          </select>
                          <ChevronDown
                            size={13}
                            className="absolute right-2.5 text-neutral-400 pointer-events-none"
                          />
                        </div>

                        {/* Dropdown Filter Topik */}
                        <div className="relative inline-flex items-center">
                          <select
                            aria-label="Filter topik berita"
                            value={articleFilter}
                            onChange={(e) => {
                              setArticleFilter(e.target.value);
                              setArticlePage(1);
                            }}
                            className="appearance-none h-8 pl-3 pr-8 rounded-lg border border-neutral-200/90 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 focus:outline-none focus:border-[#1F66B5] transition-colors cursor-pointer"
                          >
                            <option value="SEMUA">Semua Topik</option>
                            <option value="PRESS RELEASE">Press Release</option>
                            <option value="INFO PRODUK">Info Produk</option>
                            <option value="EDUKASI">Edukasi</option>
                            <option value="KERJA SAMA">Kerja Sama</option>
                            <option value="PROMO">Promo</option>
                          </select>
                          <ChevronDown
                            size={13}
                            className="absolute right-2.5 text-neutral-400 pointer-events-none"
                          />
                        </div>

                        {/* Toggle Tampilan Grid / Daftar */}
                        <div className="inline-flex items-center rounded-lg border border-neutral-200/90 bg-white p-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setArticleViewMode('grid');
                              setArticlePage(1);
                            }}
                            title="Tampilan Grid"
                            className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                              articleViewMode === 'grid'
                                ? 'bg-neutral-900 text-white'
                                : 'text-neutral-400 hover:text-neutral-800'
                            }`}
                          >
                            <LayoutGrid size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setArticleViewMode('list');
                              setArticlePage(1);
                            }}
                            title="Tampilan Tabel"
                            className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                              articleViewMode === 'list'
                                ? 'bg-neutral-900 text-white'
                                : 'text-neutral-400 hover:text-neutral-800'
                            }`}
                          >
                            <List size={14} />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={openCreateArticle}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
                        >
                          <Plus size={14} />
                          <span>Tulis Artikel</span>
                        </button>
                      </div>
                    )}

                    {activeSection === 'featured' && (
                      <button
                        type="button"
                        onClick={openCreateArticle}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
                      >
                        <Plus size={14} />
                        <span>Tulis Artikel</span>
                      </button>
                    )}
                  </div>

                  {/* Empty State */}
                  {displayedArticles.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/40 py-14 px-6 text-center">
                      <div className="w-10 h-10 rounded-xl bg-white border border-neutral-200/80 text-neutral-400 flex items-center justify-center mx-auto mb-3">
                        <FileText size={18} />
                      </div>
                      <p className="text-xs font-semibold text-neutral-700 mb-1">
                        {activeSection === 'featured'
                          ? 'Belum ada Artikel Utama yang dipilih'
                          : isSearching
                          ? `Tidak ditemukan artikel untuk "${articleSearch}"`
                          : 'Belum ada artikel di topik ini'}
                      </p>
                      <p className="text-[11px] text-neutral-400 mb-4">
                        {activeSection === 'featured'
                          ? 'Tandai salah satu artikel di News Room sebagai utama agar tampil menjadi sorotan.'
                          : 'Tulis artikel baru atau ubah kata kunci dan filter topik.'}
                      </p>
                      {activeSection === 'featured' ? (
                        <button
                          onClick={() => setActiveSection('articles')}
                          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold cursor-pointer"
                        >
                          <span>Buka News Room</span>
                        </button>
                      ) : (
                        <button
                          onClick={openCreateArticle}
                          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus size={14} />
                          <span>Tulis Artikel</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* DAFTAR ARTIKEL (GRID 3 KOLOM SERAGAM ATAU LIST + PAGINATION) */}
                      {isGridView ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {paginatedArticles.map((art) => {
                            const seoScore = analyzeArticleSeo(art).score;
                            return (
                              <article
                                key={art.id}
                                className={`rounded-2xl border bg-white overflow-hidden flex flex-col justify-between group transition-all ${
                                  art.featured && art.status === 'published'
                                    ? 'border-[#1F66B5]/40 hover:border-[#1F66B5]/60'
                                    : 'border-neutral-200/80 hover:border-neutral-300'
                                }`}
                              >
                                <div>
                                  <div className="relative h-36 bg-neutral-100 overflow-hidden border-b border-neutral-100">
                                    <img
                                      src={art.image}
                                      alt={art.title}
                                      loading="lazy"
                                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                                      onError={(e) => {
                                        e.currentTarget.src = '/images/bg-outlet.webp';
                                      }}
                                    />
                                  </div>

                                  <div className="p-3.5">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 text-[10px] font-bold uppercase tracking-wider">
                                          {art.category}
                                        </span>
                                        {art.featured && art.status === 'published' && (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EEF6FD] text-[#14355A] text-[10px] font-semibold">
                                            <Star size={9} className="fill-current" />
                                            <span>Utama</span>
                                          </span>
                                        )}
                                        {art.status === 'draft' && (
                                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-semibold">
                                            Draft
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[10px] font-semibold text-neutral-400 tabular-nums">
                                        SEO {seoScore}%
                                      </span>
                                    </div>

                                    <h4 className="text-xs font-bold text-neutral-900 leading-snug line-clamp-2 mb-2">
                                      {art.title}
                                    </h4>
                                    <div className="flex items-center justify-between text-[11px] text-neutral-400 gap-2">
                                      <span className="truncate">{art.author}</span>
                                      <span className="shrink-0">{art.date}</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="px-3.5 py-2.5 border-t border-neutral-100 bg-neutral-50/40 flex items-center justify-between gap-2">
                                  {art.status === 'draft' ? (
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-400">
                                      <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
                                      <span>Draft tersimpan</span>
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() => handleToggleFeatured(art.id)}
                                      className={`inline-flex items-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                                        art.featured
                                          ? 'text-[#14355A] font-semibold'
                                          : 'text-neutral-500 hover:text-[#1F66B5]'
                                      }`}
                                      title={
                                        art.featured
                                          ? 'Lepas status artikel utama'
                                          : 'Jadikan artikel utama'
                                      }
                                    >
                                      <Star
                                        size={13}
                                        className={art.featured ? 'fill-current' : ''}
                                      />
                                      <span>
                                        {art.featured ? 'Lepas Utama' : 'Jadikan Utama'}
                                      </span>
                                    </button>
                                  )}

                                  <div className="flex items-center gap-1">
                                    {onPreviewArticle && (
                                      <button
                                        onClick={() => onPreviewArticle(art.slug)}
                                        className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
                                        title="Buka halaman detail artikel"
                                      >
                                        <Eye size={13} />
                                      </button>
                                    )}
                                    <button
                                      onClick={() => openEditArticle(art)}
                                      className="p-1.5 rounded-lg text-neutral-400 hover:text-[#1F66B5] hover:bg-[#EEF6FD] transition-colors cursor-pointer"
                                      title="Edit artikel"
                                    >
                                      <Pencil size={13} />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteArticle(art)}
                                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                      title="Hapus artikel"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                          ) : (
                            /* TAMPILAN TABEL ARTIKEL */
                            <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse min-w-[780px]">
                                  <thead>
                                    <tr className="border-b border-neutral-200/80 bg-neutral-50/80 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                                      <th className="py-3 pl-4 pr-3 w-10 text-center">No</th>
                                      <th className="py-3 px-3">Artikel</th>
                                      <th className="py-3 px-3 whitespace-nowrap">Topik</th>
                                      <th className="py-3 px-3 whitespace-nowrap">Status</th>
                                      <th className="py-3 px-3 whitespace-nowrap">Penulis</th>
                                      <th className="py-3 px-3 whitespace-nowrap">Tanggal</th>
                                      <th className="py-3 px-3 whitespace-nowrap">SEO</th>
                                      <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Aksi</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-neutral-100 text-xs">
                                    {paginatedArticles.map((art, idx) => {
                                      const seo = analyzeArticleSeo(art);
                                      const rowNumber = startIdx + idx + 1;
                                      return (
                                        <tr
                                          key={art.id}
                                          className="hover:bg-neutral-50/70 transition-colors"
                                        >
                                          <td className="py-3 pl-4 pr-3 text-center text-[11px] text-neutral-400 tabular-nums font-medium">
                                            {rowNumber}
                                          </td>

                                          <td className="py-3 px-3 max-w-[320px] xl:max-w-[380px]">
                                            <div className="flex items-center gap-3 min-w-0">
                                              <img
                                                src={art.image}
                                                alt={art.title}
                                                loading="lazy"
                                                className="w-10 h-10 rounded-lg object-cover border border-neutral-200/80 shrink-0 bg-neutral-100"
                                                onError={(e) => {
                                                  e.currentTarget.src = '/images/bg-outlet.webp';
                                                }}
                                              />
                                              <div className="min-w-0">
                                                <button
                                                  type="button"
                                                  onClick={() => openEditArticle(art)}
                                                  title={art.title}
                                                  className="block max-w-full text-left text-xs font-semibold text-neutral-900 hover:text-[#1F66B5] truncate transition-colors cursor-pointer"
                                                >
                                                  {art.title}
                                                </button>
                                                <p className="text-[11px] text-neutral-400 truncate mt-0.5 font-mono">
                                                  /berita/{art.slug}
                                                </p>
                                              </div>
                                            </div>
                                          </td>

                                          <td className="py-3 px-3 whitespace-nowrap">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 text-[10px] font-bold uppercase tracking-wider">
                                              {art.category}
                                            </span>
                                          </td>

                                          <td className="py-3 px-3 whitespace-nowrap">
                                            {art.status === 'draft' ? (
                                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200/80 text-[11px] font-medium">
                                                <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
                                                <span>Draft</span>
                                              </span>
                                            ) : (
                                              <div className="inline-flex items-center gap-1.5">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-medium">
                                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                  <span>Terbit</span>
                                                </span>
                                                {art.featured && (
                                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EEF6FD] text-[#14355A] border border-[#D8E7F8] text-[10px] font-semibold">
                                                    <Star size={9} className="fill-current" />
                                                    <span>Utama</span>
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                          </td>

                                          <td className="py-3 px-3 whitespace-nowrap text-neutral-600 font-medium">
                                            {art.author}
                                          </td>

                                          <td className="py-3 px-3 whitespace-nowrap text-neutral-500 tabular-nums">
                                            {art.date}
                                          </td>

                                          <td className="py-3 px-3 whitespace-nowrap">
                                            <span
                                              title={`Status SEO: ${seo.grade}`}
                                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                                                seo.score >= 80
                                                  ? 'bg-[#EEF6FD] text-[#14355A]'
                                                  : seo.score >= 55
                                                  ? 'bg-amber-50 text-amber-700'
                                                  : 'bg-neutral-100 text-neutral-600'
                                              }`}
                                            >
                                              {seo.score}%
                                            </span>
                                          </td>

                                          <td className="py-3 pl-3 pr-4 whitespace-nowrap text-right">
                                            <div className="inline-flex items-center justify-end gap-1">
                                              {onPreviewArticle && (
                                                <button
                                                  onClick={() => onPreviewArticle(art.slug)}
                                                  className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-400 hover:text-neutral-900 hover:bg-neutral-50 transition-colors cursor-pointer"
                                                  title="Buka halaman detail artikel"
                                                >
                                                  <Eye size={13} />
                                                </button>
                                              )}
                                              {art.status === 'published' && (
                                                <button
                                                  onClick={() => handleToggleFeatured(art.id)}
                                                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                                    art.featured
                                                      ? 'bg-[#EEF6FD] text-[#14355A] border-[#D8E7F8]'
                                                      : 'bg-white text-neutral-400 border-neutral-200 hover:text-[#1F66B5]'
                                                  }`}
                                                  title={
                                                    art.featured
                                                      ? 'Lepas artikel utama'
                                                      : 'Jadikan artikel utama'
                                                  }
                                                >
                                                  <Star
                                                    size={13}
                                                    className={art.featured ? 'fill-current' : ''}
                                                  />
                                                </button>
                                              )}
                                              <button
                                                onClick={() => openEditArticle(art)}
                                                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-400 hover:text-[#1F66B5] hover:bg-[#EEF6FD] transition-colors cursor-pointer"
                                                title="Edit artikel"
                                              >
                                                <Pencil size={13} />
                                              </button>
                                              <button
                                                onClick={() => handleDeleteArticle(art)}
                                                className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                                title="Hapus artikel"
                                              >
                                                <Trash2 size={13} />
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}

                          {/* PAGINATION BAR (MUNCUL OTOMATIS SAAT > 1 HALAMAN) */}
                          {totalPages > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                              <span className="text-[11px] text-neutral-400 tabular-nums">
                                Menampilkan {startIdx + 1}–
                                {Math.min(startIdx + pageSize, displayedArticles.length)} dari{' '}
                                {displayedArticles.length} artikel
                              </span>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={safePage <= 1}
                                  onClick={() => setArticlePage((p) => Math.max(1, p - 1))}
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-neutral-200/90 bg-white text-xs font-medium text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                                >
                                  <ChevronLeft size={13} />
                                  <span className="hidden sm:inline">Sebelumnya</span>
                                </button>

                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                                  (pageNum) => (
                                    <button
                                      key={pageNum}
                                      type="button"
                                      onClick={() => setArticlePage(pageNum)}
                                      className={`w-8 h-8 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                        pageNum === safePage
                                          ? 'bg-[#14355A] text-white'
                                          : 'border border-neutral-200/90 bg-white text-neutral-600 hover:bg-neutral-50'
                                      }`}
                                    >
                                      {pageNum}
                                    </button>
                                  )
                                )}

                                <button
                                  type="button"
                                  disabled={safePage >= totalPages}
                                  onClick={() =>
                                    setArticlePage((p) => Math.min(totalPages, p + 1))
                                  }
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-neutral-200/90 bg-white text-xs font-medium text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                                >
                                  <span className="hidden sm:inline">Berikutnya</span>
                                  <ChevronRight size={13} />
                                </button>
                              </div>
                            </div>
                          )}
                    </div>
                  )}
                </section>
              );
            })()}

            {/* ====================================================
                VIEW 4B: FULL-PAGE ARTICLE EDITOR & SEO STUDIO TAB
                ==================================================== */}
            {activeSection === 'article-editor' && (
              <section className="space-y-5">
                {/* Editor Top Heading Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={closeArticleEditor}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 mb-1.5 transition-colors cursor-pointer"
                    >
                      <ArrowLeft size={13} />
                      <span>Kembali ke News Room</span>
                    </button>
                    <h2 className="text-base sm:text-lg font-bold text-neutral-900 tracking-tight">
                      {editingArticleId !== null
                        ? 'Edit Artikel News Room'
                        : 'Tulis Artikel & Publikasi Baru'}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Switcher Mode Tulis / Pratinjau Langsung */}
                    <div className="inline-flex items-center rounded-lg border border-neutral-200/90 bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setEditorTab('write')}
                        className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          editorTab === 'write'
                            ? 'bg-neutral-900 text-white'
                            : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                      >
                        <Pencil size={12} />
                        <span>Tulis</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorTab('preview')}
                        className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                          editorTab === 'preview'
                            ? 'bg-neutral-900 text-white'
                            : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                      >
                        <Eye size={12} />
                        <span>Pratinjau</span>
                      </button>
                    </div>

                    {editingArticleId !== null && onPreviewArticle && articleForm.slug && (
                      <button
                        type="button"
                        onClick={() => {
                          if (isArticleDirty) {
                            setConfirmModal({
                              title: 'Buka Halaman Publik Tanpa Menyimpan?',
                              description:
                                'Halaman publik hanya menampilkan versi yang terakhir disimpan. Gunakan tab "Pratinjau" di editor untuk melihat ketikan terbaru Anda, atau lanjutkan keluar sekarang.',
                              confirmLabel: 'Tetap Buka Publik',
                              tone: 'warning',
                              onConfirm: () => {
                                setInitialArticleSnapshot('');
                                onPreviewArticle(articleForm.slug);
                              },
                            });
                          } else {
                            onPreviewArticle(articleForm.slug);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-neutral-200/90 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Globe size={13} />
                        <span>Halaman Publik</span>
                      </button>
                    )}

                    {articleForm.status === 'draft' ? (
                      <>
                        <button
                          type="submit"
                          form="article-editor-form"
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-neutral-200/90 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Save size={13} />
                          <span>Simpan Draft</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => saveArticleWithStatus('published')}
                          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
                        >
                          <span>Publikasikan</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => saveArticleWithStatus('draft')}
                          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-neutral-200/90 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <span>Simpan Draft</span>
                        </button>
                        <button
                          type="submit"
                          form="article-editor-form"
                          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
                        >
                          <Save size={13} />
                          <span>
                            {editingArticleId !== null ? 'Simpan Perubahan' : 'Publikasikan'}
                          </span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* 2-Column Spacious Editorial Form */}
                <form
                  id="article-editor-form"
                  onSubmit={handleSaveArticle}
                  className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start"
                >
                  {/* LEFT COLUMN: WRITING CANVAS OR LIVE PREVIEW (8 COLS) */}
                  <div className="xl:col-span-8 space-y-5">
                    {editorTab === 'preview' ? (() => {
                      const previewBlocks = articleForm.content
                        .split(/\n\s*\n/)
                        .map((b) => b.trim())
                        .filter(Boolean);
                      const previewKeywords = Array.from(
                        new Set([
                          ...(articleForm.focusKeyword.trim()
                            ? [articleForm.focusKeyword.trim()]
                            : []),
                          ...articleForm.keywordsText
                            .split(',')
                            .map((k) => k.trim())
                            .filter(Boolean),
                        ])
                      );
                      const existingArticle =
                        editingArticleId !== null
                          ? articles.find((a) => a.id === editingArticleId)
                          : null;
                      const previewDate =
                        existingArticle?.date ||
                        new Intl.DateTimeFormat('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        }).format(new Date());
                      const previewReadMinutes = Math.max(
                        1,
                        Math.ceil(liveSeoAnalysis.wordCount / 180)
                      );

                      return (
                        <div className="rounded-2xl border border-neutral-200/80 bg-white overflow-hidden">
                          {/* Preview Top Banner */}
                          <div className="px-5 py-3 bg-[#F8FAFC] border-b border-neutral-200/80 flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 text-[11px] font-medium text-[#14355A]">
                              <Eye size={13} className="text-[#1F66B5]" />
                              <span>Pratinjau Langsung Artikel (Live Preview)</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditorTab('write')}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1F66B5] hover:underline cursor-pointer"
                            >
                              <Pencil size={11} />
                              <span>Kembali Menulis</span>
                            </button>
                          </div>

                          <div className="p-6 sm:p-8 font-['Poppins']">
                            {/* Category & Status Pills */}
                            <div className="flex flex-wrap items-center gap-2 mb-4">
                              <span className="px-3 py-1 rounded-full bg-[#EEF6FD] text-[#14355A] text-[11px] font-semibold uppercase tracking-wider">
                                {articleForm.category}
                              </span>
                              {articleForm.featured && articleForm.status === 'published' && (
                                <span className="px-3 py-1 rounded-full bg-[#14355A] text-white text-[11px] font-medium">
                                  Berita Utama
                                </span>
                              )}
                              {articleForm.status === 'draft' && (
                                <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 text-[11px] font-medium">
                                  Draft
                                </span>
                              )}
                            </div>

                            {/* Live H1 Headline */}
                            <h1 className="text-2xl sm:text-3xl font-semibold text-[#14355A] leading-snug tracking-tight mb-3.5">
                              {articleForm.title.trim() || (
                                <span className="text-neutral-300">
                                  Judul artikel belum diisi...
                                </span>
                              )}
                            </h1>

                            {/* Live Excerpt */}
                            {articleForm.excerpt.trim() && (
                              <p className="text-sm sm:text-base text-neutral-500 leading-relaxed mb-5">
                                {articleForm.excerpt}
                              </p>
                            )}

                            {/* Metadata Bar */}
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3.5 border-y border-neutral-200/80 mb-7 text-xs text-neutral-500">
                              <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
                                <User size={14} className="text-[#1F66B5]" />
                                <span>{articleForm.author.trim() || 'Admin Cordova'}</span>
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar size={14} className="text-neutral-400" />
                                <span>{previewDate}</span>
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <Clock size={14} className="text-neutral-400" />
                                <span>{previewReadMinutes} menit baca</span>
                              </span>
                            </div>

                            {/* Cover Image Figure */}
                            {articleForm.image.trim() && !articleImgError && (
                              <figure className="mb-8">
                                <div className="w-full aspect-[16/9] rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200/70">
                                  <img
                                    src={articleForm.image}
                                    alt={articleForm.imageAlt || articleForm.title}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                {articleForm.imageAlt.trim() && (
                                  <figcaption className="mt-2 text-xs text-neutral-400">
                                    {articleForm.imageAlt}
                                  </figcaption>
                                )}
                              </figure>
                            )}

                            {/* Parsed Body Blocks */}
                            {previewBlocks.length === 0 ? (
                              <div className="py-10 text-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50/50 text-xs text-neutral-400">
                                Belum ada isi naskah artikel. Klik{' '}
                                <button
                                  type="button"
                                  onClick={() => setEditorTab('write')}
                                  className="text-[#1F66B5] font-semibold hover:underline cursor-pointer"
                                >
                                  Mode Tulis
                                </button>{' '}
                                untuk mulai menulis.
                              </div>
                            ) : (
                              <div className="space-y-4 text-[15px] text-neutral-700 leading-[1.85]">
                                {previewBlocks.map((block, index) => {
                                  if (block.startsWith('## ')) {
                                    return (
                                      <h2
                                        key={index}
                                        className="text-lg sm:text-xl font-semibold text-[#14355A] pt-3 tracking-tight"
                                      >
                                        {block.replace(/^##\s+/, '')}
                                      </h2>
                                    );
                                  }

                                  if (block.startsWith('> ')) {
                                    return (
                                      <blockquote
                                        key={index}
                                        className="my-5 pl-5 py-3 border-l-[3px] border-[#1F66B5] bg-[#F8FAFC] rounded-r-xl text-[#14355A] text-sm sm:text-base italic leading-relaxed"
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
                            )}

                            {/* Topical SEO Keywords */}
                            {previewKeywords.length > 0 && (
                              <div className="mt-8 pt-5 border-t border-neutral-200/80 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 mr-1">
                                  <Tag size={13} />
                                  <span>Topik:</span>
                                </span>
                                {previewKeywords.map((kw) => (
                                  <span
                                    key={kw}
                                    className="px-3 py-1 rounded-full bg-neutral-100 text-neutral-600 text-xs font-medium"
                                  >
                                    #{kw}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })() : (
                      <>
                    {/* Judul & Lead */}
                    <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 space-y-4">
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">
                          Judul Artikel (H1) *
                        </label>
                        <input
                          type="text"
                          required
                          value={articleForm.title}
                          onChange={(e) => {
                            const nextTitle = e.target.value;
                            setArticleForm((prev) => ({
                              ...prev,
                              title: nextTitle,
                              slug: slugTouched ? prev.slug : slugifyTitle(nextTitle),
                            }));
                          }}
                          placeholder="Tulis judul berita atau artikel yang menarik dan jelas..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-base sm:text-lg font-bold text-neutral-900 placeholder:text-neutral-300 placeholder:font-normal focus:outline-none focus:border-[#1F66B5] transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">
                          Ringkasan Singkat (Lead)
                        </label>
                        <textarea
                          rows={2}
                          value={articleForm.excerpt}
                          onChange={(e) =>
                            setArticleForm({ ...articleForm, excerpt: e.target.value })
                          }
                          placeholder="Ringkasan 1–2 kalimat yang tampil tepat di bawah judul artikel..."
                          className="w-full p-3.5 rounded-xl border border-neutral-200 text-xs sm:text-sm text-neutral-700 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5] resize-none leading-relaxed transition-colors"
                        />
                      </div>
                    </div>

                    {/* Sampul Gambar + Upload Drag & Drop + Live Preview */}
                    <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                          Gambar Sampul &amp; Alt Text
                        </span>
                        <label className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-semibold text-neutral-700 cursor-pointer transition-colors">
                          <Upload size={12} className="text-[#1F66B5]" />
                          <span>
                            {uploadingTarget === 'article' ? 'Memproses...' : 'Unggah Foto'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              void handleImageFileUpload('article', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragTarget('article');
                          }}
                          onDragLeave={() => setDragTarget(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            void handleImageFileUpload('article', e.dataTransfer.files?.[0]);
                          }}
                          className={`md:col-span-5 relative aspect-[16/9] rounded-xl border-2 border-dashed overflow-hidden transition-colors ${
                            dragTarget === 'article'
                              ? 'border-[#1F66B5] bg-[#EEF6FD]'
                              : articleForm.image.trim() && !articleImgError
                              ? 'border-neutral-200/80 bg-neutral-100'
                              : 'border-neutral-200/90 bg-neutral-50/80 hover:bg-[#EEF6FD]/40 hover:border-[#1F66B5]/60'
                          }`}
                        >
                          {articleForm.image.trim() && !articleImgError ? (
                            <>
                              <img
                                src={articleForm.image}
                                alt={articleForm.imageAlt || articleForm.title || 'Pratinjau sampul'}
                                className="w-full h-full object-cover"
                                onError={() => setArticleImgError(true)}
                              />
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent px-3 py-2 flex items-center justify-between text-[10px] text-white/95">
                                <span>Tarik foto baru untuk mengganti</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setArticleForm((prev) => ({ ...prev, image: '' }))
                                  }
                                  className="underline hover:text-white cursor-pointer font-medium"
                                >
                                  Hapus
                                </button>
                              </div>
                            </>
                          ) : (
                            <label className="w-full h-full flex flex-col items-center justify-center text-center p-4 cursor-pointer">
                              <div className="w-10 h-10 rounded-xl bg-white border border-neutral-200/80 text-[#1F66B5] shadow-2xs flex items-center justify-center mb-2">
                                <ImagePlus size={18} />
                              </div>
                              <span className="text-[11px] font-semibold text-neutral-700 leading-snug">
                                {uploadingTarget === 'article'
                                  ? 'Memproses gambar...'
                                  : 'Klik atau tarik file gambar ke sini'}
                              </span>
                              <span className="text-[10px] text-neutral-400 mt-0.5">
                                {articleForm.image.trim() && articleImgError
                                  ? 'Gambar dari URL belum dapat dimuat'
                                  : 'JPG, PNG, atau WebP (maks. 10 MB)'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  void handleImageFileUpload('article', e.target.files?.[0]);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                        </div>

                        <div className="md:col-span-7 space-y-3">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-xs font-semibold text-neutral-700">
                                URL / Path Gambar Cover
                              </label>
                              {articleForm.image.startsWith('data:image/') && (
                                <span className="text-[10px] font-semibold text-[#1F66B5]">
                                  Foto lokal terkompresi
                                </span>
                              )}
                            </div>
                            <input
                              type="text"
                              value={
                                articleForm.image.startsWith('data:image/')
                                  ? ''
                                  : articleForm.image
                              }
                              onChange={(e) =>
                                setArticleForm({ ...articleForm, image: e.target.value })
                              }
                              placeholder={
                                articleForm.image.startsWith('data:image/')
                                  ? 'Foto lokal aktif — tempel URL di sini untuk mengganti'
                                  : 'Tempel URL gambar (opsional) atau unggah file...'
                              }
                              className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-neutral-700 mb-1">
                              Alt Text Gambar (SEO Images)
                            </label>
                            <input
                              type="text"
                              value={articleForm.imageAlt}
                              onChange={(e) =>
                                setArticleForm({
                                  ...articleForm,
                                  imageAlt: e.target.value,
                                })
                              }
                              placeholder="Jelaskan isi foto secara singkat & deskriptif..."
                              className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Isi Artikel Lengkap */}
                    <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 sm:p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                          Isi Lengkap Artikel
                        </label>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => insertContentBlock('subheading')}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-medium text-neutral-600 cursor-pointer"
                            title="Sisipkan atau ubah teks terpilih menjadi subjudul H2 di posisi kursor"
                          >
                            <Heading2 size={12} />
                            <span>Subjudul</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => insertContentBlock('quote')}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-medium text-neutral-600 cursor-pointer"
                            title="Sisipkan atau ubah teks terpilih menjadi blok kutipan di posisi kursor"
                          >
                            <Quote size={11} />
                            <span>Kutipan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditorTab('preview')}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-medium text-neutral-600 cursor-pointer"
                            title="Lihat pratinjau langsung hasil format artikel"
                          >
                            <Eye size={11} />
                            <span>Pratinjau</span>
                          </button>
                          <span className="text-[11px] text-neutral-400 pl-1.5 tabular-nums">
                            {liveSeoAnalysis.wordCount} kata · ~
                            {Math.max(1, Math.ceil(liveSeoAnalysis.wordCount / 180))} mnt
                          </span>
                        </div>
                      </div>

                      <textarea
                        ref={contentTextareaRef}
                        rows={14}
                        value={articleForm.content}
                        onChange={(e) =>
                          setArticleForm({ ...articleForm, content: e.target.value })
                        }
                        placeholder="Tulis naskah lengkap artikel di sini. Pisahkan paragraf dengan satu baris kosong. Gunakan '## ' di awal baris untuk subjudul H2 dan '> ' untuk kutipan."
                        className="w-full p-4 rounded-xl border border-neutral-200 text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5] resize-y leading-[1.8] min-h-[320px] transition-colors"
                      />
                    </div>
                      </>
                    )}
                  </div>

                  {/* RIGHT COLUMN: PUBLISHING & LIVE SEO SIDEBAR (4 COLS) */}
                  <div className="xl:col-span-4 space-y-5 xl:sticky xl:top-6">
                    {/* Card 1: Pengaturan Publikasi */}
                    <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-4">
                      <h3 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                        Pengaturan Publikasi
                      </h3>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Status Publikasi
                        </label>
                        <select
                          value={articleForm.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as 'published' | 'draft';
                            setArticleForm((prev) => ({
                              ...prev,
                              status: nextStatus,
                              featured: nextStatus === 'draft' ? false : prev.featured,
                            }));
                          }}
                          className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 focus:outline-none focus:border-[#1F66B5] bg-white"
                        >
                          <option value="published">Terbit (Tampil di Website)</option>
                          <option value="draft">Draft (Disimpan Sementara)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Kategori Berita
                        </label>
                        <select
                          value={articleForm.category}
                          onChange={(e) =>
                            setArticleForm({ ...articleForm, category: e.target.value })
                          }
                          className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 focus:outline-none focus:border-[#1F66B5] bg-white"
                        >
                          <option value="PRESS RELEASE">PRESS RELEASE</option>
                          <option value="INFO PRODUK">INFO PRODUK</option>
                          <option value="EDUKASI">EDUKASI</option>
                          <option value="KERJA SAMA">KERJA SAMA</option>
                          <option value="PROMO">PROMO</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1">
                          Penulis / Tim
                        </label>
                        <input
                          type="text"
                          value={articleForm.author}
                          onChange={(e) =>
                            setArticleForm({ ...articleForm, author: e.target.value })
                          }
                          placeholder="Tim Media Cordova"
                          className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                        />
                      </div>

                      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-neutral-50 border border-neutral-200/70 text-xs text-neutral-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={articleForm.featured}
                          onChange={(e) =>
                            setArticleForm((prev) => ({
                              ...prev,
                              featured: e.target.checked,
                              status: e.target.checked ? 'published' : prev.status,
                            }))
                          }
                          className="w-4 h-4 rounded accent-[#14355A]"
                        />
                        <span className="font-medium">
                          Jadikan Artikel Utama (Sorotan)
                        </span>
                      </label>
                    </div>

                    {/* Card 2: SEO & Google SERP Studio */}
                    <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-900 uppercase tracking-wider">
                          <Globe size={13} className="text-[#1F66B5]" />
                          <span>Optimasi SEO</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#EEF6FD] text-[#14355A] text-[11px] font-bold tabular-nums">
                          {liveSeoAnalysis.score}% · {liveSeoAnalysis.grade}
                        </span>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1F66B5] transition-all duration-300"
                          style={{ width: `${liveSeoAnalysis.score}%` }}
                        />
                      </div>

                      {/* Pratinjau Google SERP */}
                      <div className="rounded-xl border border-neutral-200/80 bg-[#FAFAFB] p-3.5">
                        <div className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                          Pratinjau Google Search
                        </div>
                        <div className="text-[11px] text-neutral-500 truncate mb-0.5">
                          cordovacomp.vercel.app › berita ›{' '}
                          <span className="text-neutral-700 font-medium">
                            {liveSeoAnalysis.effectiveSlug || 'slug-artikel'}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#1a0dab] leading-snug line-clamp-1 mb-1">
                          {liveSeoAnalysis.effectiveTitle || 'Judul SEO Artikel Anda'}
                        </div>
                        <p className="text-[11px] text-neutral-600 leading-relaxed line-clamp-2">
                          {liveSeoAnalysis.effectiveDescription ||
                            'Tulis meta description 110–160 karakter agar tampil menarik di hasil pencarian Google.'}
                        </p>
                      </div>

                      {/* Input SEO */}
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Focus Keyword Utama
                          </label>
                          <input
                            type="text"
                            value={articleForm.focusKeyword}
                            onChange={(e) =>
                              setArticleForm({
                                ...articleForm,
                                focusKeyword: e.target.value,
                              })
                            }
                            placeholder="Contoh: toko islami makassar"
                            className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            URL Slug (/berita/...)
                          </label>
                          <input
                            type="text"
                            value={articleForm.slug}
                            onChange={(e) => {
                              setSlugTouched(true);
                              setArticleForm({
                                ...articleForm,
                                slug: slugifyTitle(e.target.value),
                              });
                            }}
                            placeholder="slug-artikel-seo"
                            className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs font-mono text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold text-neutral-700">
                              SEO Title
                            </label>
                            <span className="text-[10px] text-neutral-400 tabular-nums">
                              {liveSeoAnalysis.effectiveTitle.length}/60
                            </span>
                          </div>
                          <input
                            type="text"
                            value={articleForm.seoTitle}
                            onChange={(e) =>
                              setArticleForm({
                                ...articleForm,
                                seoTitle: e.target.value,
                              })
                            }
                            placeholder="Otomatis dari judul jika kosong"
                            className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-semibold text-neutral-700">
                              Meta Description
                            </label>
                            <span className="text-[10px] text-neutral-400 tabular-nums">
                              {liveSeoAnalysis.effectiveDescription.length}/160
                            </span>
                          </div>
                          <textarea
                            rows={3}
                            value={articleForm.metaDescription}
                            onChange={(e) =>
                              setArticleForm({
                                ...articleForm,
                                metaDescription: e.target.value,
                              })
                            }
                            placeholder="Ringkasan 110–160 karakter memuat Focus Keyword..."
                            className="w-full p-2.5 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5] resize-none leading-relaxed"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 mb-1">
                            Kata Kunci Tambahan
                          </label>
                          <input
                            type="text"
                            value={articleForm.keywordsText}
                            onChange={(e) =>
                              setArticleForm({
                                ...articleForm,
                                keywordsText: e.target.value,
                              })
                            }
                            placeholder="Pisahkan dengan koma"
                            className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                          />
                        </div>
                      </div>

                      {/* Checklist SEO 7 Poin */}
                      <div className="pt-3 border-t border-neutral-100 space-y-2">
                        <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider block">
                          Checklist SEO
                        </span>
                        {liveSeoAnalysis.checks.map((check) => (
                          <div
                            key={check.id}
                            className="flex items-start gap-2 text-[11px] leading-snug"
                          >
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                check.passed
                                  ? 'bg-[#EEF6FD] text-[#1F66B5]'
                                  : 'bg-neutral-100 text-neutral-400'
                              }`}
                            >
                              <Check size={10} />
                            </span>
                            <div className="min-w-0">
                              <div
                                className={
                                  check.passed
                                    ? 'text-neutral-800 font-medium'
                                    : 'text-neutral-500'
                                }
                              >
                                {check.label}
                              </div>
                              <div className="text-[10px] text-neutral-400">
                                {check.hint}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </form>
              </section>
            )}

            {/* ====================================================
                VIEW 5: SEMUA AKTIVITAS
                ==================================================== */}
            {activeSection === 'activity' && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-neutral-900">
                      Aktivitas Admin ({filteredActivities.length})
                    </h2>
                    <p className="text-xs text-neutral-400">
                      Riwayat perubahan kategori dan artikel yang dilakukan admin.
                    </p>
                  </div>

                  <div className="inline-flex items-center bg-[#F4F5F7] p-0.5 rounded-lg text-[11px] overflow-x-auto">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'category', label: 'Kategori' },
                        { id: 'article', label: 'Artikel' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setActivityFilter(f.id)}
                        className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap transition-all cursor-pointer ${
                          activityFilter === f.id
                            ? 'bg-white text-neutral-900 shadow-2xs'
                            : 'text-neutral-500 hover:text-neutral-800'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-neutral-200/80 bg-white divide-y divide-neutral-100 overflow-hidden">
                  {filteredActivities.length === 0 ? (
                    <div className="p-10 text-center text-xs text-neutral-400">
                      Belum ada aktivitas untuk filter ini.
                    </div>
                  ) : (
                    filteredActivities.map((act) => (
                      <div
                        key={act.id}
                        className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-neutral-50/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 bg-neutral-100 text-neutral-700">
                            {act.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs text-neutral-800">
                              <span className="font-semibold text-neutral-900">
                                {act.actor}
                              </span>{' '}
                              <span className="text-neutral-500">{act.action}</span>{' '}
                              <span className="font-semibold text-neutral-900">
                                {act.target}
                              </span>
                            </p>
                            <p className="text-[11px] text-neutral-400 mt-0.5">
                              {formatRelativeTime(act.createdAt, nowMs)} · {act.source}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${badgeToneClasses[act.badgeTone]}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${badgeDotClasses[act.badgeTone]}`}
                          />
                          <span>{act.badgeLabel}</span>
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}
          </div>
        </main>
      </div>

      {/* ========================================================
          MODAL 1: TAMBAH / EDIT KATEGORI PRODUK
          ======================================================== */}
      {isCategoryModalOpen && (
        <div
          onClick={() => setIsCategoryModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-neutral-200"
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center">
                  <Layers size={15} />
                </div>
                <h3 className="text-sm font-bold text-neutral-900">
                  {editingCategoryId ? 'Edit Kategori Produk' : 'Tambah Kategori Produk'}
                </h3>
              </div>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Nama Kategori *
                </label>
                <input
                  type="text"
                  required
                  value={categoryForm.title}
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, title: e.target.value })
                  }
                  placeholder="Contoh: Songkok & Peci Eksklusif"
                  className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={3}
                  value={categoryForm.description}
                  onChange={(e) =>
                    setCategoryForm({
                      ...categoryForm,
                      description: e.target.value,
                    })
                  }
                  placeholder="Jelaskan jenis produk dalam kategori ini..."
                  className="w-full p-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-neutral-700">
                    Gambar Cover Kategori
                  </label>
                  <label className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-[11px] font-semibold text-neutral-700 cursor-pointer transition-colors">
                    <Upload size={12} className="text-[#1F66B5]" />
                    <span>
                      {uploadingTarget === 'category' ? 'Memproses...' : 'Unggah Foto'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleImageFileUpload('category', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTarget('category');
                  }}
                  onDragLeave={() => setDragTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleImageFileUpload('category', e.dataTransfer.files?.[0]);
                  }}
                  className={`relative h-32 rounded-xl border-2 border-dashed overflow-hidden transition-colors ${
                    dragTarget === 'category'
                      ? 'border-[#1F66B5] bg-[#EEF6FD]'
                      : categoryForm.image.trim() && !categoryImgError
                      ? 'border-neutral-200/80 bg-neutral-100'
                      : 'border-neutral-200/90 bg-neutral-50/80 hover:bg-[#EEF6FD]/40 hover:border-[#1F66B5]/60'
                  }`}
                >
                  {categoryForm.image.trim() && !categoryImgError ? (
                    <>
                      <img
                        src={categoryForm.image}
                        alt={categoryForm.title || 'Pratinjau kategori'}
                        className="w-full h-full object-cover"
                        onError={() => setCategoryImgError(true)}
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent px-3 py-1.5 flex items-center justify-between text-[10px] text-white/95">
                        <span>Tarik foto baru untuk mengganti</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryForm((prev) => ({ ...prev, image: '' }))
                          }
                          className="underline hover:text-white cursor-pointer font-medium"
                        >
                          Hapus
                        </button>
                      </div>
                    </>
                  ) : (
                    <label className="w-full h-full flex flex-col items-center justify-center text-center p-3 cursor-pointer">
                      <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200/80 text-[#1F66B5] shadow-2xs flex items-center justify-center mb-1.5">
                        <ImagePlus size={16} />
                      </div>
                      <span className="text-[11px] font-semibold text-neutral-700 leading-snug">
                        {uploadingTarget === 'category'
                          ? 'Memproses gambar...'
                          : 'Klik atau tarik file gambar ke sini'}
                      </span>
                      <span className="text-[10px] text-neutral-400 mt-0.5">
                        {categoryForm.image.trim() && categoryImgError
                          ? 'Gambar dari URL belum dapat dimuat'
                          : 'JPG, PNG, atau WebP (maks. 10 MB)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleImageFileUpload('category', e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>

                <input
                  type="text"
                  value={
                    categoryForm.image.startsWith('data:image/')
                      ? ''
                      : categoryForm.image
                  }
                  onChange={(e) =>
                    setCategoryForm({ ...categoryForm, image: e.target.value })
                  }
                  placeholder={
                    categoryForm.image.startsWith('data:image/')
                      ? 'Foto lokal aktif — tempel URL di sini untuk mengganti'
                      : 'Tempel URL gambar (opsional) atau unggah file...'
                  }
                  className="w-full h-9 px-3 rounded-lg border border-neutral-200 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-[#1F66B5]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-semibold cursor-pointer"
                >
                  {editingCategoryId ? 'Simpan Perubahan' : 'Simpan Kategori'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 2: KONFIRMASI AKSI (HAPUS / RESET)
          ======================================================== */}
      {confirmModal && (
        <div
          onClick={() => setConfirmModal(null)}
          className="fixed inset-0 z-[55] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-neutral-200"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmModal.tone === 'danger'
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-amber-50 text-amber-600'
                }`}
              >
                <AlertTriangle size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="confirm-modal-title"
                  className="text-sm font-bold text-neutral-900 leading-snug"
                >
                  {confirmModal.title}
                </h3>
                <p className="text-xs text-neutral-500 leading-relaxed mt-1.5">
                  {confirmModal.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                aria-label="Tutup dialog"
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-lg cursor-pointer shrink-0 -mt-1 -mr-1"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 mt-5 pt-3.5 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="h-9 px-3.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmModal.onConfirm;
                  setConfirmModal(null);
                  action();
                }}
                className={`h-9 px-4 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer ${
                  confirmModal.tone === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-neutral-900 hover:bg-black'
                }`}
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
