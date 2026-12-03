import React, { useEffect, useMemo, useState } from 'react';
import { Business, Product } from '../../types';
import { resolveProductImage } from '../../utils/rules';
import {
  buildProductSharePayload,
  computeDiscountPercent,
  getProductStockStatus,
  isProductOrderable,
  resolveEffectiveProductPrice,
} from '../../utils/catalogEngine';
import {
  X,
  Plus,
  Minus,
  ShoppingBag,
  Check,
  Clock,
  Share2,
  MessageCircle,
  AlertCircle,
  CheckCircle2,
  Ban,
  Package,
} from 'lucide-react';

interface ProductDetailModalProps {
  product: Product | null;
  business: Business | null;
  currency: string;
  isFrozen: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  business,
  currency,
  isFrozen,
  onClose,
  onAddToCart,
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  const variants = useMemo(
    () => (product?.variants || []).filter((v) => v.isAvailable !== false),
    [product]
  );

  const gallery = useMemo(() => {
    if (!product) return [];
    const primary = resolveProductImage(product, business?.functionalGroupId);
    const extras = (product.galleryImages || []).filter(
      (u) => typeof u === 'string' && u.trim() && u !== primary
    );
    return [primary, ...extras];
  }, [product, business?.functionalGroupId]);

  useEffect(() => {
    if (!product) return;
    setSelectedImageIdx(0);
    setSelectedVariantId(variants.length > 0 ? variants[0].id : null);
    setQuantity(1);
    setAddedFeedback(false);
    setCopiedFeedback(false);
  }, [product?.id, variants]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || null;
  const effectivePrice = resolveEffectiveProductPrice(product, selectedVariant?.id);
  const comparePrice =
    product.comparePrice && product.comparePrice > product.price
      ? Math.max(0, Math.round((product.comparePrice + (selectedVariant?.priceDelta || 0)) * 100) / 100)
      : undefined;
  const discountPercent = computeDiscountPercent({
    price: effectivePrice,
    comparePrice,
  });

  const stockStatus = getProductStockStatus(product);
  const maxOrderableQty =
    typeof product.stockQuantity === 'number' && product.stockQuantity > 0
      ? Math.min(99, product.stockQuantity)
      : 99;
  const canOrder = !isFrozen && isProductOrderable(product, quantity);

  const cleanOwnerPhone = (business?.ownerWhatsApp || business?.phone || '').replace(/[^\d]/g, '');
  const sharePayload = buildProductSharePayload({
    product,
    businessName: business?.name || 'MantiqatiX',
    businessSlug: business?.slug,
    currency,
    originUrl: typeof window !== 'undefined' ? window.location.origin : '',
    selectedVariantLabel: selectedVariant?.label,
    effectivePrice,
  });

  const directWhatsAppUrl = cleanOwnerPhone
    ? `https://wa.me/${cleanOwnerPhone}?text=${encodeURIComponent(
        `مرحباً ${business?.name || ''}، أرغب في طلب:\n• ${product.name}${
          selectedVariant ? ` (${selectedVariant.label})` : ''
        }\n• الكمية: ${quantity}\n• السعر الإجمالي: ${(effectivePrice * quantity).toLocaleString(
          'ar-EG'
        )} ${currency}`
      )}`
    : null;

  const handleConfirmAdd = () => {
    if (!canOrder) return;
    const itemToAdd: Product = selectedVariant
      ? {
          ...product,
          id: `${product.id}__${selectedVariant.id}`,
          name: `${product.name} — ${selectedVariant.label}`,
          price: effectivePrice,
          comparePrice,
        }
      : {
          ...product,
          price: effectivePrice,
        };
    onAddToCart(itemToAdd, quantity);
    setAddedFeedback(true);
    onClose();
  };

  const handleCopyShareLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(sharePayload.shareText);
        setCopiedFeedback(true);
        setTimeout(() => setCopiedFeedback(false), 2000);
      }
    } catch {
      // ignore clipboard permission fallback
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تفاصيل ${product.name}`}
      data-testid="product-detail-modal"
      className="mx-modal-overlay fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mx-modal-panel bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold min-w-0">
            <span className="truncate">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{product.type === 'service' ? 'خدمة' : 'منتج'}</span>
            {product.sku && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-400">SKU: {product.sku}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              aria-label="نسخ رابط المنتج"
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">تم نسخ الرابط</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>مشاركة الصنف</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق نافذة تفاصيل المنتج"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Contiguous 2-Column Purchase Module */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
          {/* Gallery Column */}
          <div className="space-y-3">
            <div className="relative aspect-4/3 w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80">
              <img
                src={gallery[selectedImageIdx] || resolveProductImage(product, business?.functionalGroupId)}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = resolveProductImage(
                    null,
                    business?.functionalGroupId
                  );
                }}
              />
              {discountPercent > 0 && (
                <span className="absolute top-3 right-3 bg-rose-600 text-white text-xs font-extrabold px-2.5 py-1 rounded-lg shadow-sm tabular-nums">
                  وفر {discountPercent}%
                </span>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    aria-label={`عرض الصورة رقم ${idx + 1}`}
                    onClick={() => setSelectedImageIdx(idx)}
                    className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                      selectedImageIdx === idx
                        ? 'border-emerald-600 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} - ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Purchase & Specification Column */}
          <div className="flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-black text-slate-900 leading-snug">
                  {product.name}
                </h2>
                {business?.name && (
                  <p className="text-xs font-semibold text-slate-500 mt-1">
                    مقدم من {business.name}
                  </p>
                )}
              </div>

              {/* Price Baseline */}
              <div className="flex items-baseline gap-3 pt-1">
                <div className="flex items-baseline gap-1.5">
                  <span
                    data-testid="pdp-effective-price"
                    className="text-3xl font-black text-slate-900 tabular-nums"
                  >
                    {effectivePrice.toLocaleString('ar-EG')}
                  </span>
                  <span className="text-sm font-bold text-slate-600">{currency}</span>
                  {product.unit && (
                    <span className="text-xs font-semibold text-slate-400">
                      / {product.unit}
                    </span>
                  )}
                </div>
                {comparePrice && comparePrice > effectivePrice && (
                  <span className="text-sm text-slate-400 line-through tabular-nums">
                    {comparePrice.toLocaleString('ar-EG')} {currency}
                  </span>
                )}
              </div>

              {/* Stock & Prep Time Metadata (Explicit Icon + Label, never color-only) */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs py-2.5 border-y border-slate-100">
                {stockStatus === 'out_of_stock' ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>غير متاح حالياً بالمخزون</span>
                  </span>
                ) : stockStatus === 'low_stock' ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-700 tabular-nums">
                    <Package className="w-4 h-4 shrink-0" />
                    <span>مخزون محدود: متبقي {product.stockQuantity} فقط</span>
                  </span>
                ) : stockStatus === 'in_stock' ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 tabular-nums">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>متوفر بالمخزون ({product.stockQuantity} متاح)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>متاح للطلب الفوري</span>
                  </span>
                )}

                {product.preparationTime && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>التجهيز: {product.preparationTime}</span>
                  </span>
                )}
              </div>

              {/* Description */}
              <p className="text-sm text-slate-600 leading-relaxed">
                {product.description || 'صنف أصلي معتمد متاح للطلب المباشر عبر كتالوج MantiqatiX.'}
              </p>

              {/* Variants Selector */}
              {variants.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-slate-800">
                    اختر الحجم أو الباقة المناسبة:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((variant) => {
                      const active = selectedVariant?.id === variant.id;
                      const variantPrice = resolveEffectiveProductPrice(product, variant.id);
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer tabular-nums ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-400'
                          }`}
                        >
                          <span>{variant.label}</span>
                          {variant.priceDelta !== 0 && (
                            <span className={`mr-1.5 text-[11px] ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                              ({variantPrice.toLocaleString('ar-EG')} {currency})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Purchase Controls */}
            <div className="space-y-3 pt-4 border-t border-slate-100">
              {isFrozen ? (
                <div className="w-full py-3 px-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-center gap-2">
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>هذا النشاط مجمد مؤقتاً ولا يستقبل طلبات جديدة حالياً</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    {/* Quantity Stepper */}
                    <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50 overflow-hidden">
                      <button
                        type="button"
                        aria-label="زيادة الكمية"
                        disabled={!canOrder || quantity >= maxOrderableQty}
                        onClick={() => setQuantity((q) => Math.min(maxOrderableQty, q + 1))}
                        className="w-10 h-11 flex items-center justify-center text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <span
                        data-testid="pdp-quantity-value"
                        className="w-10 text-center text-sm font-black text-slate-900 tabular-nums"
                      >
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="إنقاص الكمية"
                        disabled={quantity <= 1}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-10 h-11 flex items-center justify-center text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Primary Add to Cart CTA */}
                    <button
                      type="button"
                      data-testid="pdp-add-to-cart-btn"
                      disabled={!canOrder}
                      onClick={handleConfirmAdd}
                      className={`flex-1 h-11 px-5 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer tabular-nums ${
                        !canOrder
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          : addedFeedback
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                      }`}
                    >
                      {!canOrder ? (
                        <span>غير متاح للطلب</span>
                      ) : addedFeedback ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>تمت الإضافة للسلة!</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-4 h-4" />
                          <span>
                            أضف للسلة — {(effectivePrice * quantity).toLocaleString('ar-EG')} {currency}
                          </span>
                        </>
                      )}
                    </button>
                  </div>

                  {directWhatsAppUrl && canOrder && (
                    <a
                      href={directWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-emerald-600" />
                      <span>اطلب هذا الصنف مباشرة عبر واتساب</span>
                    </a>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
