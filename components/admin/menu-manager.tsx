'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '@/lib/admin/client';
import { formatMoney, toMajor } from '@/lib/money';
import { cdnImage, IMG } from '@/lib/images';
import { cn } from '@/lib/utils';
import { Badge, VegMark } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Icon } from '@/components/ui/icon';
import { Input, Select, Textarea, Toggle } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { ImageField } from './image-field';

type Category = {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
};

type Item = {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isVeg: boolean;
  tags: string[];
  isAvailable: boolean;
  sortOrder: number;
};

const TAG_OPTIONS = ['Bestseller', 'Spicy', 'New', 'Chef special', 'Jain'];

const blankItem = (categoryId: string): ItemForm => ({
  id: null,
  categoryId,
  name: '',
  description: '',
  price: '',
  imageUrl: '',
  isVeg: true,
  tags: [],
  isAvailable: true,
  sortOrder: 0,
});

type ItemForm = {
  id: string | null;
  categoryId: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  isVeg: boolean;
  tags: string[];
  isAvailable: boolean;
  sortOrder: number;
};

export function MenuManager({ currency }: { currency: string }) {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);

  const [catForm, setCatForm] = useState<{
    id: string | null;
    name: string;
    isActive: boolean;
    /*
     * Carried through the form because the update sends the whole record.
     * This used to be computed at save time as `categories.length`, for new
     * and edited categories alike, so correcting a typo in "Starters" wrote
     * sortOrder 7 over its 0 and dropped it to the bottom of the guest's menu
     * - the one place the owner was not looking.
     */
    sortOrder: number;
  } | null>(null);
  const [itemForm, setItemForm] = useState<ItemForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const apply = (rows: Category[]) => {
        setCategories(rows);
        setSelected((cur) => cur ?? rows[0]?.id ?? null);
      };
      apply(await api.list<Category>('categories', undefined, apply));
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }, [toast]);

  const loadItems = useCallback(
    async (categoryId: string) => {
      // Only spin when there is nothing to show; otherwise the previous rows
      // stay up and are replaced when the fresh ones arrive.
      setLoadingItems(!api.hasCached('items', { categoryId }));
      try {
        setItems(await api.list<Item>('items', { categoryId }, setItems));
      } catch (err) {
        if (err instanceof ApiError) toast(err.message, 'error');
      } finally {
        setLoadingItems(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (selected) void loadItems(selected);
    else setItems([]);
  }, [selected, loadItems]);

  const current = useMemo(
    () => categories?.find((c) => c.id === selected) ?? null,
    [categories, selected],
  );

  /* ----------------------------- categories ----------------------------- */

  async function saveCategory() {
    if (!catForm) return;
    if (catForm.name.trim().length < 1) {
      setErrors({ name: 'Give the category a name' });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: catForm.name.trim(),
        isActive: catForm.isActive,
        sortOrder: catForm.sortOrder,
      };
      if (catForm.id) {
        await api.update('categories', catForm.id, payload);
      } else {
        const created = await api.create<Category>('categories', payload);
        setSelected(created.id);
      }
      toast(catForm.id ? 'Category updated' : 'Category added');
      setCatForm(null);
      setErrors({});
      await loadCategories();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        toast(err.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteCategory(cat: Category) {
    if (
      !confirm(
        `Delete "${cat.name}"?${
          cat.itemCount > 0
            ? ` Its ${cat.itemCount} item${cat.itemCount === 1 ? '' : 's'} will be deleted too.`
            : ''
        }\n\nThis cannot be undone.`,
      )
    )
      return;
    try {
      await api.remove('categories', cat.id);
      toast('Category deleted');
      if (selected === cat.id) setSelected(null);
      await loadCategories();
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }

  /* -------------------------------- items ------------------------------- */

  async function saveItem() {
    if (!itemForm) return;
    const local: Record<string, string> = {};
    if (itemForm.name.trim().length < 1) local.name = 'Name is required';
    if (!itemForm.price || Number(itemForm.price) < 0) local.price = 'Enter a price';
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }

    setBusy(true);
    try {
      const payload = {
        categoryId: itemForm.categoryId,
        name: itemForm.name.trim(),
        description: itemForm.description.trim() || null,
        price: Number(itemForm.price),
        imageUrl: itemForm.imageUrl || null,
        isVeg: itemForm.isVeg,
        tags: itemForm.tags,
        isAvailable: itemForm.isAvailable,
        sortOrder: itemForm.sortOrder,
      };
      if (itemForm.id) await api.update('items', itemForm.id, payload);
      else await api.create('items', payload);

      toast(itemForm.id ? 'Item updated' : 'Item added');
      setItemForm(null);
      setErrors({});
      await Promise.all([loadCategories(), loadItems(itemForm.categoryId)]);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        toast(err.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(item: Item) {
    if (!confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    try {
      await api.remove('items', item.id);
      toast('Item deleted');
      await Promise.all([loadCategories(), selected && loadItems(selected)]);
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }

  async function toggleAvailability(item: Item) {
    // Optimistic: the kitchen flips these mid-service and wants it instant.
    setItems((cur) =>
      cur.map((i) => (i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i)),
    );
    try {
      await api.update('items', item.id, {
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        price: toMajor(item.price),
        imageUrl: item.imageUrl,
        isVeg: item.isVeg,
        tags: item.tags,
        isAvailable: !item.isAvailable,
        sortOrder: item.sortOrder,
      });
    } catch (err) {
      setItems((cur) =>
        cur.map((i) => (i.id === item.id ? { ...i, isAvailable: item.isAvailable } : i)),
      );
      if (err instanceof ApiError) toast(err.message, 'error');
    }
  }

  async function persistOrder(next: Item[]) {
    setItems(next);
    try {
      await api.put('items/reorder', { ids: next.map((i) => i.id) });
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
      if (selected) void loadItems(selected);
    }
  }

  const move = (index: number, delta: number) => {
    const next = [...items];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    void persistOrder(next);
  };

  const [dragging, setDragging] = useState<number | null>(null);
  const [draggingCat, setDraggingCat] = useState<number | null>(null);

  async function persistCategoryOrder(next: Category[]) {
    setCategories(next);
    try {
      await api.put('categories/reorder', { ids: next.map((c) => c.id) });
    } catch (err) {
      if (err instanceof ApiError) toast(err.message, 'error');
      void loadCategories();
    }
  }

  /* -------------------------------- render ------------------------------ */

  if (categories === null) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading menu"
        className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[260px_1fr]"
      >
        <div className="card h-fit space-y-2.5 p-3">
          <div className="mb-3 flex items-center justify-between px-1">
            <div className="h-3.5 w-20 animate-pulse rounded-control bg-border/60" />
            <div className="h-3.5 w-12 animate-pulse rounded-control bg-border/45" />
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-10 w-full animate-pulse rounded-control bg-border/45" />
          ))}
        </div>
        <div className="space-y-3">
          <div className="mb-3 flex items-center justify-between">
            <div className="h-6 w-32 animate-pulse rounded-control bg-border/60" />
            <div className="h-9 w-24 animate-pulse rounded-control bg-border/50" />
          </div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="card flex items-center gap-3 p-3">
              <div className="h-14 w-14 shrink-0 animate-pulse rounded-control bg-border/50" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-2/5 animate-pulse rounded-control bg-border/60" />
                <div className="h-3.5 w-3/5 animate-pulse rounded-control bg-border/40" />
              </div>
              <div className="h-5 w-14 animate-pulse rounded-control bg-border/50" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[260px_1fr]">
      {/* Categories */}
      <aside className="card h-fit p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[13.5px] font-bold uppercase tracking-wide text-muted">
            Categories
          </h2>
          <button
            onClick={() => {
              setCatForm({
                id: null,
                name: '',
                isActive: true,
                sortOrder: categories.length,
              });
              setErrors({});
            }}
            className="flex items-center gap-1 text-[13.5px] font-semibold text-accent"
          >
            <Icon name="plus" size={13} /> Add
          </button>
        </div>

        {categories.length === 0 ? (
          <p className="px-1 py-4 text-[14.5px] text-muted">
            Add your first category, such as Starters.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {categories.map((cat, index) => (
              <li
                key={cat.id}
                draggable={categories.length > 1}
                onDragStart={() => setDraggingCat(index)}
                onDragEnd={() => setDraggingCat(null)}
                onDragOver={(e) => {
                  if (draggingCat !== null) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingCat === null || draggingCat === index) return;
                  const next = [...categories];
                  const [moved] = next.splice(draggingCat, 1);
                  next.splice(index, 0, moved);
                  setDraggingCat(null);
                  void persistCategoryOrder(next);
                }}
                className={cn(
                  'transition-opacity',
                  draggingCat === index && 'opacity-50',
                )}
              >
                <div
                  className={cn(
                    'group flex items-center gap-1 rounded-control px-2 py-2',
                    selected === cat.id ? 'bg-accent-soft' : 'hover:bg-surface-2',
                    categories.length > 1 && 'cursor-grab active:cursor-grabbing',
                  )}
                >
                  {categories.length > 1 && (
                    <span
                      aria-hidden="true"
                      className="shrink-0 text-muted/60 group-hover:text-muted"
                    >
                      <Icon name="drag" size={14} />
                    </span>
                  )}
                  <button
                    onClick={() => setSelected(cat.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block truncate text-[15px] font-medium',
                          selected === cat.id && 'text-accent',
                        )}
                      >
                        {cat.name}
                      </span>
                      {!cat.isActive && (
                        <span className="block text-[12px] text-muted">
                          Hidden from guests
                        </span>
                      )}
                    </span>
                    <span
                      title={`${cat.itemCount} item${cat.itemCount === 1 ? '' : 's'}`}
                      className={cn(
                        'shrink-0 rounded-pill px-2 py-0.5 text-[12px] font-bold tabular-nums',
                        cat.itemCount === 0
                          ? 'bg-surface-2 text-muted'
                          : 'bg-accent/10 text-accent',
                      )}
                    >
                      {cat.itemCount}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      setCatForm({
                        id: cat.id,
                        name: cat.name,
                        isActive: cat.isActive,
                        sortOrder: cat.sortOrder,
                      });
                      setErrors({});
                    }}
                    aria-label={`Edit ${cat.name}`}
                    className="rounded p-1.5 text-muted opacity-0 group-hover:opacity-100 focus:opacity-100"
                  >
                    <Icon name="edit" size={14} />
                  </button>
                  <button
                    onClick={() => deleteCategory(cat)}
                    aria-label={`Delete ${cat.name}`}
                    className="rounded p-1.5 text-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-danger"
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {categories.length > 1 && (
          <p className="mt-2 px-1 text-[12px] text-muted">
            Drag to reorder categories.
          </p>
        )}
      </aside>

      {/* Items */}
      <section className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16.5px] font-bold">
            {current ? current.name : 'Items'}
            {current && !current.isActive && (
              <Badge tone="warning" className="ml-2">
                Hidden from guests
              </Badge>
            )}
          </h2>
          <Button
            size="sm"
            disabled={!selected}
            onClick={() => {
              if (!selected) return;
              setItemForm({ ...blankItem(selected), sortOrder: items.length });
              setErrors({});
            }}
          >
            <Icon name="plus" size={15} /> Add item
          </Button>
        </div>

        {!selected ? (
          <div className="flex min-h-[260px] items-center justify-center py-12">
            <EmptyState
              icon="utensils"
              title="Pick a category"
              body="Choose a category on the left, or add one."
            />
          </div>
        ) : loadingItems ? (
          <div aria-busy="true" aria-label="Loading items" className="space-y-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="card flex items-center gap-3 p-3">
                <div className="h-14 w-14 shrink-0 animate-pulse rounded-control bg-border/50" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-4 w-2/5 animate-pulse rounded-control bg-border/60" />
                  <div className="h-3.5 w-3/5 animate-pulse rounded-control bg-border/40" />
                </div>
                <div className="h-5 w-14 animate-pulse rounded-control bg-border/50" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex min-h-[260px] items-center justify-center py-12">
            <EmptyState
              icon="utensils"
              title="No items yet"
              body="Add the first dish in this category."
            />
          </div>
        ) : (
          <ul className="space-y-2">
            {items.map((item, index) => (
              <li
                key={item.id}
                draggable
                onDragStart={() => setDragging(index)}
                // Dropping outside any row fires neither onDrop nor a state
                // reset, which left the dragged row stuck at half opacity.
                onDragEnd={() => setDragging(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragging === null || dragging === index) return;
                  const next = [...items];
                  const [moved] = next.splice(dragging, 1);
                  next.splice(index, 0, moved);
                  setDragging(null);
                  void persistOrder(next);
                }}
                className={cn(
                  'card group grid grid-cols-[auto_56px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-3 transition-shadow hover:shadow-card sm:grid-cols-[auto_56px_minmax(0,1fr)_auto_auto_auto]',
                  dragging === index && 'opacity-50',
                  !item.isAvailable && 'bg-surface-2',
                )}
              >
                {/* Reorder. The handle is the row's grab point; the arrows are
                    the keyboard and touch equivalent of dragging it. */}
                <div className="flex flex-col items-center text-muted">
                  <button
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${item.name} up`}
                    disabled={index === 0}
                    className="rounded p-0.5 hover:text-fg disabled:opacity-25"
                  >
                    <Icon name="chevron-down" size={13} className="rotate-180" />
                  </button>
                  <span
                    className="cursor-grab py-0.5 opacity-40 group-hover:opacity-100"
                    aria-hidden="true"
                  >
                    <Icon name="drag" size={13} />
                  </span>
                  <button
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${item.name} down`}
                    disabled={index === items.length - 1}
                    className="rounded p-0.5 hover:text-fg disabled:opacity-25"
                  >
                    <Icon name="chevron-down" size={13} />
                  </button>
                </div>

                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={cdnImage(item.imageUrl, IMG.row)}
                    alt=""
                    className="h-14 w-14 rounded-control border border-border object-cover"
                  />
                ) : (
                  <span className="flex h-14 w-14 items-center justify-center rounded-control border border-dashed border-border text-muted">
                    <Icon name="image" size={16} />
                  </span>
                )}

                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <VegMark isVeg={item.isVeg} />
                    <p className="truncate text-[15.5px] font-semibold">{item.name}</p>
                    {item.tags.slice(0, 2).map((t, i) => (
                      <Badge key={`${t}-${i}`} tone="accent" className="hidden sm:inline-flex">
                        {t}
                      </Badge>
                    ))}
                  </div>
                  {item.description && (
                    <p className="mt-0.5 truncate text-[13.5px] text-muted">
                      {item.description}
                    </p>
                  )}
                </div>

                <p className="whitespace-nowrap text-right text-[15.5px] font-bold tabular-nums">
                  {formatMoney(item.price, currency)}
                </p>

                <div className="col-start-3 flex items-center gap-1 sm:col-start-auto">
                  <button
                    onClick={() => toggleAvailability(item)}
                    aria-label={`${item.name} is ${item.isAvailable ? 'in stock' : 'sold out'}. Change it.`}
                    className={cn(
                      'rounded-pill px-2.5 py-1.5 text-[12px] font-bold uppercase tracking-wide transition-colors',
                      item.isAvailable
                        ? 'bg-success/10 text-success hover:bg-success/20'
                        : 'bg-danger/10 text-danger hover:bg-danger/20',
                    )}
                  >
                    {item.isAvailable ? 'In stock' : 'Sold out'}
                  </button>
                </div>

                <div className="flex items-center justify-end gap-0.5">
                  <button
                    onClick={() => {
                      setItemForm({
                        id: item.id,
                        categoryId: item.categoryId,
                        name: item.name,
                        description: item.description ?? '',
                        price: String(toMajor(item.price)),
                        imageUrl: item.imageUrl ?? '',
                        isVeg: item.isVeg,
                        tags: item.tags,
                        isAvailable: item.isAvailable,
                        sortOrder: item.sortOrder,
                      });
                      setErrors({});
                    }}
                    aria-label={`Edit ${item.name}`}
                    className="rounded-control p-2 text-muted transition-colors hover:bg-surface-2 hover:text-fg"
                  >
                    <Icon name="edit" size={15} />
                  </button>
                  <button
                    onClick={() => deleteItem(item)}
                    aria-label={`Delete ${item.name}`}
                    className="rounded-control p-2 text-muted transition-colors hover:bg-danger/10 hover:text-danger"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {items.length > 1 && (
          <p className="mt-3 text-[13.5px] text-muted">
            Drag a row, or use the arrows, to change the order guests see.
          </p>
        )}
      </section>

      {/* Category modal */}
      <Modal
        open={!!catForm}
        onClose={() => setCatForm(null)}
        title={catForm?.id ? 'Edit category' : 'New category'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCatForm(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={saveCategory}>
              Save
            </Button>
          </>
        }
      >
        {catForm && (
          <div className="space-y-4">
            <Input
              label="Name"
              required
              autoFocus
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="Starters"
              error={errors.name}
            />
            <Toggle
              label="Show on the guest menu"
              hint="Turn off to hide the whole category without deleting it."
              checked={catForm.isActive}
              onChange={(v) => setCatForm({ ...catForm, isActive: v })}
            />
          </div>
        )}
      </Modal>

      {/* Item modal */}
      <Modal
        open={!!itemForm}
        onClose={() => setItemForm(null)}
        title={itemForm?.id ? 'Edit item' : 'New item'}
        width="max-w-xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setItemForm(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={saveItem}>
              Save item
            </Button>
          </>
        }
      >
        {itemForm && (
          <div className="space-y-4">
            <Input
              label="Name"
              required
              autoFocus
              value={itemForm.name}
              onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              placeholder="Paneer Tikka"
              error={errors.name}
            />

            <Textarea
              label="Description"
              value={itemForm.description}
              onChange={(e) =>
                setItemForm({ ...itemForm, description: e.target.value })
              }
              placeholder="Char-grilled cottage cheese, mint chutney, pickled onion"
              maxLength={400}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={`Price (${currency})`}
                required
                type="number"
                min="0"
                step="1"
                value={itemForm.price}
                onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                error={errors.price}
              />
              <Select
                label="Category"
                value={itemForm.categoryId}
                onChange={(e) =>
                  setItemForm({ ...itemForm, categoryId: e.target.value })
                }
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>

            <DietChoice
              value={itemForm.isVeg}
              onChange={(v) => setItemForm({ ...itemForm, isVeg: v })}
            />

            <ImageField
              label="Photo"
              value={itemForm.imageUrl}
              onChange={(url) => setItemForm({ ...itemForm, imageUrl: url })}
              folder="menu"
              hint="Square or 4:3 works best. Guests see it at about 110px wide."
            />

            <TagEditor
              value={itemForm.tags}
              onChange={(tags) => setItemForm({ ...itemForm, tags })}
            />

            <div className="rounded-control border border-border p-3">
              <Toggle
                label="Available now"
                hint="Turn off and guests see it greyed out as sold out."
                checked={itemForm.isAvailable}
                onChange={(v) => setItemForm({ ...itemForm, isAvailable: v })}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ----------------------------- diet selector ---------------------------- */

/**
 * Veg or non-veg is a required either/or on an Indian menu, not an optional
 * flag, so it reads as two mutually exclusive choices rather than a switch
 * someone can leave in whatever state it happened to be in.
 */
function DietChoice({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (isVeg: boolean) => void;
}) {
  const options = [
    { veg: true, label: 'Vegetarian', ring: 'border-success', dot: 'bg-success' },
    { veg: false, label: 'Non-vegetarian', ring: 'border-danger', dot: 'bg-danger' },
  ];

  return (
    <div>
      <span className="label">
        Food type <span className="text-danger">*</span>
      </span>
      <div role="radiogroup" aria-label="Food type" className="grid grid-cols-2 gap-2">
        {options.map((o) => {
          const on = value === o.veg;
          return (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.veg)}
              className={cn(
                'flex items-center justify-center gap-2 rounded-control border px-3 py-2.5 text-[15px] font-semibold transition-colors',
                on
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border text-muted hover:border-muted',
              )}
            >
              <span
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded-[3px] border-2',
                  o.ring,
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', o.dot)} />
              </span>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------ tag editor ------------------------------ */

const MAX_TAGS = 6;
const MAX_TAG_LENGTH = 24;

/**
 * The common tags are one tap, and anything else the kitchen wants to say
 * ("Gluten free", "Winter only") is typed in. Custom tags are kept alongside
 * the defaults so they can be toggled off again without retyping.
 */
function TagEditor({
  value,
  onChange,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  /*
   * Custom tags typed or found during this edit, kept even while switched off.
   *
   * The chip list used to be derived from `value` alone, so a custom tag
   * disappeared the instant it was unticked and had to be retyped from memory
   * to get it back - the opposite of what the comment above promises. Holding
   * them here keeps the chip on screen for the rest of the edit; it starts
   * from the tags the item was saved with and resets when the dialog closes.
   */
  const [known, setKnown] = useState<string[]>(() =>
    value.filter((t) => !TAG_OPTIONS.includes(t)),
  );

  const custom = Array.from(
    new Set([...known, ...value.filter((t) => !TAG_OPTIONS.includes(t))]),
  );
  const all = [...TAG_OPTIONS, ...custom];
  const full = value.length >= MAX_TAGS;

  const toggle = (tag: string) =>
    onChange(
      value.includes(tag)
        ? value.filter((t) => t !== tag)
        : full
          ? value
          : [...value, tag],
    );

  function add() {
    const tag = draft.trim().slice(0, MAX_TAG_LENGTH);
    if (!tag) return;
    // Case-insensitive match, so "spicy" toggles the existing "Spicy" rather
    // than creating a near-duplicate that looks like a typo on the menu.
    const existing = all.find((t) => t.toLowerCase() === tag.toLowerCase());
    if (existing) {
      if (!value.includes(existing)) toggle(existing);
    } else if (!full) {
      setKnown((cur) => [...cur, tag]);
      onChange([...value, tag]);
    }
    setDraft('');
  }

  return (
    <div>
      <span className="label">Tags</span>
      <div className="flex flex-wrap gap-2">
        {all.map((tag, i) => {
          const on = value.includes(tag);
          const isCustom = !TAG_OPTIONS.includes(tag);
          return (
            <button
              key={`${tag}-${i}`}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(tag)}
              disabled={!on && full}
              className={cn(
                'chip text-[14.5px]',
                on && 'chip-active',
                !on && full && 'opacity-40',
                isCustom && !on && 'border-dashed',
              )}
            >
              {tag}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            }
          }}
          maxLength={MAX_TAG_LENGTH}
          disabled={full}
          placeholder={full ? `${MAX_TAGS} tags is the limit` : 'Add your own tag'}
          aria-label="Add your own tag"
          className="field py-2 text-[14.5px]"
        />
        <button
          type="button"
          onClick={add}
          disabled={full || !draft.trim()}
          className="btn-secondary shrink-0 px-3 py-2 text-[14.5px]"
        >
          Add
        </button>
      </div>
      <p className="mt-1 text-[13.5px] text-muted">
        {value.length} of {MAX_TAGS} chosen. Guests see the first two on the menu card.
      </p>
    </div>
  );
}
