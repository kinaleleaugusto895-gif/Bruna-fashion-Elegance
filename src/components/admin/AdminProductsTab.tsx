import React, { useRef, useState } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_IMAGES } from '../../lib/constants';
import { formatKz, slugify, variantKey } from '../../lib/format';
import { ADMIN_EMAIL } from '../../lib/firebase';
import { prepareImageForUpload } from '../../lib/imageUpload';
import {
  deleteProductApi,
  saveProductApi,
  syncProductToFirestoreApi,
  toggleProductPublishedApi,
  uploadProductImageApi,
} from '../../services/apiClient';
import { Category, Product, ProductColor } from '../../types/store';

interface AdminProductsTabProps {
  adminToken: string;
  products: Product[];
  categories: Category[];
  onChanged: () => Promise<void>;
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const STUDIO_SAMPLES = [
  { label: 'Vestido Preto', url: BRAND_IMAGES.vestidoElegante },
  { label: 'Conjunto Ameixa', url: BRAND_IMAGES.conjuntoFashion },
  { label: 'Blusa Creme', url: BRAND_IMAGES.blusaPremium },
  { label: 'Calça Marfim', url: BRAND_IMAGES.calcaElegante },
  { label: 'Sinal Boutique', url: BRAND_IMAGES.boutiqueSign },
  { label: 'Lounge Boutique', url: BRAND_IMAGES.boutiqueLounge },
];

export const AdminProductsTab: React.FC<AdminProductsTabProps> = ({
  adminToken,
  products,
  categories,
  onChanged,
  notify,
}) => {
  const { user, signInWithGoogle } = useStore();
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [sizesText, setSizesText] = useState('S, M, L, XL');
  const [colors, setColors] = useState<ProductColor[]>([{ name: 'Preto', hex: '#141210' }]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#D4AF6A');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [variantStocks, setVariantStocks] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [connectingSync, setConnectingSync] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const globalSyncActive = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  const handleEnableGlobalSync = async () => {
    setConnectingSync(true);
    try {
      await signInWithGoogle();
      await onChanged();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Não foi possível ligar a conta Google administradora.',
        'error',
      );
    } finally {
      setConnectingSync(false);
    }
  };

  const handleSyncCatalogGlobal = async () => {
    setSyncingAll(true);
    let synced = 0;
    let skipped = 0;
    try {
      for (const p of products) {
        try {
          await syncProductToFirestoreApi(p);
          synced += 1;
        } catch {
          skipped += 1;
        }
      }
      await onChanged();
      if (synced > 0 && skipped === 0) {
        notify(`${synced} produto(s) sincronizado(s) com todos os links da loja.`, 'success');
      } else if (synced > 0) {
        notify(
          `${synced} sincronizado(s). ${skipped} ignorado(s) por tamanho de imagem ou validação.`,
          'info',
        );
      } else {
        notify('Não foi possível sincronizar os produtos. Confirme a conta Google administradora.', 'error');
      }
    } finally {
      setSyncingAll(false);
    }
  };

  const openCreate = () => {
    const firstCat = categories[0];
    setEditing({
      name: '',
      reference: `BF-${Math.floor(100 + Math.random() * 900)}`,
      description: '',
      categoryId: firstCat?.id || '',
      categoryName: firstCat?.name || '',
      price: 0,
      promoPrice: null,
      images: [],
      published: true,
      featured: false,
      isNew: true,
      lowStockThreshold: 4,
      soldCount: 0,
      stock: 0,
    });
    setSizesText('S, M, L, XL');
    setColors([{ name: 'Preto', hex: '#141210' }]);
    setVariantStocks({});
    setNewImageUrl('');
  };

  const openEdit = (p: Product) => {
    setEditing({ ...p });
    setSizesText((p.sizes || []).join(', '));
    setColors(p.colors?.length ? [...p.colors] : [{ name: 'Preto', hex: '#141210' }]);
    setVariantStocks({ ...(p.variantStocks || {}) });
    setNewImageUrl('');
  };

  const parsedSizes = sizesText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 15);

  const addColor = () => {
    const name = newColorName.trim();
    if (!name) return;
    if (colors.some((c) => c.name.toLowerCase() === name.toLowerCase())) return;
    setColors((prev) => [...prev, { name, hex: newColorHex }].slice(0, 15));
    setNewColorName('');
  };

  const removeColor = (name: string) => {
    setColors((prev) => prev.filter((c) => c.name !== name));
  };

  const addImage = (url: string) => {
    const cleaned = url.trim();
    if (!cleaned || !editing) return;
    const imgs = [...(editing.images || [])];
    if (imgs.length >= 8) {
      notify('Máximo de 8 fotografias por produto.', 'error');
      return;
    }
    if (!imgs.includes(cleaned)) imgs.push(cleaned);
    setEditing({ ...editing, images: imgs });
    setNewImageUrl('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (selectedFiles.length === 0 || !editing) return;

    const currentCount = (editing.images || []).length;
    const remainingSlots = 8 - currentCount;
    if (remainingSlots <= 0) {
      notify('Máximo de 8 fotografias por produto.', 'error');
      return;
    }

    const filesToProcess = selectedFiles.slice(0, remainingSlots);
    const skippedForLimit = selectedFiles.length - filesToProcess.length;

    setUploading(true);
    let addedCount = 0;
    let lastError = '';
    try {
      for (const file of filesToProcess) {
        try {
          const dataUrl = await prepareImageForUpload(file);
          const res = await uploadProductImageApi(adminToken, dataUrl);
          if (res?.url) {
            setEditing((prev) => {
              if (!prev) return prev;
              const existing = prev.images || [];
              if (existing.length >= 8 || existing.includes(res.url)) return prev;
              return { ...prev, images: [...existing, res.url] };
            });
            addedCount += 1;
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'Erro ao carregar fotografia.';
        }
      }

      if (addedCount > 0 && !lastError && skippedForLimit === 0) {
        notify(
          addedCount === 1
            ? 'Fotografia carregada com sucesso.'
            : `${addedCount} fotografias carregadas com sucesso.`,
          'success',
        );
      } else if (addedCount > 0) {
        const extra =
          skippedForLimit > 0
            ? ` ${skippedForLimit} ignorada(s) pelo limite de 8 fotos.`
            : '';
        const errNote = lastError ? ` (${lastError})` : '';
        notify(`${addedCount} fotografia(s) carregada(s).${extra}${errNote}`, 'info');
      } else {
        notify(lastError || 'Erro ao carregar fotografia.', 'error');
      }
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (idx: number) => {
    if (!editing) return;
    const imgs = (editing.images || []).filter((_, i) => i !== idx);
    setEditing({ ...editing, images: imgs });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name || editing.name.trim().length < 2) {
      notify('Indique o nome do produto.', 'error');
      return;
    }
    if (!editing.categoryId) {
      notify('Selecione uma categoria (ou crie uma primeiro).', 'error');
      return;
    }
    const chosenCat = categories.find((c) => c.id === editing.categoryId);
    const activeSizes = parsedSizes.length > 0 ? parsedSizes : ['Único'];
    const activeColors = colors.length > 0 ? colors : [{ name: 'Padrão', hex: '#D4AF6A' }];

    const finalVariants: Record<string, number> = {};
    let totalStock = 0;
    for (const s of activeSizes) {
      for (const c of activeColors) {
        const key = variantKey(s, c.name);
        const qty = Math.max(0, Math.round(Number(variantStocks[key] ?? 0)));
        finalVariants[key] = qty;
        totalStock += qty;
      }
    }

    setSaving(true);
    try {
      const saved = await saveProductApi(adminToken, {
        id: editing.id,
        name: editing.name.trim(),
        slug: slugify(editing.name),
        reference: (editing.reference || 'BF-001').trim().toUpperCase(),
        description: (editing.description || '').trim(),
        categoryId: editing.categoryId,
        categoryName: chosenCat?.name || editing.categoryName || 'Coleção',
        price: Math.max(0, Math.round(Number(editing.price) || 0)),
        promoPrice:
          editing.promoPrice && Number(editing.promoPrice) > 0
            ? Math.round(Number(editing.promoPrice))
            : null,
        images: editing.images || [],
        sizes: activeSizes,
        colors: activeColors,
        variantStocks: finalVariants,
        stock: totalStock,
        lowStockThreshold: Math.max(0, Math.round(Number(editing.lowStockThreshold ?? 4))),
        published: Boolean(editing.published),
        featured: Boolean(editing.featured),
        isNew: Boolean(editing.isNew),
        soldCount: editing.soldCount || 0,
      });
      await onChanged();
      setEditing(null);
      if (saved.syncedGlobal) {
        notify(
          editing.published
            ? 'Produto publicado e atualizado em todos os links da loja.'
            : 'Produto guardado e sincronizado em todos os links.',
          'success',
        );
      } else {
        notify(
          editing.published
            ? 'Guardado neste ambiente. Ative a sincronização global acima para atualizar todos os links.'
            : 'Produto guardado como oculto neste ambiente.',
          'info',
        );
      }
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Erro ao guardar produto. Verifique os campos e o preço promocional.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePub = async (p: Product) => {
    setTogglingId(p.id);
    const nextPublished = !p.published;
    try {
      const updated = await toggleProductPublishedApi(adminToken, p.id, nextPublished, p);
      await onChanged();
      if (updated.syncedGlobal) {
        notify(
          nextPublished
            ? `"${p.name}" publicado em todos os links da loja.`
            : `"${p.name}" ocultado em todos os links da loja.`,
          'success',
        );
      } else {
        notify(
          nextPublished
            ? `"${p.name}" publicado neste ambiente. Ative a sincronização global para todos os links.`
            : `"${p.name}" ocultado neste ambiente.`,
          'info',
        );
      }
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Não foi possível alterar o estado de publicação.',
        'error',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Eliminar definitivamente "${p.name}"?`)) return;
    try {
      await deleteProductApi(adminToken, p.id);
      await onChanged();
      notify('Produto eliminado.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível eliminar o produto.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl text-[#F5EFE6]">Gestão de Produtos</h2>
          <p className="text-xs text-[#C8BDA9] tabular-nums">
            {products.length} produto(s) no catálogo ·{' '}
            {products.filter((p) => p.published).length} publicado(s)
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="gold-btn-gradient px-5 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      {/* Global cross-link Firestore sync bar */}
      <div
        className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
          globalSyncActive
            ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
            : 'bg-[#120F0C] border-[#D4AF6A]/40 text-[#E7CB8F]'
        }`}
      >
        <div className="flex items-center gap-2">
          <Cloud className="w-4 h-4 shrink-0" />
          <span>
            {globalSyncActive
              ? 'Sincronização global ativa — ao publicar, o produto aparece imediatamente em todos os links.'
              : `Para atualizar todos os links e dispositivos ao publicar, ligue a conta Google administradora (${ADMIN_EMAIL}).`}
          </span>
        </div>
        {globalSyncActive ? (
          <button
            type="button"
            disabled={syncingAll}
            onClick={handleSyncCatalogGlobal}
            className="px-3.5 py-1.5 rounded-full border border-emerald-400/45 text-[11px] font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-500/15 cursor-pointer disabled:opacity-50"
          >
            {syncingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {syncingAll ? 'A sincronizar...' : 'Sincronizar Tudo'}
          </button>
        ) : (
          <button
            type="button"
            disabled={connectingSync}
            onClick={handleEnableGlobalSync}
            className="gold-btn-gradient px-4 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {connectingSync && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {connectingSync ? 'A ligar...' : 'Ativar Sincronização Global'}
          </button>
        )}
      </div>

      {/* Product Editor Panel */}
      {editing && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/45 p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="font-display text-2xl text-[#E7CB8F]">
              {editing.id ? 'Editar Produto' : 'Novo Produto'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1.5 text-[#C8BDA9] hover:text-white cursor-pointer"
              aria-label="Fechar editor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs text-[#C8BDA9] mb-1">Nome do produto *</label>
              <input
                type="text"
                required
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Referência *</label>
              <input
                type="text"
                required
                value={editing.reference || ''}
                onChange={(e) => setEditing({ ...editing, reference: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Categoria *</label>
              <select
                required
                value={editing.categoryId || ''}
                onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
              >
                <option value="">Selecionar...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Preço (Kz) *</label>
              <input
                type="number"
                required
                min={0}
                value={editing.price ?? 0}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Preço promocional (Kz opcional)</label>
              <input
                type="number"
                min={0}
                value={editing.promoPrice ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    promoPrice: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                placeholder="Deixar vazio se sem promoção"
                className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] tabular-nums"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs text-[#C8BDA9] mb-1">Descrição</label>
              <textarea
                rows={3}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full p-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>

          {/* Images: Device upload + URL + studio samples */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <label className="block text-xs text-[#E7CB8F] font-semibold">
              Fotografias ({(editing.images || []).length}/8)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={handleFileUpload}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="px-4 h-9 rounded-lg gold-btn-gradient text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                {uploading ? 'A carregar...' : 'Carregar Foto do Dispositivo'}
              </button>
              <input
                type="text"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="Ou cole o URL (https://...)"
                className="flex-1 min-w-[200px] h-9 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-xs text-[#F5EFE6]"
              />
              <button
                type="button"
                onClick={() => addImage(newImageUrl)}
                className="px-4 h-9 rounded-lg border border-[#D4AF6A]/40 text-xs text-[#E7CB8F] hover:bg-white/5 cursor-pointer"
              >
                Adicionar URL
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#C8BDA9]">
              <span>Fotos do estúdio:</span>
              {STUDIO_SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => addImage(s.url)}
                  className="px-2.5 py-1 rounded border border-white/15 hover:border-[#D4AF6A] cursor-pointer"
                >
                  + {s.label}
                </button>
              ))}
            </div>
            {(editing.images || []).length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {(editing.images || []).map((img, i) => (
                  <div key={i} className="relative w-16 h-20 rounded-lg overflow-hidden border border-[#D4AF6A]/30">
                    <img src={img} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remover foto"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sizes & Colors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-white/10">
            <div>
              <label className="block text-xs text-[#E7CB8F] font-semibold mb-1.5">
                Tamanhos (separados por vírgula)
              </label>
              <input
                type="text"
                value={sizesText}
                onChange={(e) => setSizesText(e.target.value)}
                placeholder="S, M, L, XL ou 36, 38, 40"
                className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#E7CB8F] font-semibold">Cores disponíveis</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Nome da cor"
                  className="flex-1 h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-xs text-[#F5EFE6]"
                />
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="w-10 h-10 rounded bg-transparent border border-[#D4AF6A]/25 cursor-pointer"
                  aria-label="Escolher cor"
                />
                <button
                  type="button"
                  onClick={addColor}
                  className="px-3.5 h-10 rounded-lg border border-[#D4AF6A]/40 text-xs text-[#E7CB8F] cursor-pointer"
                >
                  + Cor
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {colors.map((c) => (
                  <span
                    key={c.name}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#080706] border border-white/15 text-xs"
                  >
                    <span className="w-3 h-3 rounded-full border border-white/30" style={{ backgroundColor: c.hex }} />
                    {c.name}
                    <button
                      type="button"
                      onClick={() => removeColor(c.name)}
                      className="text-[#C8BDA9]/70 hover:text-[#F09BBF] cursor-pointer"
                      aria-label={`Remover ${c.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Stock Matrix */}
          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs text-[#E7CB8F] font-semibold">
                Stock por Tamanho e Cor
              </label>
              <div className="flex items-center gap-2 text-xs text-[#C8BDA9]">
                <span>Alerta stock baixo ≤</span>
                <input
                  type="number"
                  min={0}
                  value={editing.lowStockThreshold ?? 4}
                  onChange={(e) =>
                    setEditing({ ...editing, lowStockThreshold: Number(e.target.value) })
                  }
                  className="w-16 h-8 px-2 rounded bg-[#080706] border border-[#D4AF6A]/25 text-[#F5EFE6] tabular-nums"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-[#C8BDA9] border-b border-white/10">
                    <th className="text-left py-2 pr-3">Tamanho / Cor</th>
                    {colors.map((c) => (
                      <th key={c.name} className="text-left py-2 px-2">
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(parsedSizes.length ? parsedSizes : ['Único']).map((size) => (
                    <tr key={size} className="border-b border-white/[0.05]">
                      <td className="py-2 pr-3 font-medium text-[#F5EFE6]">{size}</td>
                      {colors.map((c) => {
                        const key = variantKey(size, c.name);
                        return (
                          <td key={key} className="py-1.5 px-2">
                            <input
                              type="number"
                              min={0}
                              value={variantStocks[key] ?? 0}
                              onChange={(e) =>
                                setVariantStocks((prev) => ({
                                  ...prev,
                                  [key]: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              className="w-20 h-8 px-2 rounded bg-[#080706] border border-[#D4AF6A]/25 text-[#F5EFE6] tabular-nums"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Flags */}
          <div className="flex flex-wrap gap-6 pt-2 border-t border-white/10 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.published)}
                onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
                className="accent-[#D4AF6A]"
              />
              Publicado na loja
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.featured)}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                className="accent-[#D4AF6A]"
              />
              Destaque na página inicial
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.isNew)}
                onChange={(e) => setEditing({ ...editing, isNew: e.target.checked })}
                className="accent-[#D4AF6A]"
              />
              Etiqueta &quot;Novo&quot;
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-5 py-2 rounded-full border border-white/20 text-xs text-[#C8BDA9] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="gold-btn-gradient px-6 py-2 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'A guardar...' : editing.published ? 'Guardar & Publicar' : 'Guardar Produto'}
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[#D4AF6A]/20 bg-[#120F0C]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/10 text-xs text-[#C8BDA9]">
              <th className="text-left p-3.5">Produto</th>
              <th className="text-left p-3.5">Categoria</th>
              <th className="text-left p-3.5">Preço</th>
              <th className="text-left p-3.5">Stock</th>
              <th className="text-left p-3.5">Publicação</th>
              <th className="text-right p-3.5">Ações</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const hasPromo =
                typeof p.promoPrice === 'number' && p.promoPrice > 0 && p.promoPrice < p.price;
              const isToggling = togglingId === p.id;
              return (
                <tr key={p.id} className="border-b border-white/[0.06] hover:bg-white/[0.02]">
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-12 rounded bg-[#1A1510] overflow-hidden shrink-0">
                        {p.images[0] && (
                          <img src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                        )}
                      </div>
                      <div>
                        <div className="font-medium text-[#F5EFE6]">{p.name}</div>
                        <div className="text-xs text-[#C8BDA9] tabular-nums">{p.reference}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 text-xs text-[#C8BDA9]">{p.categoryName}</td>
                  <td className="p-3.5 tabular-nums text-xs">
                    {hasPromo ? (
                      <div>
                        <span className="text-[#E7CB8F] font-semibold">{formatKz(p.promoPrice!)}</span>
                        <span className="block text-[#C8BDA9]/60 line-through">{formatKz(p.price)}</span>
                      </div>
                    ) : (
                      <span className="text-[#F5EFE6]">{formatKz(p.price)}</span>
                    )}
                  </td>
                  <td className="p-3.5 tabular-nums text-xs">
                    <span
                      className={
                        p.stock === 0
                          ? 'text-[#F09BBF] font-semibold'
                          : p.stock <= p.lowStockThreshold
                            ? 'text-amber-300 font-semibold'
                            : 'text-emerald-300'
                      }
                    >
                      {p.stock} un.
                    </span>
                  </td>
                  <td className="p-3.5 text-xs">
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => handleTogglePub(p)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        p.published
                          ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                          : 'border-[#D4AF6A]/45 bg-[#D4AF6A]/10 text-[#E7CB8F] hover:bg-[#D4AF6A]/20'
                      }`}
                    >
                      {isToggling ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : p.published ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                      {p.published ? 'Publicado' : 'Publicar'}
                    </button>
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-2 rounded hover:bg-white/10 text-[#E7CB8F] cursor-pointer"
                        title="Editar"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="p-2 rounded hover:bg-white/10 text-[#C8BDA9] hover:text-[#F09BBF] cursor-pointer"
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && (
              <tr>
                <td colSpan={6} className="p-10 text-center text-sm text-[#C8BDA9]">
                  Ainda não existem produtos cadastrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
