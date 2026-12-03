import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Business, FunctionalGroupId } from '../types';
import { executeEnterpriseSearch } from '../utils/searchEngine';
import { AdminQuickActionModal } from './admin/AdminQuickActionModal';
import { NonCompetingSponsoredAdsStrip } from './common/NonCompetingSponsoredAdsStrip';
import {
  AnimatedProductsMarqueeStrip,
  MarqueeProductItem,
} from './common/AnimatedProductsMarqueeStrip';
import { generateCurated100Products } from '../utils/marqueeProductsGenerator';
import { SmartPlatformSearchBar } from './common/SmartPlatformSearchBar';
import { InteractiveGovernoratesMap } from './common/InteractiveGovernoratesMap';
import { PromotionalSignageShowcase } from './common/PromotionalSignageShowcase';
import {
  filterBusinessesBySubcategory,
  getSubcategoryById,
} from '../utils/subCategoriesTaxonomy';
import {
  DEFAULT_BUSINESS_COVER_URL,
  DEFAULT_BUSINESS_LOGO_URL,
  resolveBusinessCover,
  resolveBusinessLogo,
  getSectorDevelopmentBlueprint,
  resolveBusinessSectorLevel,
} from '../utils/rules';
import {
  Store,
  UtensilsCrossed,
  ShoppingBag,
  CalendarCheck2,
  HeartPulse,
  Wrench,
  GraduationCap,
  Building,
  Compass,
  Truck,
  Sprout,
  Cpu,
  Dumbbell,
  PartyPopper,
  Scale,
  Factory,
  Search,
  MapPin,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  Phone,
  MessageCircle,
  Megaphone,
  MoreVertical,
  Ban,
  Trash2,
  Edit,
  User,
  Coins,
  FileText,
  Globe,
  ShieldAlert,
  Flame,
  Award,
  Tag,
  TrendingUp,
  Layers,
  Crown,
  ShieldCheck,
  Zap,
  Mail,
  LayoutGrid,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowUpRight,
  Monitor,
  Bot,
  Receipt,
} from 'lucide-react';

const ICONS_MAP: Record<string, React.ReactNode> = {
  dining: <UtensilsCrossed className="w-5 h-5 text-amber-500" />,
  retail: <ShoppingBag className="w-5 h-5 text-blue-500" />,
  services: <CalendarCheck2 className="w-5 h-5 text-purple-500" />,
  healthcare: <HeartPulse className="w-5 h-5 text-emerald-500" />,
  crafts_maintenance: <Wrench className="w-5 h-5 text-orange-500" />,
  education_training: <GraduationCap className="w-5 h-5 text-indigo-500" />,
  real_estate: <Building className="w-5 h-5 text-teal-500" />,
  tourism_hotels: <Compass className="w-5 h-5 text-cyan-500" />,
  transport_logistics: <Truck className="w-5 h-5 text-rose-500" />,
  agriculture_livestock: <Sprout className="w-5 h-5 text-lime-500" />,
  technology_software: <Cpu className="w-5 h-5 text-sky-500" />,
  sports_fitness: <Dumbbell className="w-5 h-5 text-yellow-500" />,
  events_entertainment: <PartyPopper className="w-5 h-5 text-pink-500" />,
  legal_financial: <Scale className="w-5 h-5 text-amber-700" />,
  industrial_manufacturing: <Factory className="w-5 h-5 text-slate-700" />,
};

const EMOJI_MAP: Record<string, string> = {
  dining: '🍽️',
  retail: '🛍️',
  services: '📅',
  healthcare: '🩺',
  crafts_maintenance: '🔧',
  education_training: '🎓',
  real_estate: '🏢',
  tourism_hotels: '🧭',
  transport_logistics: '🚚',
  agriculture_livestock: '🌱',
  technology_software: '💻',
  sports_fitness: '🏋️',
  events_entertainment: '🎉',
  legal_financial: '⚖️',
  industrial_manufacturing: '🏭',
};

interface SectorVisualTheme {
  border: string;
  bgLight: string;
  hoverBorder: string;
  iconBg: string;
  iconColor: string;
  badgeBg: string;
  badgeText: string;
  activeBg: string;
  activeBorder: string;
  accentText: string;
}

const SECTOR_THEMES: Record<string, SectorVisualTheme> = {
  all: {
    border: 'border-slate-200',
    bgLight: 'bg-gradient-to-br from-slate-50 via-white to-slate-100/60',
    hoverBorder: 'hover:border-slate-400',
    iconBg: 'bg-slate-900 text-white',
    iconColor: 'text-white',
    badgeBg: 'bg-slate-100 text-slate-800 border border-slate-200',
    badgeText: 'text-slate-700',
    activeBg: 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white',
    activeBorder: 'border-slate-900 ring-2 ring-slate-900/30 shadow-md',
    accentText: 'text-slate-900',
  },
  dining: {
    border: 'border-amber-200',
    bgLight: 'bg-gradient-to-br from-amber-50/70 via-white to-orange-50/40',
    hoverBorder: 'hover:border-amber-400',
    iconBg: 'bg-amber-100 text-amber-700',
    iconColor: 'text-amber-600',
    badgeBg: 'bg-amber-50 text-amber-800 border border-amber-200',
    badgeText: 'text-amber-800',
    activeBg: 'bg-gradient-to-br from-amber-600 to-orange-600 text-white',
    activeBorder: 'border-amber-600 ring-2 ring-amber-500/30 shadow-md',
    accentText: 'text-amber-700',
  },
  retail: {
    border: 'border-blue-200',
    bgLight: 'bg-gradient-to-br from-blue-50/70 via-white to-sky-50/40',
    hoverBorder: 'hover:border-blue-400',
    iconBg: 'bg-blue-100 text-blue-700',
    iconColor: 'text-blue-600',
    badgeBg: 'bg-blue-50 text-blue-800 border border-blue-200',
    badgeText: 'text-blue-800',
    activeBg: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white',
    activeBorder: 'border-blue-600 ring-2 ring-blue-500/30 shadow-md',
    accentText: 'text-blue-700',
  },
  services: {
    border: 'border-purple-200',
    bgLight: 'bg-gradient-to-br from-purple-50/70 via-white to-violet-50/40',
    hoverBorder: 'hover:border-purple-400',
    iconBg: 'bg-purple-100 text-purple-700',
    iconColor: 'text-purple-600',
    badgeBg: 'bg-purple-50 text-purple-800 border border-purple-200',
    badgeText: 'text-purple-800',
    activeBg: 'bg-gradient-to-br from-purple-600 to-violet-600 text-white',
    activeBorder: 'border-purple-600 ring-2 ring-purple-500/30 shadow-md',
    accentText: 'text-purple-700',
  },
  healthcare: {
    border: 'border-emerald-200',
    bgLight: 'bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40',
    hoverBorder: 'hover:border-emerald-400',
    iconBg: 'bg-emerald-100 text-emerald-700',
    iconColor: 'text-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    badgeText: 'text-emerald-800',
    activeBg: 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white',
    activeBorder: 'border-emerald-600 ring-2 ring-emerald-500/30 shadow-md',
    accentText: 'text-emerald-700',
  },
  crafts_maintenance: {
    border: 'border-orange-200',
    bgLight: 'bg-gradient-to-br from-orange-50/70 via-white to-amber-50/40',
    hoverBorder: 'hover:border-orange-400',
    iconBg: 'bg-orange-100 text-orange-700',
    iconColor: 'text-orange-600',
    badgeBg: 'bg-orange-50 text-orange-800 border border-orange-200',
    badgeText: 'text-orange-800',
    activeBg: 'bg-gradient-to-br from-orange-600 to-amber-700 text-white',
    activeBorder: 'border-orange-600 ring-2 ring-orange-500/30 shadow-md',
    accentText: 'text-orange-700',
  },
  education_training: {
    border: 'border-indigo-200',
    bgLight: 'bg-gradient-to-br from-indigo-50/70 via-white to-blue-50/40',
    hoverBorder: 'hover:border-indigo-400',
    iconBg: 'bg-indigo-100 text-indigo-700',
    iconColor: 'text-indigo-600',
    badgeBg: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
    badgeText: 'text-indigo-800',
    activeBg: 'bg-gradient-to-br from-indigo-600 to-blue-700 text-white',
    activeBorder: 'border-indigo-600 ring-2 ring-indigo-500/30 shadow-md',
    accentText: 'text-indigo-700',
  },
  real_estate: {
    border: 'border-teal-200',
    bgLight: 'bg-gradient-to-br from-teal-50/70 via-white to-cyan-50/40',
    hoverBorder: 'hover:border-teal-400',
    iconBg: 'bg-teal-100 text-teal-700',
    iconColor: 'text-teal-600',
    badgeBg: 'bg-teal-50 text-teal-800 border border-teal-200',
    badgeText: 'text-teal-800',
    activeBg: 'bg-gradient-to-br from-teal-600 to-emerald-700 text-white',
    activeBorder: 'border-teal-600 ring-2 ring-teal-500/30 shadow-md',
    accentText: 'text-teal-700',
  },
  tourism_hotels: {
    border: 'border-cyan-200',
    bgLight: 'bg-gradient-to-br from-cyan-50/70 via-white to-sky-50/40',
    hoverBorder: 'hover:border-cyan-400',
    iconBg: 'bg-cyan-100 text-cyan-700',
    iconColor: 'text-cyan-600',
    badgeBg: 'bg-cyan-50 text-cyan-800 border border-cyan-200',
    badgeText: 'text-cyan-800',
    activeBg: 'bg-gradient-to-br from-cyan-600 to-sky-700 text-white',
    activeBorder: 'border-cyan-600 ring-2 ring-cyan-500/30 shadow-md',
    accentText: 'text-cyan-700',
  },
  transport_logistics: {
    border: 'border-rose-200',
    bgLight: 'bg-gradient-to-br from-rose-50/70 via-white to-pink-50/40',
    hoverBorder: 'hover:border-rose-400',
    iconBg: 'bg-rose-100 text-rose-700',
    iconColor: 'text-rose-600',
    badgeBg: 'bg-rose-50 text-rose-800 border border-rose-200',
    badgeText: 'text-rose-800',
    activeBg: 'bg-gradient-to-br from-rose-600 to-pink-700 text-white',
    activeBorder: 'border-rose-600 ring-2 ring-rose-500/30 shadow-md',
    accentText: 'text-rose-700',
  },
  agriculture_livestock: {
    border: 'border-lime-200',
    bgLight: 'bg-gradient-to-br from-lime-50/70 via-white to-emerald-50/40',
    hoverBorder: 'hover:border-lime-400',
    iconBg: 'bg-lime-100 text-lime-700',
    iconColor: 'text-lime-600',
    badgeBg: 'bg-lime-50 text-lime-800 border border-lime-200',
    badgeText: 'text-lime-800',
    activeBg: 'bg-gradient-to-br from-lime-600 to-emerald-700 text-white',
    activeBorder: 'border-lime-600 ring-2 ring-lime-500/30 shadow-md',
    accentText: 'text-lime-700',
  },
  technology_software: {
    border: 'border-sky-200',
    bgLight: 'bg-gradient-to-br from-sky-50/70 via-white to-blue-50/40',
    hoverBorder: 'hover:border-sky-400',
    iconBg: 'bg-sky-100 text-sky-700',
    iconColor: 'text-sky-600',
    badgeBg: 'bg-sky-50 text-sky-800 border border-sky-200',
    badgeText: 'text-sky-800',
    activeBg: 'bg-gradient-to-br from-sky-600 to-blue-700 text-white',
    activeBorder: 'border-sky-600 ring-2 ring-sky-500/30 shadow-md',
    accentText: 'text-sky-700',
  },
  sports_fitness: {
    border: 'border-amber-200',
    bgLight: 'bg-gradient-to-br from-yellow-50/70 via-white to-amber-50/40',
    hoverBorder: 'hover:border-yellow-400',
    iconBg: 'bg-amber-100 text-amber-800',
    iconColor: 'text-amber-700',
    badgeBg: 'bg-amber-50 text-amber-900 border border-amber-200',
    badgeText: 'text-amber-900',
    activeBg: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white',
    activeBorder: 'border-amber-500 ring-2 ring-amber-500/30 shadow-md',
    accentText: 'text-amber-800',
  },
  events_entertainment: {
    border: 'border-pink-200',
    bgLight: 'bg-gradient-to-br from-pink-50/70 via-white to-rose-50/40',
    hoverBorder: 'hover:border-pink-400',
    iconBg: 'bg-pink-100 text-pink-700',
    iconColor: 'text-pink-600',
    badgeBg: 'bg-pink-50 text-pink-800 border border-pink-200',
    badgeText: 'text-pink-800',
    activeBg: 'bg-gradient-to-br from-pink-600 to-rose-600 text-white',
    activeBorder: 'border-pink-600 ring-2 ring-pink-500/30 shadow-md',
    accentText: 'text-pink-700',
  },
  legal_financial: {
    border: 'border-stone-300',
    bgLight: 'bg-gradient-to-br from-stone-50/70 via-white to-amber-50/40',
    hoverBorder: 'hover:border-stone-500',
    iconBg: 'bg-stone-200 text-stone-800',
    iconColor: 'text-stone-700',
    badgeBg: 'bg-stone-100 text-stone-900 border border-stone-200',
    badgeText: 'text-stone-900',
    activeBg: 'bg-gradient-to-br from-stone-800 to-stone-900 text-white',
    activeBorder: 'border-stone-800 ring-2 ring-stone-700/30 shadow-md',
    accentText: 'text-stone-800',
  },
  industrial_manufacturing: {
    border: 'border-slate-300',
    bgLight: 'bg-gradient-to-br from-slate-100/70 via-white to-zinc-100/40',
    hoverBorder: 'hover:border-slate-500',
    iconBg: 'bg-slate-200 text-slate-800',
    iconColor: 'text-slate-700',
    badgeBg: 'bg-slate-100 text-slate-900 border border-slate-200',
    badgeText: 'text-slate-900',
    activeBg: 'bg-gradient-to-br from-slate-800 to-slate-900 text-white',
    activeBorder: 'border-slate-800 ring-2 ring-slate-700/30 shadow-md',
    accentText: 'text-slate-800',
  },
};

interface CoverSlide {
  image: string;
  badge: string;
  title: string;
  subtitle: string;
  governorates: string[];
  businessId?: string;
  isPlatformPromo?: boolean;
}

type DirectoryUserLocation = { lat: number; lng: number };

const getBusinessCoordinates = (business: Business): DirectoryUserLocation | null => {
  const lat = business.coordinates?.lat ?? business.lat;
  const lng = business.coordinates?.lng ?? business.lng;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 || lat > 90 ||
    lng < -180 || lng > 180
  ) {
    return null;
  }
  return { lat, lng };
};

const getDistanceInKm = (from: DirectoryUserLocation, to: DirectoryUserLocation): number => {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLat = toRadians(to.lat - from.lat);
  const deltaLng = toRadians(to.lng - from.lng);
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) *
      Math.cos(toRadians(to.lat)) *
      Math.sin(deltaLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
};

const formatDistanceFromUser = (distanceKm: number): string =>
  distanceKm < 1 ? `${Math.round(distanceKm * 1000)} متر` : `${distanceKm.toFixed(1)} كم`;

export const DirectoryView: React.FC = () => {
  const {
    businesses,
    products,
    functionalGroups,
    selectedFunctionalGroupFilter,
    setSelectedFunctionalGroupFilter,
    setSelectedBusinessId,
    setCurrentView,
    authSession,
    medicalSpecialties,
    selectedMedicalSpecialtyFilter,
    setSelectedMedicalSpecialtyFilter,
    toggleBusinessFreeze,
    deleteBusiness,
    updateBusinessVerificationStatus,
    adRequests,
    setAdModalType,
    setIsSubscribeModalOpen,
    pickedForYouBusinesses,
    mostRequestedBusinesses,
    setSmartMarketingTargetBiz,
    openSectorDevelopmentStudio,
    openMemberMessagingForTarget,
    openUnifiedBookingModal,
    openAIAutonomousModal,
    openMerchantHubModal,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGovFilter, setSelectedGovFilter] = useState<string>('all');
  const [verificationFilter, setVerificationFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string | null>(null);
  const [sectorViewStyle, setSectorViewStyle] = useState<'cards' | 'tabs'>('cards');
  const [currentCoverIndex, setCurrentCoverIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(20);
  const [activeMenuBizId, setActiveMenuBizId] = useState<string | null>(null);
  const [quickActionBiz, setQuickActionBiz] = useState<Business | null>(null);
  const [quickActionType, setQuickActionType] = useState<'edit' | 'owner' | 'commission' | 'ad' | null>(null);
  const [userLocation, setUserLocation] = useState<DirectoryUserLocation | null>(null);
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [isLocatingUser, setIsLocatingUser] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const isAdmin = authSession.role === 'admin' || authSession.role === 'super_admin';

  const toggleNearbySearch = () => {
    if (nearbyOnly) {
      setNearbyOnly(false);
      setUserLocation(null);
      setLocationMessage(null);
      return;
    }

    if (userLocation) {
      setNearbyOnly(true);
      setLocationMessage(null);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationMessage('المتصفح لا يدعم تحديد الموقع. يمكنك اختيار المحافظة من القائمة بدلاً من ذلك.');
      return;
    }

    setIsLocatingUser(true);
    setLocationMessage(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
        setNearbyOnly(true);
        setIsLocatingUser(false);
      },
      (error) => {
        setIsLocatingUser(false);
        if (error.code === 1) {
          setLocationMessage('لم تسمح بمشاركة موقعك. يمكنك تفعيلها من إعدادات المتصفح أو البحث حسب المحافظة.');
        } else if (error.code === 3) {
          setLocationMessage('استغرق تحديد الموقع وقتاً طويلاً. حاول مرة أخرى أو اختر المحافظة يدوياً.');
        } else {
          setLocationMessage('تعذر تحديد موقعك حالياً. اختر المحافظة يدوياً أو حاول مرة أخرى.');
        }
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  };

  useEffect(() => {
    setVisibleCount(20);
  }, [searchQuery, selectedFunctionalGroupFilter, selectedGovFilter, verificationFilter, selectedSubCategory, nearbyOnly, selectedMedicalSpecialtyFilter]);

  useEffect(() => {
    if (selectedFunctionalGroupFilter !== 'healthcare' && selectedMedicalSpecialtyFilter !== 'all') {
      setSelectedMedicalSpecialtyFilter('all');
    }
  }, [selectedFunctionalGroupFilter, selectedMedicalSpecialtyFilter, setSelectedMedicalSpecialtyFilter]);

  // If sector changes away from the active subcategory, reset subcategory
  useEffect(() => {
    if (selectedSubCategory && selectedFunctionalGroupFilter !== 'all') {
      const sub = getSubcategoryById(selectedSubCategory);
      if (sub && sub.sectorId !== selectedFunctionalGroupFilter) {
        setSelectedSubCategory(null);
      }
    }
  }, [selectedFunctionalGroupFilter, selectedSubCategory]);

  const approvedCoverAds = adRequests.filter(
    (request) =>
      request.status === 'approved' &&
      request.type === 'billboard_banner' &&
      Boolean(request.imageUrl?.trim()),
  );

  const approvedCoverSlides: CoverSlide[] = approvedCoverAds.map((request) => {
    const linkedBusiness = request.businessId
      ? businesses.find((business) => business.id === request.businessId)
      : undefined;

    return {
      image: request.imageUrl!,
      badge: `إعلان معتمد • ${request.businessName}`,
      title: request.title,
      subtitle: request.description,
      governorates: linkedBusiness?.governorate ? [linkedBusiness.governorate] : ['all'],
      businessId: linkedBusiness ? request.businessId : undefined,
    };
  });

  // Neutral platform slides are shown only when there is no approved billboard creative.
  // They avoid presenting sample businesses, prices, payment methods, or unsupported claims as live ads.
  const platformPromoSlides: CoverSlide[] = [
    {
      image: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=1600&auto=format&fit=crop&q=80',
      badge: 'دليل MantiqatiX',
      title: 'اكتشف الأنشطة والخدمات في منطقتك',
      subtitle: 'تصفح الدليل حسب النشاط والمحافظة والمركز، ثم تواصل مباشرة مع مقدم الخدمة.',
      governorates: ['all'],
      isPlatformPromo: true,
    },
    {
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1600&auto=format&fit=crop&q=80',
      badge: 'كتالوج رقمي لنشاطك',
      title: 'اعرض منتجاتك وخدماتك في مكان واحد',
      subtitle: 'أنشئ صفحة لنشاطك وأضف بيانات التواصل والمنتجات والخدمات التي تقدمها.',
      governorates: ['all'],
      isPlatformPromo: true,
    },
    {
      image: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=1600&auto=format&fit=crop&q=80',
      badge: 'مساحات إعلانية',
      title: 'عرّف العملاء بنشاطك من خلال إعلانات المنصة',
      subtitle: 'قدّم طلب إعلان أو احجز مساحة يافطة، وتابع حالة الطلب من حسابك.',
      governorates: ['all'],
      isPlatformPromo: true,
    },
  ];

  const coverSlides = approvedCoverSlides.length > 0 ? approvedCoverSlides : platformPromoSlides;

  const activeCoverSlides = React.useMemo(() => {
    if (selectedGovFilter === 'all') return coverSlides;
    const matched = coverSlides.filter(
      (slide) => slide.governorates.includes('all') || slide.governorates.includes(selectedGovFilter)
    );
    return matched.length > 0 ? matched : coverSlides;
  }, [coverSlides, selectedGovFilter]);

  useEffect(() => {
    setCurrentCoverIndex(0);
  }, [selectedGovFilter]);

  useEffect(() => {
    setCurrentCoverIndex((index) => Math.min(index, Math.max(0, activeCoverSlides.length - 1)));
  }, [activeCoverSlides.length]);

  useEffect(() => {
    if (activeCoverSlides.length < 2) return;
    const timer = setInterval(() => {
      setCurrentCoverIndex((prev) => (prev + 1) % activeCoverSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [activeCoverSlides.length]);

  const filteredBusinesses = React.useMemo(() => {
    let searched = executeEnterpriseSearch(businesses, {
      query: searchQuery,
      governorate: selectedGovFilter,
      functionalGroupId: selectedFunctionalGroupFilter,
      limit: 1000,
    });
    if (selectedSubCategory) {
      searched = filterBusinessesBySubcategory(
        searched,
        selectedSubCategory,
        selectedFunctionalGroupFilter as FunctionalGroupId | 'all'
      );
    }
    if (selectedFunctionalGroupFilter === 'healthcare' && selectedMedicalSpecialtyFilter !== 'all') {
      searched = searched.filter((business) => business.medicalSpecialtyId === selectedMedicalSpecialtyFilter);
    }
    if (verificationFilter === 'verified') {
      searched = searched.filter((b) => b.isVerified);
    } else if (verificationFilter === 'unverified') {
      searched = searched.filter((b) => !b.isVerified);
    }

    if (nearbyOnly && userLocation) {
      return searched
        .map((business) => {
          const coordinates = getBusinessCoordinates(business);
          return {
            business,
            distanceKm: coordinates ? getDistanceInKm(userLocation, coordinates) : null,
          };
        })
        .filter((entry): entry is { business: Business; distanceKm: number } => entry.distanceKm !== null)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .map(({ business, distanceKm }) => ({ ...business, distanceKm }));
    }

    return searched;
  }, [
    businesses,
    searchQuery,
    selectedGovFilter,
    selectedFunctionalGroupFilter,
    selectedSubCategory,
    verificationFilter,
    selectedMedicalSpecialtyFilter,
    nearbyOnly,
    userLocation,
  ]);

  const uniqueGovernorships = Array.from(new Set(businesses.map((b) => b.governorate).filter(Boolean)));
  const currentSlide = activeCoverSlides[currentCoverIndex] || activeCoverSlides[0];
  const paginatedBusinesses = filteredBusinesses.slice(0, visibleCount);
  // 1. Picked For You Products (100 نشاط متنوع عبر الـ 15 قطاعاً بدون شروحات)
  const pickedForYouProducts: MarqueeProductItem[] = React.useMemo(() => {
    return generateCurated100Products(businesses, functionalGroups, products, 'picked_for_you');
  }, [businesses, functionalGroups, products]);

  // 2. Most Requested Products (100 نشاط متنوع عبر الـ 15 قطاعاً بدون شروحات)
  const mostRequestedProducts: MarqueeProductItem[] = React.useMemo(() => {
    return generateCurated100Products(businesses, functionalGroups, products, 'most_requested');
  }, [businesses, functionalGroups, products]);

  const openBusinessStorefront = (bizId: string) => {
    setSelectedBusinessId(bizId);
    setCurrentView('public_storefront');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mx-directory-view space-y-8 pb-20" dir="rtl">
      {/* Top Banner */}
      <div className="mx-directory-hero w-full bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white py-6 px-8 shadow-md border-y border-emerald-500/20">
        <div className="max-w-[1720px] mx-auto flex flex-row items-center justify-between gap-4 text-right">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-black px-3 py-0.5 rounded-full mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>الدليل الشامل لـ 15 قطاعاً اقتصادياً وخدمياً في مصر • MantiqatiX Enterprise</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              منصة MantiqatiX الكبرى للأنشطة الموثقة والدليل المجاني الشامل
            </h1>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('sponsored-ads-column');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Megaphone className="w-4 h-4 text-amber-300" />
              <span>الإعلانات الممولة</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSubscribeModalOpen(true)}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>أضف نشاطك مجاناً أو اشترك الآن</span>
            </button>
            <button
              type="button"
              onClick={() => openUnifiedBookingModal({})}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarCheck2 className="w-4 h-4 text-amber-300" />
              <span>نظام الحجز والدفع</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-8">
        {/* SMART PLATFORM SEARCH BAR (At the top of the main home page) */}
        <SmartPlatformSearchBar
          businesses={businesses}
          products={products}
          functionalGroups={functionalGroups}
          onSelectBusiness={openBusinessStorefront}
          onSearchChange={(q) => setSearchQuery(q)}
          initialQuery={searchQuery}
          selectedGov={selectedGovFilter}
          onGovChange={(gov) => setSelectedGovFilter(gov)}
          uniqueGovernorships={uniqueGovernorships}
          selectedSector={selectedFunctionalGroupFilter as FunctionalGroupId | 'all'}
          onSectorChange={(sector) => setSelectedFunctionalGroupFilter(sector)}
          selectedSubCategoryId={selectedSubCategory}
          onSubCategoryChange={(subId) => setSelectedSubCategory(subId)}
        />

        {/* Carousel Ads Cover */}
        <div className="relative rounded-3xl overflow-hidden shadow-2xl h-[250px] sm:h-[310px] bg-slate-900 border border-slate-200 group">
          <img
            src={currentSlide.image}
            alt="Cover"
            className="w-full h-full object-cover transition-all duration-700 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />

          {isAdmin && currentSlide.businessId && (
            <div className="absolute top-4 left-4 z-30">
              <button
                type="button"
                onClick={() => {
                  const targetBiz = businesses.find((business) => business.id === currentSlide.businessId);
                  if (targetBiz) {
                    setQuickActionBiz(targetBiz);
                    setQuickActionType('ad');
                  }
                }}
                className="bg-slate-900/90 hover:bg-slate-900 text-white p-2.5 rounded-full shadow-lg backdrop-blur-xs flex items-center gap-1.5 text-xs font-black cursor-pointer"
                title="إدارة النشاط المرتبط بالإعلان الحالي"
              >
                <MoreVertical className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">إدارة الإعلان</span>
              </button>
            </div>
          )}

          <div className="absolute top-4 right-4 z-20 rounded-full border border-white/20 bg-slate-950/45 px-3 py-1.5 text-[11px] font-black text-white backdrop-blur-sm" aria-live="polite">
            {currentCoverIndex + 1} / {activeCoverSlides.length}
          </div>

          <div className="absolute top-1/2 left-3 z-20 -translate-y-1/2">
            <button
              type="button"
              onClick={() => setCurrentCoverIndex((index) => (index - 1 + activeCoverSlides.length) % activeCoverSlides.length)}
              aria-label="الإعلان السابق"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-slate-950/45 text-white shadow-lg backdrop-blur-sm transition hover:bg-slate-950/75"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>
          <div className="absolute top-1/2 right-3 z-20 -translate-y-1/2">
            <button
              type="button"
              onClick={() => setCurrentCoverIndex((index) => (index + 1) % activeCoverSlides.length)}
              aria-label="الإعلان التالي"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-slate-950/45 text-white shadow-lg backdrop-blur-sm transition hover:bg-slate-950/75"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="absolute bottom-5 right-5 left-5 z-20 flex flex-wrap items-center justify-between gap-3">
            {currentSlide.businessId && (
              <button
                type="button"
                onClick={() => openBusinessStorefront(currentSlide.businessId!)}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs py-2.5 px-5 rounded-xl shadow-lg flex items-center gap-2 cursor-pointer transition-transform hover:scale-105"
              >
                <span>عرض النشاط المعلن</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
            {currentSlide.isPlatformPromo && (
              <button
                type="button"
                onClick={() => setIsSubscribeModalOpen(true)}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs py-2.5 px-5 rounded-xl shadow-lg flex items-center gap-2 cursor-pointer transition-transform hover:scale-105"
              >
                <span>أضف نشاطك إلى الدليل</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAdModalType('sponsored_ad')}
                className="bg-amber-500/95 hover:bg-amber-400 text-slate-950 font-black text-xs py-2 px-3.5 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>تقديم إعلان ممول</span>
              </button>
              <button
                type="button"
                onClick={() => setAdModalType('billboard_banner')}
                className="bg-purple-600/95 hover:bg-purple-500 text-white font-black text-xs py-2 px-3.5 rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>حجز يافطة إعلانية</span>
              </button>
            </div>
          </div>
        </div>

        {/* =========================================================================
            BELOW COVER AREA: 2-Column Layout
            - Right Column (flex-1): 15 Sectors, Curated Sections, Search & Businesses Grid
            - Left Column (w-[340px]): Full-Height Vertical Sponsored Ads Column (بالشمال من تحت مساحة الـ Cover)
           ========================================================================= */}
        <div className="mx-directory-columns flex flex-row gap-6 items-stretch">
          <div className="flex-1 min-w-0 space-y-8">
            {/* PROMOTIONAL SIGNAGE & SPONSORED BANNERS SHOWCASE */}
            <PromotionalSignageShowcase
              selectedSectorFilter={selectedFunctionalGroupFilter}
              selectedGovFilter={selectedGovFilter}
              variant="light"
            />

            {/* ALL 15 SECTORS ON THE MAIN SCREEN: Executive Showcase with Cards & Tabs Modes */}
            <div className="bg-white p-7 rounded-3xl border border-slate-200/90 shadow-xs space-y-6">
              {/* Header with Title, View Mode Switcher, and 15-Sector Studio CTA */}
              <div className="flex flex-row items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shadow-xs">
                      <Store className="w-4 h-4" />
                    </div>
                    <h2 className="font-black text-lg text-slate-900 tracking-tight">
                      دليل المجالات والقطاعات الاقتصادية
                    </h2>
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-black px-2.5 py-0.5 rounded-full">
                      15 قطاعاً معتمداً
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-500 leading-relaxed">
                    اختر المجال لتصفية الأنشطة الموثقة فورياً، أو استكشف حزم التطوير المتخصصة لكل قطاع بنظام باقات الـ 3 مستويات
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-nowrap">
                  {/* View Mode Toggle: Cards vs Tabs */}
                  <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-bold shrink-0">
                    <button
                      type="button"
                      onClick={() => setSectorViewStyle('cards')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl cursor-pointer transition-all ${
                        sectorViewStyle === 'cards'
                          ? 'bg-white text-slate-900 shadow-xs font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="عرض شبكة البطاقات الشاملة"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>شبكة البطاقات</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSectorViewStyle('tabs')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl cursor-pointer transition-all ${
                        sectorViewStyle === 'tabs'
                          ? 'bg-white text-slate-900 shadow-xs font-black'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="عرض شريط التصفح السريع"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>شريط سريع</span>
                    </button>
                  </div>

                  {/* Global 15-Sector 3-Tier Development Studio CTA */}
                  <button
                    type="button"
                    onClick={() =>
                      openSectorDevelopmentStudio(
                        selectedFunctionalGroupFilter !== 'all'
                          ? (selectedFunctionalGroupFilter as FunctionalGroupId)
                          : 'dining'
                      )
                    }
                    className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 hover:from-emerald-600 hover:to-teal-600 text-white font-black text-xs px-4 py-2.5 rounded-2xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer shrink-0"
                  >
                    <Layers className="w-4 h-4 text-amber-300" />
                    <span>استوديو تطوير الـ 15 قطاعاً</span>
                  </button>
                </div>
              </div>

              {/* MODE 1: Cards Grid (4 Spacious Columns with Rich Sector Theming) */}
              {sectorViewStyle === 'cards' && (
                <div className="grid grid-cols-4 gap-4">
                  {/* All Sectors Card (كافة المجالات) */}
                  <div
                    onClick={() => setSelectedFunctionalGroupFilter('all')}
                    className={`p-4.5 rounded-2xl border text-right transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-3 relative group overflow-hidden ${
                      selectedFunctionalGroupFilter === 'all'
                        ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white border-slate-900 ring-2 ring-slate-900/30 shadow-md'
                        : 'bg-gradient-to-br from-slate-50 via-white to-slate-100/60 border-slate-200 text-slate-800 hover:border-slate-400 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-xl shadow-xs transition-transform duration-200 group-hover:scale-105">
                        <span>🌐</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {selectedFunctionalGroupFilter === 'all' && (
                          <span className="text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-lg flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>محدد حالياً</span>
                          </span>
                        )}
                        <span
                          className={`text-xs font-black px-2.5 py-1 rounded-xl ${
                            selectedFunctionalGroupFilter === 'all'
                              ? 'bg-white/20 text-white'
                              : 'bg-white text-slate-800 border border-slate-200 shadow-2xs'
                          }`}
                        >
                          {businesses.length} نشاط إجمالي
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="font-black text-sm sm:text-base leading-snug">
                        كافة المجالات والأنشطة
                      </div>
                      <p
                        className={`text-xs font-medium leading-relaxed mt-1 line-clamp-2 ${
                          selectedFunctionalGroupFilter === 'all' ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        عرض شامل لجميع الأنشطة والمنشآت المسجلة بكافة الـ 15 قطاعاً دون أي حصر
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200/50 flex items-center justify-between text-[11px] font-bold">
                      <span
                        className={
                          selectedFunctionalGroupFilter === 'all' ? 'text-slate-300' : 'text-slate-500'
                        }
                      >
                        القطاع الافتراضي الشامل
                      </span>
                      <span
                        className={`font-black ${
                          selectedFunctionalGroupFilter === 'all' ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      >
                        تصفح الكل ←
                      </span>
                    </div>
                  </div>

                  {/* 15 Functional Sectors Cards */}
                  {functionalGroups.map((group) => {
                    const count = businesses.filter((b) => b.functionalGroupId === group.id).length;
                    const isSelected = selectedFunctionalGroupFilter === group.id;
                    const theme = SECTOR_THEMES[group.id] || SECTOR_THEMES.dining;
                    const emoji = EMOJI_MAP[group.id] || '🏢';

                    return (
                      <div
                        key={group.id}
                        onClick={() => setSelectedFunctionalGroupFilter(group.id)}
                        className={`p-4.5 rounded-2xl border text-right transition-all duration-200 cursor-pointer flex flex-col justify-between space-y-3 relative group overflow-hidden ${
                          isSelected
                            ? `${theme.activeBg} ${theme.activeBorder}`
                            : `${theme.bgLight} ${theme.border} text-slate-800 ${theme.hoverBorder} hover:shadow-md`
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow-xs transition-transform duration-200 group-hover:scale-105 ${
                              isSelected ? 'bg-white/20 text-white' : theme.iconBg
                            }`}
                          >
                            <span>{emoji}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isSelected && (
                              <span className="text-[10px] font-black bg-white/25 text-white border border-white/30 px-2 py-0.5 rounded-lg flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                                <span>محدد</span>
                              </span>
                            )}
                            <span
                              className={`text-xs font-black px-2.5 py-1 rounded-xl ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : `${theme.badgeBg} ${theme.badgeText} shadow-2xs`
                              }`}
                            >
                              {count} نشاط
                            </span>
                          </div>
                        </div>

                        <div>
                          <div
                            className={`font-black text-sm sm:text-base leading-snug ${
                              isSelected ? 'text-white' : 'text-slate-900 group-hover:text-emerald-700 transition-colors'
                            }`}
                          >
                            {group.shortName}
                          </div>
                          <p
                            className={`text-xs font-medium leading-relaxed mt-1 line-clamp-2 ${
                              isSelected ? 'text-white/80' : 'text-slate-500'
                            }`}
                            title={group.name}
                          >
                            {group.name}
                          </p>
                        </div>

                        <div
                          className={`pt-2 border-t flex items-center justify-between text-[11px] font-bold ${
                            isSelected ? 'border-white/20 text-white' : 'border-slate-200/60 text-slate-500'
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            <Crown className={`w-3.5 h-3.5 ${isSelected ? 'text-amber-300' : 'text-amber-500'}`} />
                            <span>3 مستويات باقات</span>
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openSectorDevelopmentStudio(group.id);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-white text-slate-900 hover:bg-amber-300 hover:text-slate-950 shadow-xs'
                                : 'bg-white/80 hover:bg-emerald-600 hover:text-white text-slate-700 border border-slate-200 shadow-2xs'
                            }`}
                            title={`فتح استوديو وباقات قطاع ${group.shortName}`}
                          >
                            <span>الباقات</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* MODE 2: Quick Tabs Strip (Horizontal Scrollable Rail with Quick Filter Pills) */}
              {sectorViewStyle === 'tabs' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 scrollbar-none">
                    {/* All Sectors Tab */}
                    <button
                      type="button"
                      onClick={() => setSelectedFunctionalGroupFilter('all')}
                      className={`px-4 py-2.5 rounded-2xl border text-xs font-black flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
                        selectedFunctionalGroupFilter === 'all'
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-slate-900/20'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400 hover:bg-white'
                      }`}
                    >
                      <span className="text-base">🌐</span>
                      <span>كافة المجالات</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-lg ${
                          selectedFunctionalGroupFilter === 'all'
                            ? 'bg-white/20 text-white'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        {businesses.length}
                      </span>
                    </button>

                    {/* 15 Sectors Tabs */}
                    {functionalGroups.map((group) => {
                      const count = businesses.filter((b) => b.functionalGroupId === group.id).length;
                      const isSelected = selectedFunctionalGroupFilter === group.id;
                      const theme = SECTOR_THEMES[group.id] || SECTOR_THEMES.dining;
                      const emoji = EMOJI_MAP[group.id] || '🏢';

                      return (
                        <button
                          key={group.id}
                          type="button"
                          onClick={() => setSelectedFunctionalGroupFilter(group.id)}
                          className={`px-4 py-2.5 rounded-2xl border text-xs font-black flex items-center gap-2 shrink-0 transition-all cursor-pointer ${
                            isSelected
                              ? `${theme.activeBg} ${theme.activeBorder}`
                              : `bg-white ${theme.border} text-slate-700 ${theme.hoverBorder} hover:shadow-xs`
                          }`}
                        >
                          <span className="text-base">{emoji}</span>
                          <span>{group.shortName}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-lg ${
                              isSelected
                                ? 'bg-white/25 text-white'
                                : `${theme.badgeBg} ${theme.badgeText}`
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Selected Sector Spotlight & Interactive 3-Tier Blueprint Bar */}
              {selectedFunctionalGroupFilter !== 'all' && (() => {
                const activeBp = getSectorDevelopmentBlueprint(selectedFunctionalGroupFilter as FunctionalGroupId);
                const activeCount = businesses.filter((b) => b.functionalGroupId === activeBp.functionalGroupId).length;

                return (
                  <div className="bg-gradient-to-l from-slate-900 via-emerald-950 to-slate-900 text-white p-6 rounded-3xl border border-emerald-500/30 shadow-lg space-y-5 animate-in fade-in duration-300">
                    <div className="flex flex-row items-center justify-between gap-4 border-b border-white/10 pb-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="inline-flex items-center gap-1.5 bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[11px] font-black px-3 py-0.5 rounded-full">
                            <Crown className="w-3.5 h-3.5 text-amber-300" />
                            <span>تطوير قطاع ({activeBp.shortName}) • نظام باقات 3 مستويات</span>
                          </div>
                          <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-black px-2.5 py-0.5 rounded-full">
                            تمت التصفية: عرض {activeCount} نشاط موثق
                          </span>
                        </div>
                        <h3 className="font-black text-xl text-white flex items-center gap-2">
                          <span className="text-2xl">{activeBp.emoji}</span>
                          <span>{activeBp.fullName} — {activeBp.heroTagline}</span>
                        </h3>
                        <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                          {activeBp.valueProposition}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 flex-nowrap">
                        <button
                          type="button"
                          onClick={() => openSectorDevelopmentStudio(activeBp.functionalGroupId)}
                          className="bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition-all"
                        >
                          <Layers className="w-4 h-4" />
                          <span>فتح باقات الـ 3 مستويات وأدوات القطاع</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedFunctionalGroupFilter('all')}
                          className="bg-white/10 hover:bg-white/20 text-white border border-white/20 font-black text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
                          title="إلغاء التصفية وعرض كافة القطاعات"
                        >
                          <X className="w-4 h-4 text-slate-300" />
                          <span>عرض كافة المجالات</span>
                        </button>
                      </div>
                    </div>

                    {/* 3 Tiers preview cards */}
                    <div className="grid grid-cols-3 gap-3.5">
                      {activeBp.tiers.map((t) => (
                        <div
                          key={t.level}
                          className="bg-white/5 hover:bg-white/[0.08] border border-white/15 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                              <span className="text-[11px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-lg">
                                المستوى {t.level}: {t.badgeText}
                              </span>
                              <span className="text-xs font-black text-amber-300">
                                {t.monthlyFeeEgp === 0 ? 'مجاناً مدى الحياة' : `${t.monthlyFeeEgp} ج.م/شهر`}
                              </span>
                            </div>
                            <div className="font-black text-sm text-white mt-2.5">{t.name}</div>
                            <ul className="mt-2.5 space-y-1.5">
                              {t.sectorExclusiveFeatures.slice(0, 2).map((f, i) => (
                                <li key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                  <span className="line-clamp-2 leading-relaxed">{f}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSectorDevelopmentStudio(activeBp.functionalGroupId)}
                            className="w-full bg-white/10 hover:bg-amber-400 hover:text-slate-950 text-white text-xs font-black py-2 rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-1.5"
                          >
                            <span>استعراض وتفعيل المستوى {t.level}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

        {/* =========================================================================
            CURATED HOME SECTIONS: "اخترنا لك" (Picked For You) & "الأكثر طلباً" (Most Requested)
            Both as Animated Moving Product Strips (شرائط منتجات متحركة ذكية)
           ========================================================================= */}
        {/* =========================================================================
            CURATED HOME SECTIONS: "الأكثر طلباً" & "اخترنا لك"
            - 100 نشاط متنوع لكل شريط عبر الـ 15 قطاعاً
            - حجم أصغر وأنيق وسريع الحركة
            - بدون أي شروحات أو نصوص إضافية
           ========================================================================= */}
        <div className="space-y-4">
          {/* 1. الأكثر طلباً (100 نشاط متنوع بحجم مدمج وبدون شروحات) */}
          <AnimatedProductsMarqueeStrip
            title="الأكثر طلباً"
            badgeLabel="الأعلى مبيعاً وحجزاً 🔥"
            badgeType="trending"
            items={mostRequestedProducts}
            onOpenStorefront={openBusinessStorefront}
            speedMs={3000}
          />

          {/* 2. اخترنا لك (100 نشاط متنوع بحجم مدمج وبدون شروحات) */}
          <AnimatedProductsMarqueeStrip
            title="اخترنا لك"
            badgeLabel="ترشيحات المنصة الموثقة ⭐"
            badgeType="picked"
            items={pickedForYouProducts}
            onOpenStorefront={openBusinessStorefront}
            speedMs={3500}
          />
        </div>

        {/* =========================================================================
            INTERACTIVE EGYPTIAN GOVERNORATES MAP (LIGHTWEIGHT GIS LEAFLET MAP)
            Interactive map displaying registered businesses across all Egyptian governorates
           ========================================================================= */}
        <div id="governorates-interactive-map" className="scroll-mt-6">
          <InteractiveGovernoratesMap
            businesses={businesses}
            functionalGroups={functionalGroups}
            onSelectBusiness={(b) => openBusinessStorefront(b.id)}
            selectedGovFilter={selectedGovFilter}
            onGovChange={(gov) => setSelectedGovFilter(gov)}
          />
        </div>

        {/* Search, Governorate & Verification Filter Bar */}
        <div className="mx-directory-filterbar bg-white p-5 rounded-3xl border border-slate-200 shadow-xs flex flex-row items-center justify-between gap-4">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="بحث عن اسم نشاط، مطعم، صيدلية النور، ورشة، شركة، أو خدمة..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl pr-10 pl-4 py-3 text-sm font-semibold focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-hidden"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-auto">
            {/* Verification Type Filter */}
            <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setVerificationFilter('all')}
                className={`px-3 py-2 rounded-xl cursor-pointer transition-all ${
                  verificationFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs font-black' : 'text-slate-600'
                }`}
              >
                الكل ({businesses.length})
              </button>
              <button
                type="button"
                onClick={() => setVerificationFilter('verified')}
                className={`px-3 py-2 rounded-xl cursor-pointer transition-all ${
                  verificationFilter === 'verified'
                    ? 'bg-emerald-600 text-white shadow-2xs font-black'
                    : 'text-slate-600'
                }`}
              >
                أنشطة موثقة ({businesses.filter((b) => b.isVerified).length})
              </button>
              <button
                type="button"
                onClick={() => setVerificationFilter('unverified')}
                className={`px-3 py-2 rounded-xl cursor-pointer transition-all ${
                  verificationFilter === 'unverified'
                    ? 'bg-amber-500 text-slate-950 shadow-2xs font-black'
                    : 'text-slate-600'
                }`}
              >
                دليل مجاني غير موثق ({businesses.filter((b) => !b.isVerified).length})
              </button>
            </div>

            {/* Jump to Map Button */}
            <button
              type="button"
              onClick={() => {
                const mapEl = document.getElementById('governorates-interactive-map');
                if (mapEl) {
                  mapEl.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
              title="الانتقال إلى الخريطة التفاعلية للمحافظات"
            >
              <Compass className="w-4 h-4 text-emerald-600" />
              <span>الخريطة التفاعلية</span>
            </button>

            {/* Jump to Sponsored Ads Column Button */}
            <button
              type="button"
              onClick={() => {
                const adCol = document.getElementById('sponsored-ads-column');
                if (adCol) {
                  adCol.scrollIntoView({ behavior: 'smooth' });
                }
              }}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
              title="الانتقال إلى عمود الإعلانات الممولة واليافطات"
            >
              <Megaphone className="w-4 h-4 text-amber-600" />
              <span>الإعلانات الممولة</span>
            </button>

            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-bold whitespace-nowrap">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span>المحافظة:</span>
            </div>
            <select
              value={selectedGovFilter}
              onChange={(e) => setSelectedGovFilter(e.target.value)}
              aria-label="تصفية حسب المحافظة"
              className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-hidden"
            >
              <option value="all">كافة المحافظات المصرية</option>
              {uniqueGovernorships.map((gov) => (
                <option key={gov} value={gov}>
                  محافظة {gov}
                </option>
              ))}
            </select>
            {selectedFunctionalGroupFilter === 'healthcare' && (
              <label className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700">
                <span>التخصص الطبي:</span>
                <select
                  value={selectedMedicalSpecialtyFilter}
                  onChange={(e) => setSelectedMedicalSpecialtyFilter(e.target.value)}
                  aria-label="تصفية الأنشطة حسب التخصص الطبي"
                  className="min-w-48 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-3 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 focus:outline-hidden"
                >
                  <option value="all">كل التخصصات الطبية</option>
                  {medicalSpecialties.map((specialty) => (
                    <option key={specialty.id} value={specialty.id}>{specialty.name}</option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              onClick={toggleNearbySearch}
              disabled={isLocatingUser}
              aria-pressed={nearbyOnly}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-black transition-colors disabled:cursor-wait disabled:opacity-70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                nearbyOnly
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
              }`}
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {isLocatingUser ? 'جاري تحديد موقعك...' : nearbyOnly ? 'إيقاف القريب مني' : 'قريب مني'}
            </button>
          </div>
          {(locationMessage || nearbyOnly) && (
            <p
              role="status"
              aria-live="polite"
              className={`w-full rounded-xl px-3 py-2 text-[11px] font-semibold leading-6 ${
                locationMessage ? 'bg-amber-50 text-amber-900 border border-amber-200' : 'bg-sky-50 text-sky-900 border border-sky-100'
              }`}
            >
              {locationMessage || 'يتم ترتيب الأنشطة المسجلة بإحداثيات من الأقرب إلى الأبعد. موقعك يُستخدم داخل هذه الصفحة فقط ولا يتم حفظه.'}
            </p>
          )}
        </div>

        {/* Businesses Grid */}
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-emerald-600" />
                <h2 className="font-black text-lg text-slate-900">
                  الأنشطة والخدمات المتاحة ({filteredBusinesses.length})
                </h2>
              </div>
              {selectedSubCategory && (() => {
                const sub = getSubcategoryById(selectedSubCategory);
                if (!sub) return null;
                return (
                  <span className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1 rounded-xl text-xs font-black shadow-2xs animate-in fade-in">
                    <Tag className="w-3.5 h-3.5 text-amber-700" />
                    <span>القسم: {sub.name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedSubCategory(null)}
                      className="hover:bg-amber-200 rounded-full p-0.5 cursor-pointer ml-0.5 text-amber-800"
                      title="إلغاء التصفية بالقسم"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })()}
            </div>
            {selectedFunctionalGroupFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedFunctionalGroupFilter('all')}
                className="text-xs font-black text-emerald-700 hover:underline cursor-pointer"
              >
                إظهار كافة الـ 15 قطاعاً
              </button>
            )}
          </div>

          <div className="mx-business-grid grid grid-cols-3 gap-6">
            {paginatedBusinesses.map((biz) => {
              const group = functionalGroups.find((g) => g.id === biz.functionalGroupId);
              const isMenuOpen = activeMenuBizId === biz.id;
              const isVerifiedBiz = Boolean(biz.isVerified);
              const displayLogo = resolveBusinessLogo(biz);
              const displayCover = resolveBusinessCover(biz);
              const medicalSpecialty = medicalSpecialties.find((specialty) => specialty.id === biz.medicalSpecialtyId);

              return (
                <div
                  key={biz.id}
                  className={`bg-white rounded-3xl border shadow-xs overflow-hidden flex flex-col justify-between hover:shadow-xl transition-all group relative ${
                    isVerifiedBiz ? 'border-slate-200/90' : 'border-amber-300/80 bg-amber-50/10'
                  }`}
                >
                  {/* Three-Dots Admin Action Menu */}
                  {isAdmin && (
                    <div className="absolute top-3 left-3 z-30">
                      <button
                        onClick={() => setActiveMenuBizId(isMenuOpen ? null : biz.id)}
                        className="w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center shadow-lg backdrop-blur-xs transition-colors cursor-pointer"
                        title="خيارات إدارة النشاط"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <div className="absolute left-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-40 text-right animate-fadeIn">
                          <div className="px-3.5 py-1.5 text-[10px] font-black text-slate-400 border-b border-slate-100">
                            إدارة النشاط: {biz.name}
                          </div>
                          <button
                            onClick={() => {
                              setSmartMarketingTargetBiz(biz);
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-black text-amber-800 bg-amber-50/60 hover:bg-amber-100 flex items-center gap-2 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                            <span>توليد محتوى تسويقي وإعلان (مجاني للإدارة)</span>
                          </button>
                          <button
                            onClick={() => {
                              updateBusinessVerificationStatus(
                                biz.id,
                                isVerifiedBiz ? 'unverified' : 'verified'
                              );
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-black text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {isVerifiedBiz
                                ? 'تحويل إلى غير موثق (دليل مجاني)'
                                : 'توثيق النشاط رسمياً وتفعيل الكتالوج'}
                            </span>
                          </button>
                          <button
                            onClick={() => {
                              setQuickActionBiz(biz);
                              setQuickActionType('edit');
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5 text-blue-600" />
                            <span>تعديل بيانات النشاط</span>
                          </button>
                          <button
                            onClick={() => {
                              setQuickActionBiz(biz);
                              setQuickActionType('owner');
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <User className="w-3.5 h-3.5 text-amber-600" />
                            <span>تعيين مالك النشاط</span>
                          </button>
                          <button
                            onClick={() => {
                              setQuickActionBiz(biz);
                              setQuickActionType('commission');
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Coins className="w-3.5 h-3.5 text-emerald-600" />
                            <span>تحديد الباقة والاشتراك الشهري</span>
                          </button>
                          <button
                            onClick={() => {
                              setQuickActionBiz(biz);
                              setQuickActionType('ad');
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Megaphone className="w-3.5 h-3.5 text-purple-600" />
                            <span>وضع إعلان مميز للنشاط</span>
                          </button>
                          <button
                            onClick={() => {
                              toggleBusinessFreeze(biz.id);
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5 text-amber-600" />
                            <span>{biz.isFrozen ? 'إلغاء التجميد والتنشيط' : 'تجميد النشاط التجاري'}</span>
                          </button>
                          <button
                            onClick={() => {
                              deleteBusiness(biz.id);
                              setActiveMenuBizId(null);
                            }}
                            className="w-full px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-t border-slate-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف النشاط نهائياً</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    {/* Static or Owner-Updated Cover & Badges — Clickable to open Business */}
                    <button
                      type="button"
                      onClick={() => openBusinessStorefront(biz.id)}
                      aria-label={`فتح صفحة نشاط ${biz.name}`}
                      className="relative block w-full h-36 bg-slate-800 overflow-hidden cursor-pointer border-0 p-0 text-right focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                    >
                      <img
                        loading="lazy"
                        decoding="async"
                        src={displayCover}
                        alt={biz.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = resolveBusinessCover({
                            functionalGroupId: biz.functionalGroupId,
                          });
                        }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                      <div className="absolute top-3 right-3 flex flex-wrap items-center gap-1.5">
                        {isVerifiedBiz ? (
                          <span className="bg-emerald-600 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>موثّق</span>
                          </span>
                        ) : (
                          <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                            <ShieldAlert className="w-3 h-3" />
                            <span>دليل مجاني • غير موثق لحين التوثيق</span>
                          </span>
                        )}
                        {group && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${group.badgeColor}`}>
                            {group.shortName}
                          </span>
                        )}
                        <span className="bg-slate-900/90 text-amber-300 border border-amber-400/40 text-[10px] font-black px-2 py-0.5 rounded-full">
                          باقة المستوى {resolveBusinessSectorLevel(biz)}
                        </span>
                      </div>
                    </button>

                    {/* Static or Owner-Updated Logo & Info — Clickable to open Business */}
                    <div className="p-5 relative">
                      <button
                        type="button"
                        onClick={() => openBusinessStorefront(biz.id)}
                        aria-label={`فتح صفحة نشاط ${biz.name}`}
                        className="absolute -top-10 right-5 w-16 h-16 rounded-2xl bg-white p-1 shadow-md ring-2 ring-white overflow-hidden cursor-pointer hover:scale-105 transition-transform border-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                      >
                        <img
                          loading="lazy"
                          decoding="async"
                          src={displayLogo}
                          alt={biz.name}
                          className="w-full h-full object-cover rounded-xl bg-slate-100"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = resolveBusinessLogo({
                              functionalGroupId: biz.functionalGroupId,
                            });
                          }}
                        />
                      </button>

                      <div className="pt-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => openBusinessStorefront(biz.id)}
                            className="block max-w-full p-0 text-right font-black text-base text-slate-900 group-hover:text-emerald-700 transition-colors cursor-pointer border-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                          >
                            {biz.name}
                          </button>
                        </div>
                        {isVerifiedBiz && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-bold text-emerald-700">{biz.category}</p>
                            {medicalSpecialty && (
                              <p className="inline-flex max-w-full rounded-lg border border-sky-100 bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-800">
                                التخصص الطبي: {medicalSpecialty.name}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Unverified businesses are restricted to Name, Location, and Number until verified */}
                        {isVerifiedBiz ? (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{biz.bio}</p>
                        ) : (
                          <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-xl">
                            نشاط مدرج بالدليل المجاني (يقتصر على الاسم والموقع والرقم لحين التوثيق)
                          </p>
                        )}

                        <div className="space-y-1.5 pt-2 text-xs text-slate-600">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                            <span className="truncate font-bold">
                              {biz.governorate} • {biz.markaz} {biz.address ? `(${biz.address})` : ''}
                            </span>
                          </div>
                          {nearbyOnly && typeof biz.distanceKm === 'number' && (
                            <div className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-black text-sky-800">
                              يبعد عنك {formatDistanceFromUser(biz.distanceKm)}
                            </div>
                          )}
                          {(biz.phone || biz.ownerWhatsApp) ? (
                            <div className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                              <span dir="ltr" className="font-mono font-bold">
                                {biz.phone || biz.ownerWhatsApp}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-slate-500">
                              <Mail className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
                              <span className="font-bold text-[11px] text-indigo-700">
                                تواصل مباشر عبر المنصة (الرقم يُضاف من الإدارة)
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Clean Organized Custom/Social Buttons (Strictly Button Name Only) */}
                        {isVerifiedBiz &&
                          ((biz.customLinks && biz.customLinks.length > 0) ||
                            (biz.socialLinks && biz.socialLinks.length > 0)) && (
                            <div className="flex flex-wrap gap-1.5 pt-2">
                              {biz.customLinks?.map((link, idx) => {
                                const href =
                                  link.type === 'whatsapp'
                                    ? `https://wa.me/${link.url.replace(/[^\d]/g, '')}`
                                    : link.type === 'phone'
                                    ? `tel:${link.url}`
                                    : link.url;
                                const cleanLabel =
                                  link.label.replace(/[:：]?\s*(\+?\d[\d\s-]{6,}|\S+@\S+\.\S+)/g, '').trim() ||
                                  (link.type === 'whatsapp'
                                    ? 'واتساب'
                                    : link.type === 'phone'
                                    ? 'اتصال'
                                    : 'رابط');
                                return (
                                  <a
                                    key={`cl_${idx}`}
                                    href={href}
                                    target={link.type === 'phone' ? '_self' : '_blank'}
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[10px] font-black bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 px-2.5 py-1 rounded-lg transition-colors"
                                  >
                                    {link.type === 'whatsapp' ? (
                                      <MessageCircle className="w-3 h-3 text-emerald-600" />
                                    ) : link.type === 'phone' ? (
                                      <Phone className="w-3 h-3 text-blue-600" />
                                    ) : (
                                      <Globe className="w-3 h-3 text-indigo-600" />
                                    )}
                                    <span>{cleanLabel}</span>
                                  </a>
                                );
                              })}
                              {biz.socialLinks?.map((slink, idx) => (
                                <a
                                  key={`sl_${idx}`}
                                  href={slink.url.startsWith('http') ? slink.url : `https://${slink.url}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] font-black bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-lg transition-colors"
                                >
                                  <Globe className="w-3 h-3 text-indigo-600" />
                                  <span>{slink.name}</span>
                                </a>
                              ))}
                            </div>
                          )}
                      </div>
                    </div>
                  </div>

                  {/* Organized Footer Actions Grid (Strictly Button Name Only — No Raw Numbers) */}
                  <div className="p-4 pt-0 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openBusinessStorefront(biz.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">عرض النشاط</span>
                      </button>

                      {biz.ownerWhatsApp ? (
                        <a
                          href={`https://wa.me/${biz.ownerWhatsApp.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                            `مرحباً ${biz.name}، تواصلت معكم عبر دليل منصة MantiqatiX`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">واتساب</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openMemberMessagingForTarget('business', biz.id)}
                          className="bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 border border-slate-200 font-black text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          title="مراسلة النشاط عبر المنصة لحين إضافة رقم التواصل من الإدارة"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="truncate">مراسلة النشاط</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => openMemberMessagingForTarget('business', biz.id)}
                        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 font-black text-[11px] py-2 px-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        title="صفحة استقبال رسائل الأعضاء للنشاط"
                      >
                        <Mail className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate">رسائل الأعضاء</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openSectorDevelopmentStudio(biz.functionalGroupId, biz)}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-black text-[11px] py-2 px-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        title="باقات القطاع (3 مستويات) والأدوات المتخصصة للنشاط"
                      >
                        <Layers className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                        <span className="truncate">باقات القطاع</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSmartMarketingTargetBiz(biz)}
                        className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-black text-[11px] py-2 px-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        title="نظام التسويق الذكي وتوليد إعلان ممول مربع"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="truncate">تسويق ذكي</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredBusinesses.length === 0 && (
            <section
              role="status"
              aria-live="polite"
              className="mx-directory-empty-state rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <Search className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-black text-slate-900">
                {nearbyOnly ? 'لا توجد أنشطة قريبة بإحداثيات مسجلة' : 'لا توجد نتائج مطابقة لبحثك'}
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-7 text-slate-500">
                {nearbyOnly
                  ? 'لا تتوفر حالياً أنشطة ذات إحداثيات يمكن ترتيبها بالقرب منك. يمكنك إيقاف خيار قريب مني أو اختيار محافظة.'
                  : 'جرّب تغيير كلمة البحث أو المحافظة أو التخصص، أو امسح عوامل التصفية لعرض الأنشطة المتاحة في الدليل.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGovFilter('all');
                  setSelectedFunctionalGroupFilter('all');
                  setVerificationFilter('all');
                  setSelectedSubCategory(null);
                  setSelectedMedicalSpecialtyFilter('all');
                  setNearbyOnly(false);
                  setUserLocation(null);
                  setLocationMessage(null);
                  setVisibleCount(20);
                }}
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-black text-white transition-colors hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                مسح البحث وعوامل التصفية
              </button>
            </section>
          )}

          {filteredBusinesses.length > 0 && (
            <p className="text-center text-xs font-semibold text-slate-500" aria-live="polite">
              يتم عرض {paginatedBusinesses.length} من أصل {filteredBusinesses.length} نشاط وخدمة
            </p>
          )}

          {filteredBusinesses.length > visibleCount && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                data-testid="directory-load-more-businesses-btn"
                onClick={() => setVisibleCount((prev) => prev + 20)}
                className="px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-lg cursor-pointer transition-all flex items-center gap-2 border border-emerald-500/40"
              >
                <span>
                  عرض المزيد من الأنشطة والخدمات (+20 سجل • متبقي {filteredBusinesses.length - visibleCount} من أصل{' '}
                  {filteredBusinesses.length})
                </span>
              </button>
            </div>
          )}
        </div>
          </div>

          {/* LEFT COLUMN: Full-Height Vertical Column of Non-Competing Sponsored Ads (بالشمال من تحت مساحة الـ Cover) */}
          <NonCompetingSponsoredAdsStrip
            excludeFunctionalGroupId={
              selectedFunctionalGroupFilter !== 'all'
                ? (selectedFunctionalGroupFilter as FunctionalGroupId)
                : null
            }
            pageLabel="الشاشة الرئيسية والدليل الشامل"
            limit={8}
            selectedGovernorate={selectedGovFilter}
            regionalCoverAds={activeCoverSlides.map((slide, idx) => ({
              id: `dir_cov_${idx}`,
              image: slide.image,
              badge: slide.badge,
              title: slide.title,
              subtitle: slide.subtitle,
              governorates: slide.governorates,
              businessId: businesses.find(
                (b) => slide.title.includes(b.name) || slide.badge.includes(b.name)
              )?.id,
            }))}
          />
        </div>
      </div>

      <AdminQuickActionModal
        business={quickActionBiz}
        initialAction={quickActionType}
        onClose={() => setQuickActionBiz(null)}
      />
    </div>
  );
};

