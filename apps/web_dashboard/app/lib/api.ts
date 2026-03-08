// LEGACY: Direct Supabase client - migrating to edge-api.ts
/**
 * API Client for MAA POS Backend - Supabase Edition
 * Handles direct DB interaction via Supabase SDK
 *
 * @deprecated Use edge-api.ts instead. This file calls Supabase directly;
 * edge-api.ts routes through Edge Functions for proper auth, validation,
 * and rate-limiting.
 */

import { supabase } from './supabaseClient';

// Ensure a valid Supabase auth session exists before making RLS-protected queries.
// If the session is missing or expired, attempt to refresh it; throws if unrecoverable.
async function ensureSession(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (!data?.session) {
    const { error } = await supabase.auth.refreshSession();
    if (error) {
      console.warn('[ensureSession] Session expired, refresh failed:', error.message);
      throw new Error('Session expired. Please log in again.');
    }
  }
}

// Helper to handle Supabase errors consistently
const handleResponse = <T>(data: T | null, error: any, context: string): T => {
  if (error) {
    console.error(`[Supabase Error] ${context}:`, error);
    throw new Error(error.message || `Failed to ${context}`);
  }
  if (data === null) {
    // Some queries might return null if not found, usually expected to throw if single()
    return null as unknown as T;
  }
  return data as T;
};

// ==========================================
// Pagination
// ==========================================
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ==========================================
// Auth
// ==========================================
export async function login(phone: string, pin: string, outletId: string) {
  // Use Edge Function auth for proper JWT-based sessions
  const { login: edgeLogin } = await import('./edge-api');
  return edgeLogin(phone, pin, outletId);
}

export async function verifyPin(pin: string, action: string, staffId?: string) {
  const query = supabase
    .from('staff')
    .select('id, role')
    .eq('pin', pin)
    .eq('is_active', true);

  if (staffId) {
    query.eq('id', staffId);
  }

  const { data } = await query.maybeSingle();
  return { success: !!data, role: data?.role };
}

// ==========================================
// Products & Menu
// ==========================================
export async function getProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(name)')
    .or('is_archived.is.null,is_archived.eq.false') // Include unset (NULL) and explicitly false
    .order('sort_order', { ascending: true });

  if (error) throw error;

  // Map snake_case DB to camelCase Interface
  const allProducts = data.map((p: any) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: parseFloat(p.price),
    categoryId: p.category_id,
    categoryName: p.categories?.name, // Mapped from join
    isVeg: p.is_veg,
    isAvailable: p.is_available,
    kitchenStation: p.kitchen_station,
    imageUrl: p.image_url,
    pricePerPiece: p.price_per_piece || 0,
    piecesPerPack: p.pieces_per_pack || 1,
    nightSurcharge: parseFloat(p.night_surcharge_rs || '0'),
    minOrderQty: p.min_order_qty || 1,
    guestMinQty: p.guest_min_qty || 1,
    guestMaxQty: p.guest_max_qty ?? null,
    posMaxQty: p.pos_max_qty ?? null,
    packVariations: p.pack_variations || [],
    modifiers: [],
  })) as Product[];

  // Deduplicate by name (keep first occurrence)
  const uniqueProducts: Product[] = [];
  const seenNames = new Set<string>();

  for (const product of allProducts) {
    if (!seenNames.has(product.name)) {
      seenNames.add(product.name);
      uniqueProducts.push(product);
    }
  }

  return uniqueProducts;
}

// Upload a product image to Supabase Storage and return the public URL
async function uploadProductImage(file: File, productName: string): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Invalid file type. Only PNG, JPEG, and WebP are allowed.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File too large. Maximum size is 5MB.');
  }

  const ext = file.name.split('.').pop() || 'png';
  const safeName = productName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
  const path = `${safeName}_${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('product-images')
    .upload(path, file, { upsert: true, contentType: file.type });

  if (error) {
    console.error('[uploadProductImage] Upload error:', error);
    throw new Error(error.message || 'Failed to upload product image');
  }

  const { data: urlData } = supabase.storage
    .from('product-images')
    .getPublicUrl(path);

  return urlData.publicUrl;
}

export async function createProduct(data: Partial<Product> | FormData) {
  // Parsing FormData manually since Supabase expects JSON object
  let productData: any = {};

  if (data instanceof FormData) {
    // Handle file upload if present
    let imageUrl = data.get('imageUrl') as string | null;
    const imageFile = data.get('image') as File | null;
    if (imageFile && imageFile.size > 0) {
      imageUrl = await uploadProductImage(imageFile, data.get('name') as string || 'product');
    }

    productData = {
      name: data.get('name'),
      price: parseFloat(data.get('price') as string),
      category_id: data.get('categoryId'),
      is_veg: data.get('isVeg') === 'true',
      kitchen_station: data.get('kitchenStation') || 'hot',
      description: data.get('description'),
      image_url: imageUrl,
      price_per_piece: data.get('pricePerPiece') ? parseFloat(data.get('pricePerPiece') as string) : null,
      pieces_per_pack: data.get('piecesPerPack') ? parseInt(data.get('piecesPerPack') as string) : 1,
      night_surcharge_rs: data.get('nightSurcharge') ? parseFloat(data.get('nightSurcharge') as string) : 0,
      min_order_qty: data.has('minOrderQty') ? parseInt(data.get('minOrderQty') as string) : 1,
      guest_min_qty: data.has('guestMinQty') ? parseInt(data.get('guestMinQty') as string) || 1 : 1,
      guest_max_qty: data.has('guestMaxQty') && data.get('guestMaxQty') ? parseInt(data.get('guestMaxQty') as string) : null,
      pos_max_qty: data.has('posMaxQty') && data.get('posMaxQty') ? parseInt(data.get('posMaxQty') as string) : null,
      pack_variations: data.has('packVariations') ? JSON.parse(data.get('packVariations') as string) : undefined
    };
  } else {
    const p = data as Partial<Product>;
    productData = {
      name: p.name,
      price: p.price,
      category_id: p.categoryId,
      is_veg: p.isVeg,
      kitchen_station: p.kitchenStation,
      description: p.description,
      image_url: p.imageUrl,
      price_per_piece: p.pricePerPiece,
      pieces_per_pack: p.piecesPerPack,
      night_surcharge_rs: p.nightSurcharge,
      min_order_qty: p.minOrderQty ?? 1
    };
  }
  // Check for duplicates
  const { data: existing } = await supabase
    .from('products')
    .select('id')
    .ilike('name', productData.name)
    .single();

  if (existing) {
    throw new Error(`Product with name "${productData.name}" already exists`);
  }

  const { data: newProd, error } = await supabase
    .from('products')
    .insert(productData)
    .select()
    .single();

  if (error) throw error;

  // Map back
  const mapped: Product = {
    id: newProd.id,
    name: newProd.name,
    price: newProd.price,
    categoryId: newProd.category_id,
    isVeg: newProd.is_veg,
    isAvailable: newProd.is_available,
    kitchenStation: newProd.kitchen_station,
    imageUrl: newProd.image_url,
    pricePerPiece: newProd.price_per_piece,
    piecesPerPack: newProd.pieces_per_pack,
    nightSurcharge: parseFloat(newProd.night_surcharge_rs || '0')
  };

  return { success: true, product: mapped };
}

export async function updateProduct(id: string, data: Partial<Product> | FormData) {
  // Similar parsing ... simplification for speed
  let updates: any = {};
  if (!(data instanceof FormData)) {
    if (data.name) updates.name = data.name;
    if (data.price !== undefined) updates.price = data.price;
    if (data.categoryId) updates.category_id = data.categoryId;
    if (data.isVeg !== undefined) updates.is_veg = data.isVeg;
    if (data.isAvailable !== undefined) updates.is_available = data.isAvailable;
    if (data.kitchenStation) updates.kitchen_station = data.kitchenStation;
    if (data.description !== undefined) updates.description = data.description;
    if (data.imageUrl !== undefined) updates.image_url = data.imageUrl;
    if (data.pricePerPiece !== undefined) updates.price_per_piece = data.pricePerPiece;
    if (data.piecesPerPack !== undefined) updates.pieces_per_pack = data.piecesPerPack;
    if (data.nightSurcharge !== undefined) updates.night_surcharge_rs = data.nightSurcharge;
    if (data.minOrderQty !== undefined) updates.min_order_qty = data.minOrderQty;
  } else {
    // Handle FormData update
    if (data.has('name')) updates.name = data.get('name');
    if (data.has('price')) updates.price = parseFloat(data.get('price') as string);
    if (data.has('categoryId')) updates.category_id = data.get('categoryId');
    if (data.has('isVeg')) updates.is_veg = data.get('isVeg') === 'true';
    if (data.has('isAvailable')) updates.is_available = data.get('isAvailable') === 'true';
    if (data.has('kitchenStation')) updates.kitchen_station = data.get('kitchenStation');
    if (data.has('description')) updates.description = data.get('description');
    if (data.has('pricePerPiece')) updates.price_per_piece = parseFloat(data.get('pricePerPiece') as string);
    if (data.has('piecesPerPack')) updates.pieces_per_pack = parseInt(data.get('piecesPerPack') as string);
    if (data.has('nightSurcharge')) updates.night_surcharge_rs = parseFloat(data.get('nightSurcharge') as string);
    if (data.has('minOrderQty')) updates.min_order_qty = parseInt(data.get('minOrderQty') as string);
    if (data.has('guestMinQty')) updates.guest_min_qty = parseInt(data.get('guestMinQty') as string) || 1;
    if (data.has('guestMaxQty')) updates.guest_max_qty = data.get('guestMaxQty') ? parseInt(data.get('guestMaxQty') as string) : null;
    if (data.has('posMaxQty')) updates.pos_max_qty = data.get('posMaxQty') ? parseInt(data.get('posMaxQty') as string) : null;
    if (data.has('packVariations')) updates.pack_variations = JSON.parse(data.get('packVariations') as string);

    // Handle image: file upload takes priority over URL
    const imageFile = data.get('image') as File | null;
    if (imageFile && imageFile.size > 0) {
      updates.image_url = await uploadProductImage(imageFile, data.get('name') as string || 'product');
    } else if (data.has('imageUrl')) {
      updates.image_url = data.get('imageUrl');
    }
  }

  const { data: updated, error } = await supabase
    .from('products')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return { success: true, product: updated as any };
}

export async function deleteProduct(id: string) {
  // Soft Delete: Mark as archived instead of removing
  const { error } = await supabase
    .from('products')
    .update({ is_archived: true })
    .eq('id', id);

  if (error) throw error;

  // Verify it was actually updated (RLS can silently skip updates)
  const { data: check } = await supabase.from('products').select('is_archived').eq('id', id).maybeSingle();
  if (check && check.is_archived !== true) {
    throw new Error('Delete failed — product still active. Check database permissions.');
  }

  return { success: true };
}

// ==========================================
// Recipes
// ==========================================
export interface RecipeItem {
  recipeId: string;
  ingredientId: string;
  ingredientName: string;
  ingredientUnit: string;
  quantity: number;
}

export async function getProductRecipe(productId: string) {
  // Join recipes with stock_items
  const { data, error } = await supabase
    .from('recipes')
    .select('id, quantity, stock_item_id, stock_items (name, unit)')
    .eq('product_id', productId);

  if (error) throw error;

  return data.map((r: any) => ({
    recipeId: r.id,
    ingredientId: r.stock_item_id,
    ingredientName: r.stock_items?.name || 'Unknown',
    ingredientUnit: r.stock_items?.unit || 'unit',
    quantity: parseFloat(r.quantity)
  })) as RecipeItem[];
}

export async function saveProductRecipe(productId: string, ingredients: { ingredientId: string; quantity: number }[]) {
  // Delete existing
  await supabase.from('recipes').delete().eq('product_id', productId);

  // Insert new
  const inserts = ingredients.map(i => ({
    product_id: productId,
    ingredient_id: i.ingredientId, // renamed in schema to ingredient_id, mapped to stock_items
    quantity: i.quantity
  }));

  if (inserts.length > 0) {
    const { error } = await supabase.from('recipes').insert(inserts);
    if (error) throw error;
  }

  return { success: true, ingredientCount: inserts.length };
}

// ==========================================
// Modifiers
// ==========================================
export interface ModifierGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options?: ModifierOption[];
}

export interface ModifierOption {
  id: string;
  groupId: string;
  name: string;
  price: number;
  sortOrder?: number;
  isAvailable?: boolean;
}

export async function getModifierGroups() {
  const { data, error } = await supabase.from('modifier_groups').select('*, modifier_options(*)').order('name', { ascending: true });
  if (error) throw error;

  return data.map((g: any) => ({
    id: g.id,
    name: g.name,
    minSelect: g.min_select,
    maxSelect: g.max_select,
    options: g.modifier_options?.map((o: any) => ({
      id: o.id,
      groupId: o.group_id,
      name: o.name,
      price: parseFloat(o.price),
      sortOrder: o.sort_order ?? 0,
      isAvailable: o.is_available ?? true,
    })) || []
  })) as ModifierGroup[];
}

export async function createModifierGroup(data: { name: string; minSelect: number; maxSelect: number }) {
  const { data: group, error } = await supabase.from('modifier_groups').insert({
    name: data.name,
    min_select: data.minSelect,
    max_select: data.maxSelect
  }).select().single();

  if (error) throw error;
  return { success: true, group: { id: group.id, name: group.name, minSelect: group.min_select, maxSelect: group.max_select } };
}

export async function addModifierOption(data: { groupId: string; name: string; price: number }) {
  const { data: opt, error } = await supabase.from('modifier_options').insert({
    group_id: data.groupId,
    name: data.name,
    price: data.price
  }).select().single();

  if (error) throw error;
  return { success: true, option: { id: opt.id, groupId: opt.group_id, name: opt.name, price: opt.price } };
}

export async function getModifierOptions(groupId: string) {
  const { data, error } = await supabase.from('modifier_options').select('*').eq('group_id', groupId);
  if (error) throw error;
  return data.map((o: any) => ({ id: o.id, groupId: o.group_id, name: o.name, price: o.price })) as ModifierOption[];
}

export async function linkModifier(productId: string, groupId: string) {
  const { error } = await supabase.from('product_modifiers').insert({
    product_id: productId,
    group_id: groupId
  });
  if (error) throw error;
  return { success: true, message: 'Linked' };
}

export async function getProductModifiers(productId: string) {
  // Complex join
  const { data, error } = await supabase
    .from('product_modifiers')
    .select(`
            group_id,
            modifier_groups (
                id, name, min_select, max_select,
                modifier_options ( id, group_id, name, price )
            )
        `)
    .eq('product_id', productId);

  if (error) throw error;

  return data.map((pm: any) => {
    const g = pm.modifier_groups;
    return {
      id: g.id,
      name: g.name,
      minSelect: g.min_select,
      maxSelect: g.max_select,
      options: g.modifier_options?.map((o: any) => ({
        id: o.id,
        groupId: o.group_id,
        name: o.name,
        price: parseFloat(o.price)
      }))
    };
  }) as ModifierGroup[];
}

export async function updateModifierGroup(groupId: string, data: { name?: string; minSelect?: number; maxSelect?: number }) {
  const updates: Record<string, unknown> = {};
  if (data.name !== undefined) updates.name = data.name.trim();
  if (data.minSelect !== undefined) updates.min_select = data.minSelect;
  if (data.maxSelect !== undefined) updates.max_select = data.maxSelect;

  const { data: group, error } = await supabase
    .from('modifier_groups')
    .update(updates)
    .eq('id', groupId)
    .select()
    .single();

  if (error) throw error;
  return { id: group.id, name: group.name, minSelect: group.min_select, maxSelect: group.max_select };
}

export async function updateModifierOption(optionId: string, data: { name?: string; price?: number; sortOrder?: number }) {
  const updates: Record<string, unknown> = {};
  if (data.name !== undefined) updates.name = data.name.trim();
  if (data.price !== undefined) updates.price = data.price;
  if (data.sortOrder !== undefined) updates.sort_order = data.sortOrder;

  const { data: opt, error } = await supabase
    .from('modifier_options')
    .update(updates)
    .eq('id', optionId)
    .select()
    .single();

  if (error) throw error;
  return { id: opt.id, groupId: opt.group_id, name: opt.name, price: parseFloat(opt.price), sortOrder: opt.sort_order ?? 0, isAvailable: opt.is_available ?? true };
}

export async function deleteModifierGroup(groupId: string) {
  // Cascade: delete product_modifiers links
  await supabase.from('product_modifiers').delete().eq('group_id', groupId);
  // Cascade: delete modifier_options
  await supabase.from('modifier_options').delete().eq('group_id', groupId);
  // Delete the group
  const { error } = await supabase.from('modifier_groups').delete().eq('id', groupId);
  if (error) throw error;

  // Verify it was actually deleted (RLS can silently skip deletes)
  const { data: check } = await supabase.from('modifier_groups').select('id').eq('id', groupId).maybeSingle();
  if (check) throw new Error('Delete failed — item still exists. Check database permissions.');

  return { deleted: true };
}

export async function deleteModifierOption(optionId: string) {
  const { error } = await supabase.from('modifier_options').delete().eq('id', optionId);
  if (error) throw error;

  // Verify it was actually deleted (RLS can silently skip deletes)
  const { data: check } = await supabase.from('modifier_options').select('id').eq('id', optionId).maybeSingle();
  if (check) throw new Error('Delete failed — item still exists. Check database permissions.');

  return { deleted: true };
}

export async function toggleModifierOption(optionId: string) {
  // Fetch current value
  const { data: current, error: fetchErr } = await supabase
    .from('modifier_options')
    .select('is_available')
    .eq('id', optionId)
    .single();
  if (fetchErr) throw fetchErr;

  const newVal = !(current.is_available ?? true);
  const { data: opt, error } = await supabase
    .from('modifier_options')
    .update({ is_available: newVal })
    .eq('id', optionId)
    .select()
    .single();

  if (error) throw error;
  return { id: opt.id, groupId: opt.group_id, name: opt.name, price: parseFloat(opt.price), sortOrder: opt.sort_order ?? 0, isAvailable: opt.is_available };
}

export async function unlinkModifier(productId: string, groupId: string) {
  const { error } = await supabase
    .from('product_modifiers')
    .delete()
    .eq('product_id', productId)
    .eq('group_id', groupId);
  if (error) throw error;
  return { unlinked: true };
}

export async function bulkLinkModifier(groupId: string, productIds: string[]) {
  // Get existing links
  const { data: existing } = await supabase
    .from('product_modifiers')
    .select('product_id')
    .eq('group_id', groupId)
    .in('product_id', productIds);

  const alreadyLinked = new Set((existing || []).map((l: any) => l.product_id));
  const newLinks = productIds
    .filter(id => !alreadyLinked.has(id))
    .map(product_id => ({ product_id, group_id: groupId }));

  if (newLinks.length > 0) {
    const { error } = await supabase.from('product_modifiers').insert(newLinks);
    if (error) throw error;
  }

  return { linked: newLinks.length, skipped: alreadyLinked.size };
}

export async function getLinkedProductIds(groupId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('product_modifiers')
    .select('product_id')
    .eq('group_id', groupId);
  if (error) throw error;
  return (data || []).map((l: any) => l.product_id);
}

// ==========================================
// Categories
// ==========================================
export async function getCategories() {
  const { data, error } = await supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true });
  if (error) throw error;
  return data.map((c: any) => ({
    id: c.id,
    name: c.name,
    icon: c.icon,
    sortOrder: c.sort_order,
    isActive: c.is_active,
    nightSurchargePct: parseFloat(c.night_surcharge_pct || '0'),
    defaultGuestMinQty: c.default_guest_min_qty || 1,
    defaultGuestMaxQty: c.default_guest_max_qty ?? null,
    defaultPosMinQty: c.default_pos_min_qty || 1,
    defaultPosMaxQty: c.default_pos_max_qty ?? null,
  })) as Category[];
}

export async function createCategory(name: string) {
  await ensureSession();
  const { data, error } = await supabase.from('categories').insert({ name, sort_order: 99 }).select().single();
  if (error) throw error;
  return { success: true, category: data };
}

export async function updateCategory(id: string, data: {
  name?: string;
  sortOrder?: number;
  isActive?: boolean;
  nightSurchargePct?: number;
  defaultGuestMinQty?: number;
  defaultGuestMaxQty?: number | null;
  defaultPosMinQty?: number;
  defaultPosMaxQty?: number | null;
}) {
  await ensureSession();
  const updates: any = {};
  if (data.name) updates.name = data.name;
  if (data.sortOrder !== undefined) updates.sort_order = data.sortOrder;
  if (data.isActive !== undefined) updates.is_active = data.isActive;
  if (data.nightSurchargePct !== undefined) updates.night_surcharge_pct = data.nightSurchargePct;
  if (data.defaultGuestMinQty !== undefined) updates.default_guest_min_qty = data.defaultGuestMinQty;
  if ('defaultGuestMaxQty' in data) updates.default_guest_max_qty = data.defaultGuestMaxQty;
  if (data.defaultPosMinQty !== undefined) updates.default_pos_min_qty = data.defaultPosMinQty;
  if ('defaultPosMaxQty' in data) updates.default_pos_max_qty = data.defaultPosMaxQty;

  const { data: res, error } = await supabase.from('categories').update(updates).eq('id', id).select().single();
  if (error) throw error;
  return { success: true, category: { id: res.id, name: res.name } };
}

export async function deleteCategory(id: string) {
  // First, unlink all products from this category (set their category_id to null)
  const { error: unlinkError } = await supabase
    .from('products')
    .update({ category_id: null })
    .eq('category_id', id);

  if (unlinkError) {
    console.warn('[deleteCategory] Warning: Could not unlink products:', unlinkError);
    // Continue anyway, the FK constraint should handle this with ON DELETE SET NULL
  }

  // Soft-delete the category (hard delete can silently fail due to RLS)
  const { error } = await supabase.from('categories').update({ is_active: false }).eq('id', id);
  if (error) {
    console.error('[deleteCategory] Error:', error);
    throw new Error(error.message || 'Failed to delete category');
  }

  // Verify it was actually updated
  const { data: check } = await supabase.from('categories').select('is_active').eq('id', id).maybeSingle();
  if (check && check.is_active !== false) {
    throw new Error('Delete failed — category still active. Check database permissions.');
  }

  return { success: true };
}

// Bulk Ops - simplified
export async function bulkCreateProducts(products: any[]) {
  const dbProds = products.map(p => ({
    name: p.name,
    price: p.price,
    category_id: p.categoryId,
    is_veg: p.isVeg !== undefined ? p.isVeg : true,
    price_per_piece: p.pricePerPiece,
    pieces_per_pack: p.piecesPerPack,
    image_url: p.imageUrl || p.image_url,
    kitchen_station: p.kitchenStation || 'bar',
    is_available: p.isAvailable !== undefined ? p.isAvailable : true
  }));

  // Check for duplicates
  const names = dbProds.map(p => p.name);
  const { data: existing } = await supabase
    .from('products')
    .select('name')
    .in('name', names);

  const existingNames = new Set(existing?.map(e => e.name) || []);
  const uniqueProds = dbProds.filter(p => !existingNames.has(p.name));

  if (uniqueProds.length === 0) {
    return { success: true, count: 0, products: [] };
  }

  const { data: createdProds, error } = await supabase.from('products').insert(uniqueProds).select();
  if (error) throw error;

  // Create recipes for items that have recipeIngredientId
  const recipesToInsert: any[] = [];
  createdProds.forEach((prod: any) => {
    // Find the original input product by name to get its recipeIngredientId
    const original = products.find(p => p.name === prod.name);
    if (original && original.recipeIngredientId) {
      recipesToInsert.push({
        product_id: prod.id,
        ingredient_id: original.recipeIngredientId,
        quantity: original.recipeQuantity || 1
      });
    }
  });

  if (recipesToInsert.length > 0) {
    await supabase.from('recipes').insert(recipesToInsert);
  }

  return { success: true, count: createdProds.length, products: createdProds };
}

export async function bulkUpdateProductStatus(productIds: string[], isAvailable: boolean) {
  const { error, count } = await supabase.from('products').update({ is_available: isAvailable }).in('id', productIds);
  if (error) throw error;
  return { success: true, updatedCount: count || 0 };
}

// ==========================================
// Tables
// ==========================================
export async function getTables() {
  const { data, error } = await supabase.from('tables').select('*').order('name');
  if (error) throw error;
  // Map
  return data.map((t: any) => ({
    id: t.id,
    number: t.name,
    capacity: t.capacity,
    status: t.status,
    currentOrderId: t.current_order_id,
    section: t.section
  })) as Table[];
}

export async function updateTableStatus(tableId: string, status: TableStatus) {
  const { data, error } = await supabase.from('tables').update({ status }).eq('id', tableId).select().single();
  if (error) throw error;
  return data as unknown as Table;
}

// ==========================================
// Orders (RPC)
// ==========================================
export async function createOrder(order: CreateOrderRequest) {
  const itemsJson = order.items.map(i => ({
    product_id: i.productId,
    product_name: i.productName,
    quantity: i.quantity,
    unit_price: i.unitPrice,
    total_price: i.unitPrice * i.quantity,
    sale_unit: i.saleUnit || 'piece',
    pieces_per_pack: i.piecesPerPack || null,
    variant_id: i.variantId || null
  }));

  const subtotal = order.subtotal || itemsJson.reduce((sum, i) => sum + i.total_price, 0);
  const tax = order.tax || 0;
  const total = order.total || subtotal;

  // Try RPC first
  const { data: rpcData, error: rpcError } = await supabase.rpc('create_order_with_inventory', {
    p_outlet_id: order.outletId,
    p_table_id: order.tableId || null,
    p_staff_id: order.staffId,
    p_customer_id: order.customerId || null,
    p_order_type: order.orderType,
    p_subtotal: subtotal,
    p_tax: tax,
    p_total: total,
    p_payment_method: order.paymentMethod || 'cash',
    p_items: itemsJson,
  });

  if (!rpcError && rpcData) {
    // RPC succeeded — fetch order number
    const { data: orderRow } = await supabase
      .from('orders')
      .select('order_number')
      .eq('id', rpcData)
      .single();

    if (order.guestPhone) {
      await supabase.from('orders').update({ guest_phone: order.guestPhone }).eq('id', rpcData);
    }

    // Update customer loyalty points & stats
    if (order.customerId) {
      await updateCustomerLoyalty(order.customerId, total);
    }

    return {
      success: true,
      orderId: rpcData,
      orderNumber: orderRow?.order_number || 0,
      total,
    };
  }

  // Fallback: direct table insert when RPC fails
  console.warn('[createOrder] RPC failed, using direct insert:', rpcError?.message);

  const paymentStatus = order.paymentMethod === 'borrow' ? 'credit' : (order.paymentMethod ? 'completed' : 'pending');

  const { data: newOrder, error: insertError } = await supabase
    .from('orders')
    .insert({
      outlet_id: order.outletId,
      table_id: order.tableId || null,
      staff_id: order.staffId,
      customer_id: order.customerId || null,
      order_type: order.orderType,
      subtotal: subtotal,
      tax_amount: tax,
      total_amount: total,
      payment_method: order.paymentMethod || 'cash',
      payment_status: paymentStatus,
      status: 'pending',
    })
    .select('id, order_number')
    .single();

  if (insertError) {
    console.error('[createOrder] Direct insert failed:', insertError);
    throw insertError;
  }

  // Insert order items
  const orderItemRows = itemsJson.map(i => ({
    order_id: newOrder.id,
    product_id: i.product_id,
    product_name: i.product_name,
    quantity: i.quantity,
    unit_price: i.unit_price,
    total_price: i.total_price,
    sale_unit: i.sale_unit,
  }));

  const { error: itemsError } = await supabase
    .from('order_items')
    .insert(orderItemRows);

  if (itemsError) {
    console.warn('[createOrder] Failed to insert order_items:', itemsError.message);
  }

  // Release table if dine-in
  if (order.tableId) {
    await supabase
      .from('tables')
      .update({ status: 'vacant', current_order_id: null })
      .eq('id', order.tableId);
  }

  if (order.guestPhone) {
    await supabase.from('orders').update({ guest_phone: order.guestPhone }).eq('id', newOrder.id);
  }

  // Update customer loyalty points & stats
  if (order.customerId) {
    await updateCustomerLoyalty(order.customerId, total);
  }

  return {
    success: true,
    orderId: newOrder.id,
    orderNumber: newOrder.order_number || 0,
    total,
  };
}

// Update customer loyalty points and visit stats after an order
async function updateCustomerLoyalty(customerId: string, orderTotal: number) {
  try {
    // 1 point per ₹100 spent (configurable)
    const pointsEarned = Math.floor(orderTotal / 100);

    const { data: customer, error: fetchError } = await supabase
      .from('customers')
      .select('loyalty_points, total_visits, total_spent')
      .eq('id', customerId)
      .single();

    if (fetchError || !customer) {
      console.warn('[updateCustomerLoyalty] Could not fetch customer:', fetchError?.message);
      return;
    }

    const newPoints = (customer.loyalty_points || 0) + pointsEarned;
    const newVisits = (customer.total_visits || 0) + 1;
    const newSpent = parseFloat(customer.total_spent || '0') + orderTotal;

    const { error: updateError } = await supabase
      .from('customers')
      .update({
        loyalty_points: newPoints,
        total_visits: newVisits,
        total_spent: newSpent,
        last_visit: new Date().toISOString(),
      })
      .eq('id', customerId);

    if (updateError) {
      console.warn('[updateCustomerLoyalty] Failed to update:', updateError.message);
    }
  } catch (err) {
    console.warn('[updateCustomerLoyalty] Error:', err);
  }
}

export async function getOrders(filters?: { status?: string; date?: string }) {
  let q = supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false });
  if (filters?.status) q = q.eq('status', filters.status);
  // Date filter: basic 'today' logic if needed

  const { data, error } = await q;
  if (error) throw error;

  // Map snake_case
  return data.map((o: any) => ({
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    total: parseFloat(o.total_amount),
    createdAt: o.created_at,
    items: o.order_items.map((i: any) => ({
      productName: i.product_name,
      quantity: i.quantity,
      unitPrice: i.unit_price
    }))
  })) as Order[];
}

export async function getOrdersPaged(filters?: {
  status?: string;
  date?: string;
  page?: number;
  pageSize?: number;
}): Promise<Page<Order>> {
  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 30;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase
    .from('orders')
    .select('*, order_items(*)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters?.status && filters.status !== 'all') {
    q = q.eq('status', filters.status);
  }
  if (filters?.date) {
    q = q.gte('created_at', filters.date).lt('created_at', filters.date + 'T23:59:59');
  }

  const { data, error, count } = await q;
  if (error) throw error;

  const total = count ?? 0;
  return {
    items: (data ?? []).map((o: any) => ({
      id: o.id,
      orderNumber: o.order_number,
      orderType: o.order_type || 'delivery',
      status: o.status,
      subtotal: parseFloat(o.subtotal || o.total_amount || 0),
      tax: parseFloat(o.tax_amount || 0),
      discount: parseFloat(o.discount_amount || 0),
      total: parseFloat(o.total_amount || 0),
      createdAt: o.created_at,
      guestPhone: o.guest_phone || null,
      notes: o.notes || null,
      paymentMethod: o.payment_method || null,
      paymentStatus: o.payment_status || null,
      items: (o.order_items ?? []).map((i: any) => ({
        productName: i.product_name,
        quantity: i.quantity,
        unitPrice: i.unit_price,
        saleUnit: i.sale_unit,
      }))
    })) as Order[],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function updateOrderStatus(orderId: string, status: string): Promise<void> {
  const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
  if (error) throw error;
}

// KDS - Stubbed for now
export async function getKdsOrders(station?: string): Promise<KdsOrder[]> {
  try {
    // Fetch active orders via the fixed RPC function
    const { data: rawOrders, error } = await supabase.rpc('get_active_shop_orders', {
      p_outlet_id: null
    });

    if (error) {
      console.error('[getKdsOrders] RPC error:', error);
      throw error;
    }

    if (!rawOrders || !Array.isArray(rawOrders) || rawOrders.length === 0) {
      return [];
    }

    // Transform the data to match KdsOrder interface
    const orders: KdsOrder[] = rawOrders.map((order: any) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      tableNumber: order.tableNumber,
      createdAt: order.createdAt,
      status: order.status,
      priority: order.priority,
      items: (order.items || []).map((item: any) => ({
        id: item.id,
        productName: item.productName,
        quantity: item.quantity,
        modifiers: item.modifiers || [],
        notes: item.notes,
        station: item.station,
        status: item.status
      }))
    }));

    // Filter by station if provided
    if (station && station !== 'all' && station !== 'All Stations') {
      return orders.filter(order =>
        order.items.some(item => item.station === station)
      ).map(order => ({
        ...order,
        items: order.items.filter(item => item.station === station)
      }));
    }

    return orders;
  } catch (error) {
    console.error('[getKdsOrders] Failed to fetch orders:', error);
    return [];
  }
}

export async function updateKdsOrderStatus(orderId: string, itemId: string, status: string) {
  try {
    // Try RPC first, fall back to direct table update
    const { data, error } = await supabase.rpc('bump_kds_item', {
      p_order_id: orderId,
      p_item_id: itemId,
      p_status: status
    });

    if (error) {
      console.warn('[updateKdsOrderStatus] RPC unavailable, using direct update:', error.message);

      // Fallback: update order_items table directly
      const { data: updateData, error: updateError } = await supabase
        .from('order_items')
        .update({ status })
        .eq('id', itemId)
        .select('id');

      if (updateError) {
        console.error('[updateKdsOrderStatus] Direct update failed:', updateError);
        throw updateError;
      }

      if (!updateData || updateData.length === 0) {
        console.error('[updateKdsOrderStatus] No rows matched for item:', itemId);
        throw new Error(`No order_item found with id=${itemId}`);
      }

      // Sync parent order status based on all item statuses
      const { data: items } = await supabase
        .from('order_items')
        .select('status')
        .eq('order_id', orderId);

      if (items && items.length > 0) {
        const allServed = items.every(
          (i: any) => i.status === 'served' || i.status === 'bumped'
        );
        const allReady = items.every(
          (i: any) => i.status === 'ready' || i.status === 'served' || i.status === 'bumped'
        );
        const anyPreparing = items.some(
          (i: any) => i.status === 'preparing' || i.status === 'ready'
        );

        if (allServed) {
          await supabase
            .from('orders')
            .update({ status: 'completed' })
            .eq('id', orderId);
        } else if (allReady) {
          await supabase
            .from('orders')
            .update({ status: 'ready' })
            .eq('id', orderId);
        } else if (anyPreparing) {
          await supabase
            .from('orders')
            .update({ status: 'preparing' })
            .eq('id', orderId)
            .in('status', ['pending', 'active', 'in_progress']);
        }
      }

      // Broadcast KDS status update for POS notifications
      await broadcastKdsUpdate(orderId, itemId, status);

      return { success: true };
    }

    // Broadcast KDS status update for POS notifications
    await broadcastKdsUpdate(orderId, itemId, status);

    return { success: data?.success || true };
  } catch (error) {
    console.error('[updateKdsOrderStatus] Failed to update status:', error);
    throw error; // Re-throw so offline queue can retry
  }
}

/** Broadcast a KDS status change to POS via Supabase Realtime */
async function broadcastKdsUpdate(orderId: string, itemId: string, status: string) {
  try {
    // Fetch order details for the notification
    const { data: order } = await supabase
      .from('orders')
      .select('order_number, table_number')
      .eq('id', orderId)
      .single();

    const { data: item } = await supabase
      .from('order_items')
      .select('product_name, quantity')
      .eq('id', itemId)
      .single();

    // Must subscribe to channel before sending broadcast
    const channel = supabase.channel('kds-to-pos');
    await new Promise<void>((resolve) => {
      channel.subscribe((subStatus) => {
        if (subStatus === 'SUBSCRIBED') resolve();
      });
      // Timeout after 3s
      setTimeout(resolve, 3000);
    });

    await channel.send({
      type: 'broadcast',
      event: 'kds_update',
      payload: {
        orderId,
        itemId,
        status,
        orderNumber: order?.order_number,
        tableNumber: order?.table_number,
        productName: item?.product_name,
        quantity: item?.quantity,
        timestamp: new Date().toISOString(),
      },
    });

    supabase.removeChannel(channel);
  } catch (e) {
    // Non-critical — don't block the status update
    console.warn('[broadcastKdsUpdate] Failed:', e);
  }
}

// KDS History (for recall feature)
export async function getKdsHistory(limit: number = 20, station?: string): Promise<KdsOrder[]> {
  const clampedLimit = Math.min(Math.max(1, limit), 200);
  try {
    const { data, error } = await supabase.rpc('get_kds_history_v2', {
      p_limit: clampedLimit,
      p_station: station || null
    });

    if (error) {
      console.warn('[getKdsHistory] RPC unavailable, using direct query:', error.message);

      // Fallback: query completed/ready orders directly
      let query = supabase
        .from('orders')
        .select('*, order_items(*, products(kitchen_station))')
        .eq('outlet_id', '11111111-1111-1111-1111-111111111111')
        .in('status', ['completed', 'served', 'archived'])
        .order('created_at', { ascending: false })
        .limit(limit);

      const { data: orders, error: queryError } = await query;

      if (queryError) {
        console.error('[getKdsHistory] Direct query failed:', queryError);
        return [];
      }

      // Filter by station if provided
      let filteredOrders = orders || [];
      if (station) {
        filteredOrders = filteredOrders.filter((order: any) =>
          (order.order_items || []).some((item: any) =>
            (item.station || '').toLowerCase() === station.toLowerCase()
          )
        );
      }

      return filteredOrders.map((order: any) => ({
        id: order.id,
        orderNumber: order.order_number || order.orderNumber || 0,
        tableNumber: order.table_number || order.tableNumber,
        createdAt: order.created_at || order.createdAt,
        status: order.status,
        priority: order.priority || 'normal',
        items: (order.order_items || []).map((item: any) => ({
          id: item.id,
          productName: item.product_name || item.productName || 'Unknown',
          quantity: item.quantity || 1,
          modifiers: item.modifiers || [],
          notes: item.notes || '',
          station: item.station || item.products?.kitchen_station || 'general',
          status: item.status || 'ready'
        }))
      }));
    }

    if (!data || !Array.isArray(data)) return [];

    // Filter out orders with active statuses (e.g. recalled orders set to 'preparing')
    const ACTIVE_STATUSES = ['pending', 'preparing', 'active', 'in_progress'];

    return data
      .filter((order: any) => !ACTIVE_STATUSES.includes(order.status))
      .map((order: any) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        tableNumber: order.tableNumber,
        createdAt: order.createdAt,
        status: order.status,
        priority: order.priority,
        items: (order.items || []).map((item: any) => ({
          id: item.id,
          productName: item.productName,
          quantity: item.quantity,
          modifiers: item.modifiers || [],
          notes: item.notes,
          station: item.station,
          status: item.status
        }))
      }));
  } catch (error) {
    console.error('[getKdsHistory] Error:', error);
    return [];
  }
}

// Recall order (bring back from completed)
export async function recallOrder(orderId: string) {
  try {
    const { data, error } = await supabase.rpc('recall_kds_order', {
      p_order_id: orderId
    });

    if (error) {
      console.warn('[recallOrder] RPC unavailable, using direct update:', error.message);

      // Fallback: set order status back to 'preparing' and reset item statuses
      const { error: orderError } = await supabase
        .from('orders')
        .update({ status: 'preparing' })
        .eq('id', orderId);

      if (orderError) throw orderError;

      const { error: itemsError } = await supabase
        .from('order_items')
        .update({ status: 'preparing' })
        .eq('order_id', orderId);

      if (itemsError) throw itemsError;

      return { success: true };
    }

    // Check the RPC's returned success flag
    if (data && data.success === false) {
      throw new Error(data.error || 'Recall failed: order may not be in completed status');
    }

    return { success: true };
  } catch (error) {
    console.error('[recallOrder] Error:', error);
    throw error;
  }
}

// Get kitchen stations
export async function getStations(outletId: string) {
  try {
    const { data, error } = await supabase
      .from('kitchen_stations')
      .select('*')
      .eq('outlet_id', outletId)
      .eq('is_active', true)
      .order('name');

    if (error) throw error;

    return (data || []).map((station: any) => ({
      id: station.id,
      name: station.name,
      description: station.description,
      isActive: station.is_active,
      targetTatMinutes: station.target_tat_minutes || 15
    }));
  } catch (error) {
    console.error('[getStations] Error:', error);
    return [];
  }
}

// KDS Analytics
export async function getKdsAnalytics(outletId: string = '11111111-1111-1111-1111-111111111111') {
  try {
    const { data, error } = await supabase.rpc('get_kds_analytics', {
      p_outlet_id: outletId,
    });
    if (error) {
      console.error('[getKdsAnalytics] RPC error:', error);
      return { ordersToday: 0, completedToday: 0, avgTatSeconds: 0, stationPerformance: [] };
    }
    return data || { ordersToday: 0, completedToday: 0, avgTatSeconds: 0, stationPerformance: [] };
  } catch (error) {
    console.error('[getKdsAnalytics] Error:', error);
    return { ordersToday: 0, completedToday: 0, avgTatSeconds: 0, stationPerformance: [] };
  }
}

// Add a kitchen station
export async function addKitchenStation(outletId: string, name: string, emoji: string = '', targetTat: number = 10) {
  try {
    const { data, error } = await supabase.rpc('add_kitchen_station', {
      p_outlet_id: outletId,
      p_name: name,
      p_emoji: emoji,
      p_target_tat: targetTat,
    });
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('[addKitchenStation] Error:', error);
    throw error;
  }
}

// Delete a kitchen station
export async function deleteKitchenStation(stationId: string) {
  if (!stationId) throw new Error('Station ID is required');
  try {
    const { data, error } = await supabase.rpc('delete_kitchen_station', {
      p_station_id: stationId,
    });
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('[deleteKitchenStation] Failed to delete station');
    throw error;
  }
}

// Update a kitchen station
export async function updateKitchenStation(stationId: string, data: { name?: string; emoji?: string; targetTat?: number; isActive?: boolean }) {
  if (!stationId) throw new Error('Station ID is required');
  const { data: result, error } = await supabase.rpc('update_kitchen_station', {
    p_station_id: stationId,
    p_name: data.name ?? null,
    p_emoji: data.emoji ?? null,
    p_target_tat: data.targetTat ?? null,
    p_is_active: data.isActive ?? null,
  });
  if (error) throw error;
  return result;
}

// Get product station mappings
export async function getProductStationMappings(outletId: string = '11111111-1111-1111-1111-111111111111') {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, kitchen_station, category_id, categories(name)')
    .eq('outlet_id', outletId)
    .eq('is_active', true)
    .order('name');
  if (error) { console.error('[getProductStationMappings]', error); return []; }
  return (data || []).map((p: any) => ({
    id: p.id,
    name: p.name,
    station: p.kitchen_station || 'general',
    categoryId: p.category_id,
    categoryName: p.categories?.name || 'Uncategorized',
  }));
}

// Update product station
export async function updateProductStation(productId: string, station: string) {
  const { error } = await supabase
    .from('products')
    .update({ kitchen_station: station })
    .eq('id', productId);
  if (error) throw error;
  return true;
}

// Get KDS login sessions
export async function getKdsLoginSessions(limit: number = 50) {
  try {
    const { data, error } = await supabase.rpc('get_kds_login_sessions', { p_limit: limit });
    if (error) { console.error('[getKdsLoginSessions]', error); return []; }
    return data || [];
  } catch (err) { console.error('[getKdsLoginSessions]', err); return []; }
}

// Create KDS login session
export async function createKdsLoginSession(stationId: string, stationName: string, role: string) {
  const { data, error } = await supabase
    .from('kds_login_sessions')
    .insert({ station_id: stationId, station_name: stationName, role, is_active: true })
    .select('id')
    .single();
  if (error) { console.error('[createKdsLoginSession]', error); return null; }
  return data?.id;
}

// End KDS login session
export async function endKdsLoginSession(sessionId: string): Promise<boolean> {
  if (!sessionId) return false;
  const { error } = await supabase
    .from('kds_login_sessions')
    .update({ is_active: false, logout_at: new Date().toISOString() })
    .eq('id', sessionId);
  if (error) { console.error('[endKdsLoginSession] Failed to end session'); return false; }
  return true;
}

// Kitchen Shifts
export async function getKitchenShifts(outletId: string = '11111111-1111-1111-1111-111111111111') {
  try {
    const { data, error } = await supabase.rpc('get_kitchen_shifts', { p_outlet_id: outletId });
    if (error) { console.error('[getKitchenShifts]', error); return []; }
    return data || [];
  } catch (err) { console.error('[getKitchenShifts]', err); return []; }
}

export async function addKitchenShift(outletId: string, name: string, startTime: string, endTime: string, days: string[] = ['mon','tue','wed','thu','fri','sat','sun']) {
  if (!name || name.trim().length === 0) throw new Error('Shift name is required');
  if (name.trim().length > 50) throw new Error('Shift name must be under 50 characters');
  if (!days || days.length === 0) throw new Error('At least one day must be selected');
  const { data, error } = await supabase.rpc('add_kitchen_shift', {
    p_outlet_id: outletId,
    p_name: name,
    p_start_time: startTime,
    p_end_time: endTime,
    p_days: days,
  });
  if (error) throw error;
  return data;
}

export async function updateKitchenShift(shiftId: string, data: { name?: string; startTime?: string; endTime?: string; days?: string[]; isActive?: boolean }) {
  if (!shiftId) throw new Error('Shift ID is required');
  const { data: result, error } = await supabase.rpc('update_kitchen_shift', {
    p_shift_id: shiftId,
    p_name: data.name ?? null,
    p_start_time: data.startTime ?? null,
    p_end_time: data.endTime ?? null,
    p_days: data.days ?? null,
    p_is_active: data.isActive ?? null,
  });
  if (error) throw error;
  return result;
}

export async function deleteKitchenShift(shiftId: string) {
  if (!shiftId) throw new Error('Shift ID is required');
  const { data, error } = await supabase.rpc('delete_kitchen_shift', { p_shift_id: shiftId });
  if (error) throw error;
  return data;
}

// Discounts - Stubbed
export async function getDiscounts() {
  return [] as Discount[];
}

// Staff
export async function getStaff() {
  const { data, error } = await supabase.from('staff').select('*').order('name');
  if (error) throw error;

  return data.map((s: any) => ({
    id: s.id,
    name: s.name,
    phone: s.phone || '',
    role: s.role,
    isActive: s.is_active,
    outletId: s.outlet_id
  })) as Staff[];
}

export async function createStaff(data: { name: string; phone: string; role: string; pin: string; outletId: string }) {
  // Route through edge function — it hashes the PIN and uses service role key
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const token = typeof window !== 'undefined' ? (localStorage.getItem('sb-access-token') || localStorage.getItem('maa_token')) : null;

  const res = await fetch(`${supabaseUrl}/functions/v1/staff`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      apikey: anonKey,
    },
    body: JSON.stringify({
      name: data.name,
      phone: data.phone,
      role: data.role,
      pin: data.pin,
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Failed to create staff');
  }

  return json.data as Staff;
}

export async function updateStaff(id: string, data: Partial<Staff> & { pin?: string }) {
  // Route through edge function — it hashes the PIN and uses service role key
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const token = typeof window !== 'undefined' ? (localStorage.getItem('sb-access-token') || localStorage.getItem('maa_token')) : null;

  const body: Record<string, unknown> = {};
  if (data.name !== undefined) body.name = data.name;
  if (data.phone !== undefined) body.phone = data.phone;
  if (data.role !== undefined) body.role = data.role;
  if (data.pin !== undefined) body.pin = data.pin;
  if (data.isActive !== undefined) body.is_active = data.isActive;

  const res = await fetch(`${supabaseUrl}/functions/v1/staff/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      apikey: anonKey,
    },
    body: JSON.stringify(body),
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Failed to update staff');
  }

  return json.data as Staff;
}

// Shifts - Stubbed
// Shifts - Implemented
export async function getActiveShift(outletId: string) {
  const { data, error } = await supabase
    .from('shifts')
    .select('*, staff(name)')
    .eq('outlet_id', outletId)
    .eq('status', 'open')
    .maybeSingle();

  if (error && error.code !== 'PGRST116') console.error('Error fetching shift:', error);
  if (!data) return null;

  return {
    id: data.id,
    staffId: data.staff_id,
    staffName: data.staff?.name,
    outletId: data.outlet_id,
    openedAt: data.opened_at,
    openingCash: data.opening_cash,
    status: 'open'
  } as Shift;
}

export async function openShift(data: { staffId: string, outletId: string, openingCash: number }) {
  const { data: shift, error } = await supabase.from('shifts').insert({
    staff_id: data.staffId,
    outlet_id: data.outletId,
    opening_cash: data.openingCash,
    status: 'open',
    opened_at: new Date().toISOString()
  }).select().single();

  if (error) throw error;
  return shift as any;
}

export async function closeShift(shiftId: string, cash: number) {
  const { data: shift, error } = await supabase.from('shifts').update({
    closing_cash: cash,
    status: 'closed',
    closed_at: new Date().toISOString()
  }).eq('id', shiftId).select().single();

  if (error) throw error;
  return shift as any;
}

export async function getShiftHistory(outletId: string) {
  const { data, error } = await supabase
    .from('shifts')
    .select('*, staff(name)')
    .eq('outlet_id', outletId)
    .eq('status', 'closed')
    .order('closed_at', { ascending: false });

  if (error) {
    console.error('Error fetching shift history:', error);
    return [];
  }

  return data.map((s: any) => ({
    id: s.id,
    staffId: s.staff_id,
    staffName: s.staff?.name,
    outletId: s.outlet_id,
    openedAt: s.opened_at,
    closedAt: s.closed_at,
    openingCash: s.opening_cash,
    closingCash: s.closing_cash,
    status: s.status
  })) as Shift[];
}


// ==========================================
// Stock / Inventory
// ==========================================

export async function getStockItems() {
  await ensureSession();
  const { data, error } = await supabase
    .from('stock_items')
    .select('*, variants:stock_variants(*)')
    .eq('is_active', true)
    .order('name');
  if (error) throw error;

  return data.map((i: any) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    currentStock: i.current_stock,
    minStock: i.min_stock,
    unit: i.unit,
    pricePerPiece: i.price_per_piece,
    piecesPerPack: i.pieces_per_pack,
    sellPrice: i.sell_price,
    costPrice: i.cost_price || 0,
    nightSurchargePct: i.night_surcharge_rs || 0,
    sku: i.sku,
    status: (i.current_stock <= (i.min_stock || 5)) ? (i.current_stock <= (i.min_stock || 5) * 0.2 ? 'critical' : 'low') : 'ok',
    variants: i.variants?.map((v: any) => ({
      id: v.id,
      stockItemId: v.stock_item_id,
      name: v.name,
      piecesPerPack: v.pieces_per_pack,
      sellPrice: v.sell_price,
      currentStock: v.current_stock,
      isActive: v.is_active
    })) || []
  })) as StockItem[];
}

// Legacy getInventoryReport removed - replaced by Supabase implementation below

export async function createStockItem(data: CreateStockItemRequest) {
  await ensureSession();
  const dbData = {
    name: data.name,
    category: data.category,
    sell_price: data.sellPrice,
    cost_price: data.costPrice,
    current_stock: data.currentStock,
    price_per_piece: data.pricePerPiece,
    pieces_per_pack: data.piecesPerPack,
    min_stock: data.minStock,
    night_surcharge_rs: data.nightSurchargePct,
    sku: data.sku,
    unit: data.unit || 'pc',
    type: data.type || 'sellable'
  };

  const { data: item, error } = await supabase.from('stock_items').insert(dbData).select().single();
  if (error) throw error;

  let createdVariants: any[] = [];
  if (data.variants && data.variants.length > 0) {
    const variantsData = data.variants.map(v => ({
      stock_item_id: item.id,
      name: v.name,
      pieces_per_pack: v.piecesPerPack || 1, // Ensure mapping
      sell_price: v.sellPrice || 0,
      current_stock: v.currentStock || 0
    }));

    const { data: variants, error: vError } = await supabase.from('stock_variants').insert(variantsData).select();
    if (vError) console.error('Failed to create variants:', vError); // Don't block main item creation
    else createdVariants = variants;
  }

  // Auto-sync for Cigarettes (case-insensitive check for common typos)
  const isCigaretteCat = ['cigarettes', 'cigerretes', 'cigarretes', 'cigarette'].includes(data.category?.toLowerCase() || '');
  if (isCigaretteCat) {
    await syncCigarettesToMenu(item, createdVariants);
  } else if (data.type !== 'ingredient' && data.sellPrice && data.sellPrice > 0) {
    // Non-cigarette sellable items: sync to menu with direct stock link (no recipe)
    await syncSimpleItemToMenu(item);
  }

  return { success: true, item: item as any, variants: createdVariants };
}

// Helper to auto-create Menu Products for Cigarettes
// Helper to auto-create Menu Products for Cigarettes (Consolidated Version)
export async function syncCigarettesToMenu(item: any, variants: any[]) {
  try {
    // 1. Get/Create "Cigarettes" Menu Category
    // 1. Get/Create "Cigarettes" Menu Category (Case Insensitive)
    // Fetch ALL categories matching 'cigarette%' to detect and merge duplicates
    const { data: allCatRows } = await supabase.from('categories')
      .select('id, is_active')
      .ilike('name', 'cigarette%');

    let cat: { id: string } | null = null;

    if (!allCatRows || allCatRows.length === 0) {
      // No category exists — create one
      const { data: newCat, error: catError } = await supabase
        .from('categories')
        .insert({ name: 'Cigarettes', sort_order: 1, is_active: true })
        .select('id')
        .single();
      if (catError) throw new Error('Could not create Cigarettes category');
      cat = newCat;
    } else if (allCatRows.length === 1) {
      // Exactly one — just ensure it's active
      cat = allCatRows[0];
      await supabase.from('categories').update({ is_active: true, sort_order: 1 }).eq('id', cat.id);
    } else {
      // Duplicates exist — pick the active one (or first), migrate products, delete the rest
      const canonical = allCatRows.find(c => c.is_active) ?? allCatRows[0];
      const duplicateIds = allCatRows.filter(c => c.id !== canonical.id).map(c => c.id);

      // Move all products from duplicate categories to the canonical one
      await supabase.from('products')
        .update({ category_id: canonical.id })
        .in('category_id', duplicateIds);

      // Delete duplicate categories
      await supabase.from('categories').delete().in('id', duplicateIds);

      // Ensure canonical is active
      await supabase.from('categories').update({ is_active: true, sort_order: 1 }).eq('id', canonical.id);
      cat = canonical;
    }

    // 2. Prepare Consolidated Data
    const packVariations = (variants || []).map(v => ({
      name: v.name.toLowerCase().includes('10') ? '10 Pack' : '20 Pack',
      price: v.sell_price,
      piecesPerPack: v.pieces_per_pack || 10
    }));

    // Clean brand name from "20 Pack" or "10 Pack" etc.
    const cleanName = item.name.replace(/ \d+ pack/i, '').replace(/ pack of \d+/i, '').replace(/ pack/i, '').replace(/ \d+s/i, '').trim();

    const productData = {
      name: cleanName,
      price: item.sell_price,
      category_id: cat.id,
      is_available: true,
      is_archived: false,
      outlet_id: item.outlet_id,
      kitchen_station: null,
      is_veg: true,
      price_per_piece: item.price_per_piece,
      pieces_per_pack: item.pieces_per_pack || 20,
      image_url: item.image_url,
      night_surcharge_rs: item.night_surcharge_rs || 0,
      pack_variations: packVariations
    };

    // Find if a consolidated product already exists (matching cleanName)
    const { data: existingRows } = await supabase.from('products').select('id').eq('name', cleanName).limit(1);
    const existing = existingRows?.[0] ?? null;

    let prodId;
    if (existing) {
      await supabase.from('products').update(productData).eq('id', existing.id);
      prodId = existing.id;
    } else {
      const { data: prod } = await supabase.from('products').insert(productData).select('id').single();
      prodId = prod?.id;
    }

    if (prodId) {
      // Set direct stock link on product (used by RPC for variant deduction fallback)
      await supabase.from('products').update({ stock_item_id: item.id }).eq('id', prodId);

      // Ensure Recipe exists (standard 1 unit of stock item)
      const { data: rect } = await supabase.from('recipes').select('id').eq('product_id', prodId).maybeSingle();
      if (!rect) {
        await supabase.from('recipes').insert({
          product_id: prodId,
          ingredient_id: item.id,
          quantity: 1
        });
      }
    }

    // 3. CLEANUP: Deactivate any OLD variant-specific cards (e.g., "Brand 10 Pack")
    if (variants && variants.length > 0) {
      const variantNames = variants.map(v => `${item.name} ${v.name}`);
      await supabase.from('products').update({ is_available: false }).in('name', variantNames);
    }
    // Also cleanup old (Loose) cards (Disabled to prevent accidental hiding)
    // await supabase.from('products').update({ is_available: false }).ilike('name', `${item.name} (Loose)%`);

  } catch (err) {
    console.error('Failed to sync consolidated cigarettes:', err);
    throw err; // Re-throw so callers can show user-visible error
  }
}



// Sync a non-cigarette sellable stock item to the menu with a direct stock link.
// Creates or updates a product matching the stock item name + sets stock_item_id
// so the create_order_with_inventory RPC can auto-deduct on sale without a recipe.
export async function syncSimpleItemToMenu(item: any) {
  try {
    // Get or create a menu category matching the stock category
    const { data: catRows2 } = await supabase.from('categories')
      .select('id')
      .ilike('name', item.category)
      .limit(1);
    let cat = catRows2?.[0] ?? null;

    if (!cat) {
      const { data: newCat, error: catError } = await supabase
        .from('categories')
        .insert({ name: item.category, sort_order: 90, is_active: true })
        .select('id')
        .single();
      if (catError || !newCat) return; // Non-fatal: category creation failed
      cat = newCat;
    } else {
      // Ensure existing category is active
      await supabase.from('categories').update({ is_active: true }).eq('id', cat.id);
    }

    const productData = {
      name: item.name,
      price: item.sell_price || 0,
      category_id: cat.id,
      is_available: true,
      is_archived: false,
      outlet_id: item.outlet_id || null,
      is_veg: true,
      stock_item_id: item.id,
    };

    // Upsert by name — preserve existing product if already there
    const { data: existingRows2 } = await supabase
      .from('products')
      .select('id')
      .eq('name', item.name)
      .limit(1);
    const existing = existingRows2?.[0] ?? null;

    if (existing) {
      await supabase.from('products')
        .update({ price: productData.price, stock_item_id: item.id, is_available: true, is_archived: false })
        .eq('id', existing.id);
    } else {
      await supabase.from('products').insert(productData);
    }
  } catch (err) {
    console.error('[syncSimpleItemToMenu] Failed:', err);
    // Non-fatal — stock item was created successfully; menu sync failed
  }
}

export interface StockCategory {
  id: string;
  name: string;
  type: 'sellable' | 'ingredient' | 'both';
  icon?: string;
  hasNightPricing: boolean;
}

// Placeholder exports to satisfy interfaces
// Real implementation for Ingredients
export async function getIngredients() {
  const { data, error } = await supabase
    .from('stock_items')
    .select('*')
    .eq('type', 'ingredient')
    .eq('is_active', true)
    .order('name');

  if (error) throw error;

  return data.map((i: any) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    unit: i.unit,
    currentStock: i.current_stock,
    minStock: i.min_stock,
    costPerUnit: i.cost_price
  })) as Ingredient[];
}

export async function createIngredient(data: any) {
  // reusing createStockItem but ensuring type is ingredient
  const result = await createStockItem({
    ...data,
    type: 'ingredient',
    sellPrice: 0,
    pricePerPiece: 0,
    piecesPerPack: 1
  });
  return { success: true, ingredient: result.item };
}
export async function updateStock(id: string, qty: number, reason: string) { return { success: true }; }
// Real implementation for Stock Categories
export async function getStockCategories() {
  const { data, error } = await supabase.from('stock_categories').select('*').order('name');
  if (error) throw error;
  return data.map((c: any) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    icon: c.icon,
    hasNightPricing: c.has_night_pricing
  })) as StockCategory[];
}

export async function createStockCategory(data: CreateStockCategoryRequest) {
  const { data: cat, error } = await supabase.from('stock_categories').insert({
    name: data.name,
    type: data.type || 'both',
    icon: data.icon,
    has_night_pricing: data.hasNightPricing
  }).select().single();

  if (error) throw error;

  return {
    success: true,
    category: {
      id: cat.id,
      name: cat.name,
      type: cat.type,
      icon: cat.icon,
      hasNightPricing: cat.has_night_pricing
    } as StockCategory
  };
}
export async function restockItem(data: { stockItemId: string, variantId?: string, quantity: number, notes?: string }) {
  // 1. Log the transaction
  const { error: txError } = await supabase.from('inventory_transactions').insert({
    stock_item_id: data.stockItemId,
    variant_id: data.variantId,
    type: 'purchase', // Restock counts as purchase/inward
    quantity: data.quantity,
    notes: data.notes
  });
  if (txError) throw txError;

  // 2. Update the stock count
  if (data.variantId) {
    // Update variant stock
    const { error } = await supabase.rpc('increment_variant_stock', {
      p_variant_id: data.variantId,
      p_qty: data.quantity
    });
    // Fallback if RPC missing: fetch, add, update (less safe but works for MVP)
    if (error) {
      // Manual update
      const { data: v } = await supabase.from('stock_variants').select('current_stock').eq('id', data.variantId).single();
      if (v) {
        await supabase.from('stock_variants').update({ current_stock: (v.current_stock || 0) + data.quantity }).eq('id', data.variantId);
      }
    }
  } else {
    // Update main item stock
    const { error: rpcError } = await supabase.rpc('increment_stock', {
      p_item_id: data.stockItemId,
      p_qty: data.quantity
    });
    if (rpcError) {
      // Manual fallback
      const { data: i } = await supabase.from('stock_items').select('current_stock').eq('id', data.stockItemId).single();
      if (i) {
        await supabase.from('stock_items').update({ current_stock: (i.current_stock || 0) + data.quantity }).eq('id', data.stockItemId);
      }
    }
  }

  return { success: true };
}

export async function updateStockItem(id: string, data: any) {
  await ensureSession();
  const dbData = {
    name: data.name,
    category: data.category,
    sell_price: data.sellPrice,
    cost_price: data.costPrice,
    current_stock: data.currentStock,
    price_per_piece: data.pricePerPiece,
    pieces_per_pack: data.piecesPerPack,
    min_stock: data.minStock,
    night_surcharge_rs: data.nightSurchargePct,
    sku: data.sku,
    unit: data.unit || 'pc'
  };

  const { error } = await supabase.from('stock_items').update(dbData).eq('id', id);
  if (error) throw error;

  // Handle variants if provided
  if (data.variants && Array.isArray(data.variants)) {
    // Strategy: Delete existing and re-create
    await supabase.from('stock_variants').delete().eq('stock_item_id', id);

    if (data.variants.length > 0) {
      const variantsData = data.variants.map((v: any) => ({
        stock_item_id: id,
        name: v.name,
        pieces_per_pack: v.piecesPerPack || 1,
        sell_price: v.sellPrice || 0,
        current_stock: v.currentStock || 0
      }));
      await supabase.from('stock_variants').insert(variantsData);
    }
  }

  // Re-sync to menu (same logic as addStockItem)
  const isCigaretteCat = ['cigarettes', 'cigerretes', 'cigarretes', 'cigarette'].includes(data.category?.toLowerCase() || '');
  if (isCigaretteCat) {
    // Fetch updated variants to pass to sync
    const { data: updatedVariants } = await supabase
      .from('stock_variants')
      .select('*')
      .eq('stock_item_id', id);
    const itemForSync = {
      id,
      name: data.name,
      sell_price: data.sellPrice,
      price_per_piece: data.pricePerPiece,
      pieces_per_pack: data.piecesPerPack,
      night_surcharge_rs: data.nightSurchargePct || 0,
      outlet_id: data.outlet_id || null,
      image_url: data.imageUrl || null,
    };
    await syncCigarettesToMenu(itemForSync, updatedVariants || []);
  } else if (data.type !== 'ingredient' && data.sellPrice && data.sellPrice > 0) {
    // Non-cigarette: update directly-linked product
    try {
      await supabase.from('products')
        .update({ name: data.name, price: data.sellPrice, is_available: true })
        .eq('stock_item_id', id);
    } catch (err) {
      console.error('Failed to sync non-cigarette price update to menu:', err);
    }
  }

  return { success: true };
}
export async function deleteStockItem(id: string) {
  await ensureSession();
  try {
    // 1. Get the item details first (need the name for name-based cleanup)
    const { data: item } = await supabase.from('stock_items').select('name').eq('id', id).single();

    // 2. Find linked products via recipes (Standard Sync)
    const { data: linkedProducts } = await supabase
      .from('recipes')
      .select('product_id')
      .eq('ingredient_id', id);

    const productIds = new Set<string>();
    if (linkedProducts) linkedProducts.forEach(p => productIds.add(p.product_id));

    // 3. Proactive Cleanup for Cigarettes (Name-based Sync)
    // Sometimes Loose variants lose their recipe link during consolidation, 
    // or we want to be extra sure everything related to "Marlboro Gold" is gone.
    if (item?.name) {
      const { data: namedProducts } = await supabase
        .from('products')
        .select('id')
        .ilike('name', `%${item.name}%`);

      if (namedProducts) namedProducts.forEach(p => productIds.add(p.id));
    }

    if (productIds.size > 0) {
      const idsArray = Array.from(productIds);
      // Soft-delete these products (set is_available to false)
      await supabase.from('products').update({ is_available: false }).in('id', idsArray);

      // Remove the recipe links
      await supabase.from('recipes').delete().in('product_id', idsArray);
    }

    // 4. Delete inventory transactions first (foreign key constraint)
    await supabase.from('inventory_transactions').delete().eq('stock_item_id', id);

    // 5. Delete variants (foreign key constraint)
    await supabase.from('stock_variants').delete().eq('stock_item_id', id);

    // 6. Hard delete the stock item
    const { error } = await supabase.from('stock_items').delete().eq('id', id);
    if (error) throw error;

    // Verify it was actually deleted
    const { data: check } = await supabase.from('stock_items').select('id').eq('id', id).maybeSingle();
    if (check) {
      throw new Error('Delete failed — item still exists. Check database permissions.');
    }

    return { success: true };
  } catch (err) {
    console.error('Failed to delete stock item and sync:', err);
    throw err;
  }
}
export async function logWastage(data: { stockItemId: string, quantity: number, reason: string, staffId?: string, outletId?: string }) {
  await ensureSession();
  const { error } = await supabase.from('inventory_transactions').insert({
    stock_item_id: data.stockItemId,
    outlet_id: data.outletId || null,
    type: 'wastage',
    quantity: -data.quantity, // deduction
    notes: data.reason,
    staff_id: data.staffId
  });

  if (error) throw error;

  // Update stock
  const { error: updateError } = await supabase.rpc('increment_stock', {
    p_item_id: data.stockItemId,
    p_qty: -data.quantity
  });

  if (updateError) {
    // Manual fallback
    const { data: i } = await supabase.from('stock_items').select('current_stock').eq('id', data.stockItemId).single();
    if (i) {
      await supabase.from('stock_items').update({ current_stock: (i.current_stock || 0) - data.quantity }).eq('id', data.stockItemId);
    }
  }

  return { success: true };
}

export async function getWastageLog() {
  const { data, error } = await supabase
    .from('inventory_transactions')
    .select('*, stock_items(name, unit)')
    .eq('type', 'wastage')
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data.map((t: any) => ({
    id: t.id,
    stockItemId: t.stock_item_id,
    itemName: t.stock_items?.name || 'Unknown',
    quantity: Math.abs(t.quantity), // show positive in log
    reason: t.notes,
    date: t.created_at,
    unit: t.stock_items?.unit
  })) as WastageLog[];
}
export async function getWastageLogPaged(filters?: {
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}): Promise<Page<WastageLog>> {
  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 30;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase
    .from('inventory_transactions')
    .select('*, stock_items(name, unit)', { count: 'exact' })
    .eq('type', 'wastage')
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters?.startDate) {
    q = q.gte('created_at', filters.startDate);
  }
  if (filters?.endDate) {
    q = q.lte('created_at', filters.endDate);
  }

  const { data, error, count } = await q;
  if (error) throw error;

  const total = count ?? 0;
  return {
    items: (data ?? []).map((t: any) => ({
      id: t.id,
      stockItemId: t.stock_item_id,
      itemName: t.stock_items?.name || 'Unknown',
      quantity: Math.abs(t.quantity),
      reason: t.notes,
      date: t.created_at,
      unit: t.stock_items?.unit
    })) as WastageLog[],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getPurchaseOrders() {
  const { data, error } = await supabase
    .from('purchase_orders')
    .select('*, items:purchase_order_items(*)')
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('Purchase orders table might be missing', error);
    return [] as PurchaseOrder[];
  }

  return data.map((p: any) => ({
    id: p.id,
    supplierId: p.supplier_id || 'unknown',
    supplierName: p.supplier_name,
    status: p.status,
    totalAmount: p.total_amount,
    createdAt: p.created_at,
    items: p.items?.map((i: any) => ({
      ingredientId: i.stock_item_id,
      quantity: i.quantity,
      unitCost: i.unit_cost
    })) || []
  })) as PurchaseOrder[];
}

export async function createPurchaseOrder(data: any) {
  // 1. Create Header
  const { data: po, error } = await supabase.from('purchase_orders').insert({
    supplier_name: data.supplierName,
    status: 'ordered',
    total_amount: data.totalAmount,
    outlet_id: data.outletId // specific to current outlet
  }).select().single();

  if (error) throw error;

  // 2. Create Items
  if (data.items && data.items.length > 0) {
    const items = data.items.map((i: any) => ({
      purchase_order_id: po.id,
      stock_item_id: i.ingredientId,
      quantity: i.quantity,
      unit_cost: i.unitCost
    }));
    const { error: itemsError } = await supabase.from('purchase_order_items').insert(items);
    if (itemsError) console.error('Failed to create PO items', itemsError);
  }

  return po as any;
}
// ==========================================
// Aggregators (Swiggy/Zomato)
// ==========================================
export interface AggregatorOrder {
  id: string;
  platform: 'swiggy' | 'zomato';
  externalOrderId: string;
  customerName: string;
  items: { name: string; quantity: number; price: number }[];
  total: number;
  status: 'pending' | 'accepted' | 'preparing' | 'ready' | 'picked_up';
  createdAt: string;
}

export async function getAggregatorOrders() {
  return [] as AggregatorOrder[];
}

export async function updateAggregatorOrderStatus(orderId: string, status: string) {
  return { success: true };
}
// Duplicate and dangling getAnalytics removed
export async function getRolePermissions() { return {} as RolePermissions; }
export async function getOutletSettings(outletId: string): Promise<OutletSettings | null> {
  await ensureSession();
  const { data, error } = await supabase
    .from('outlets')
    .select('id, name, address, phone, gst_number, fssai_number, logo_url, order_format, social_links, operating_hours, menu_link_url, settings')
    .eq('id', outletId)
    .maybeSingle();

  if (error) {
    console.error('[getOutletSettings] Error:', error);
    return null;
  }
  if (!data) return null;

  const s = data.settings || {};
  return {
    id: data.id,
    name: data.name || '',
    address: data.address || '',
    phone: data.phone || '',
    email: s.email || '',
    gstNumber: data.gst_number || '',
    fssaiNumber: data.fssai_number || '',
    logoUrl: data.logo_url || '',
    orderFormat: data.order_format || '#{SEQ}',
    socialLinks: data.social_links || {},
    operatingHours: data.operating_hours || {},
    taxRate: s.tax_rate ?? 5,
    serviceChargeRate: s.service_charge_rate ?? 0,
    currency: s.currency || 'INR',
    timezone: s.timezone || 'Asia/Kolkata',
    printerEnabled: s.printer_enabled ?? false,
    kdsEnabled: s.kds_enabled ?? false,
    aggregatorEnabled: s.aggregator_enabled ?? false,
    menuLinkUrl: data.menu_link_url || s.menu_link_url || '',
    khataSettings: s.khata_settings || undefined,
  };
}
export async function updateOutletSettings(outletId: string, settings: Partial<OutletSettings>): Promise<OutletSettings | null> {
  // Validate social links are HTTPS URLs
  if (settings.socialLinks) {
    const links = settings.socialLinks as Record<string, string>;
    for (const [key, url] of Object.entries(links)) {
      if (url && url.trim() !== '' && !/^https?:\/\//i.test(url)) {
        throw new Error(`Social link "${key}" must be a valid URL starting with http:// or https://`);
      }
    }
  }

  const { data: existing } = await supabase
    .from('outlets')
    .select('settings')
    .eq('id', outletId)
    .single();

  const currentSettings = existing?.settings || {};
  const updatedSettings = {
    ...currentSettings,
    email: settings.email ?? currentSettings.email,
    tax_rate: settings.taxRate ?? currentSettings.tax_rate,
    service_charge_rate: settings.serviceChargeRate ?? currentSettings.service_charge_rate,
    currency: settings.currency ?? currentSettings.currency,
    timezone: settings.timezone ?? currentSettings.timezone,
    printer_enabled: settings.printerEnabled ?? currentSettings.printer_enabled,
    kds_enabled: settings.kdsEnabled ?? currentSettings.kds_enabled,
    aggregator_enabled: settings.aggregatorEnabled ?? currentSettings.aggregator_enabled,
    menu_link_url: settings.menuLinkUrl ?? currentSettings.menu_link_url,
    khata_settings: settings.khataSettings ?? currentSettings.khata_settings,
  };

  const updateFields: Record<string, any> = { settings: updatedSettings };
  if (settings.name !== undefined) updateFields.name = settings.name;
  if (settings.address !== undefined) updateFields.address = settings.address;
  if (settings.phone !== undefined) updateFields.phone = settings.phone;
  if (settings.fssaiNumber !== undefined) updateFields.fssai_number = settings.fssaiNumber;
  if (settings.logoUrl !== undefined) updateFields.logo_url = settings.logoUrl;
  if (settings.orderFormat !== undefined) updateFields.order_format = settings.orderFormat;
  if (settings.socialLinks !== undefined) updateFields.social_links = settings.socialLinks;
  if (settings.operatingHours !== undefined) updateFields.operating_hours = settings.operatingHours;
  if (settings.menuLinkUrl !== undefined) updateFields.menu_link_url = settings.menuLinkUrl;

  // Ensure we have a valid authenticated session before updating
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session) {
    console.warn('[updateOutletSettings] No auth session — attempting refresh');
    const { error: refreshErr } = await supabase.auth.refreshSession();
    if (refreshErr) {
      console.error('[updateOutletSettings] Session refresh failed:', refreshErr);
      throw new Error('Not authenticated. Please log out and log back in.');
    }
  }

  const { data: updated, error } = await supabase
    .from('outlets')
    .update(updateFields)
    .eq('id', outletId)
    .select();

  if (error) {
    console.error('[updateOutletSettings] Error:', error);
    throw new Error(error.message || 'Failed to update outlet settings');
  }

  if (!updated || updated.length === 0) {
    console.error('[updateOutletSettings] Update returned 0 rows — likely blocked by RLS');
    throw new Error('Settings could not be saved. Please log out and log back in, then try again.');
  }

  return getOutletSettings(outletId);
}

// ==========================================
// Order Number Sequencing
// ==========================================
export async function getNextOrderNumber(outletId: string, format?: string): Promise<string> {
  const { data, error } = await supabase.rpc('next_order_number', {
    p_outlet_id: outletId,
    p_format: format || '#{SEQ}',
  });
  if (error) {
    console.error('[getNextOrderNumber] RPC error:', error);
    return `#${Date.now()}`; // Fallback
  }
  return data as string;
}

// ==========================================
// Logo Upload
// ==========================================
export async function uploadOutletLogo(outletId: string, file: File): Promise<string> {
  // Validate file type and size
  const allowedTypes = ['image/png', 'image/jpeg'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Invalid file type. Only PNG and JPEG are allowed.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('File too large. Maximum size is 2MB.');
  }

  const ext = file.name.split('.').pop() || 'png';
  const path = `${outletId}/logo.${ext}`;

  const { error } = await supabase.storage
    .from('outlet-logos')
    .upload(path, file, { upsert: true, contentType: file.type });

  if (error) {
    console.error('[uploadOutletLogo] Upload error:', error);
    throw new Error(error.message || 'Failed to upload logo');
  }

  const { data: urlData } = supabase.storage
    .from('outlet-logos')
    .getPublicUrl(path);

  // Update outlet record with new logo URL
  await supabase.from('outlets').update({ logo_url: urlData.publicUrl }).eq('id', outletId);

  return urlData.publicUrl;
}

// ==========================================
// Payment Settings
// ==========================================
export async function getPaymentSettings(outletId: string): Promise<PaymentSettings | null> {
  const { data, error } = await supabase
    .from('payment_settings')
    .select('*')
    .eq('outlet_id', outletId)
    .maybeSingle();

  if (error) {
    console.error('[getPaymentSettings] Error:', error);
    return null;
  }

  return data as PaymentSettings | null;
}

export async function updatePaymentSettings(outletId: string, settings: Partial<PaymentSettings>): Promise<PaymentSettings> {
  const { data, error } = await supabase
    .from('payment_settings')
    .upsert(
      {
        outlet_id: outletId,
        upi_enabled: settings.upi_enabled ?? true,
        upi_address: settings.upi_address ?? '',
        upi_merchant_name: settings.upi_merchant_name ?? '',
        night_start_hour: settings.night_start_hour ?? 22,
        night_end_hour: settings.night_end_hour ?? 6,
        razorpay_enabled: settings.razorpay_enabled ?? false,
        razorpay_key_id: settings.razorpay_key_id ?? '',
      },
      { onConflict: 'outlet_id' }
    )
    .select()
    .single();

  if (error) {
    console.error('[updatePaymentSettings] Error:', error);
    throw new Error(error.message || 'Failed to update payment settings');
  }

  return data as PaymentSettings;
}


// ==========================================
// Types (Re-exported)
// ==========================================
// ... (User, Product, Category, etc. are defined via file content re-write)
// We need to keep the interfaces to avoid breaking app

export interface User {
  id: string;
  name: string;
  role: 'waiter' | 'captain' | 'manager' | 'admin';
  phone: string;
  outletId: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  loyaltyPoints: number;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate?: string;
  tier?: string;
  outletId?: string;
}

export async function getCustomers(query?: string) {
  await ensureSession();
  // Fetch latest 100 customers (filtering client-side for robustness)
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    console.error('Failed to fetch customers:', error);
    throw error;
  }

  let mappedCustomers = data.map((c: any) => ({
    id: c.id,
    name: c.name || 'Unknown',
    phone: c.phone,
    email: c.email,
    loyaltyPoints: c.loyalty_points || 0,
    totalOrders: c.total_visits || 0,
    totalSpent: parseFloat(c.total_spent || '0'),
    lastOrderDate: c.last_visit,
    tier: c.tier || 'Bronze',
    outletId: c.outlet_id
  })) as Customer[];

  // Client-side Filter
  if (query) {
    const q = query.toLowerCase();
    mappedCustomers = mappedCustomers.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q)
    );
  }

  return mappedCustomers;
}

export async function getCustomersPaged(filters?: {
  query?: string;
  page?: number;
  pageSize?: number;
}): Promise<Page<Customer>> {
  await ensureSession();
  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 30;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let q = supabase
    .from('customers')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters?.query) {
    q = q.or(`name.ilike.%${filters.query}%,phone.ilike.%${filters.query}%`);
  }

  const { data, error, count } = await q;
  if (error) {
    console.error('Failed to fetch customers (paged):', error);
    throw error;
  }

  const total = count ?? 0;
  return {
    items: (data ?? []).map((c: any) => ({
      id: c.id,
      name: c.name || 'Unknown',
      phone: c.phone,
      email: c.email,
      loyaltyPoints: c.loyalty_points || 0,
      totalOrders: c.total_visits || 0,
      totalSpent: parseFloat(c.total_spent || '0'),
      lastOrderDate: c.last_visit,
      tier: c.tier || 'Bronze',
      outletId: c.outlet_id
    })) as Customer[],
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function saveCustomer(customer: Partial<Customer>) {
  // Try to Upsert
  const { data, error } = await supabase.from('customers').upsert({
    phone: customer.phone,
    name: customer.name,
    outlet_id: customer.outletId
  }, { onConflict: 'phone' }).select().single();

  if (error) {
    // If error is unique constraint violation (duplicate key), fetch existing
    if (error.code === '23505') {
      const { data: existing, error: fetchError } = await supabase
        .from('customers')
        .select('*')
        .eq('phone', customer.phone!)
        .single();

      if (fetchError) throw fetchError;

      // Map and return existing
      return {
        id: existing.id,
        name: existing.name,
        phone: existing.phone,
        loyaltyPoints: existing.loyalty_points || 0,
        totalOrders: existing.total_visits || 0,
        totalSpent: parseFloat(existing.total_spent || '0'),
        tier: existing.tier || 'Bronze',
        outletId: existing.outlet_id
      } as Customer;
    }
    throw error;
  }

  // Map returned data
  return {
    id: data.id,
    name: data.name,
    phone: data.phone,
    loyaltyPoints: data.loyalty_points || 0,
    totalOrders: data.total_visits || 0,
    totalSpent: parseFloat(data.total_spent || '0'),
    tier: data.tier || 'Bronze',
    outletId: data.outlet_id
  } as Customer;
}
export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  categoryId: string;
  categoryName?: string;
  isVeg: boolean;
  isAvailable: boolean;
  kitchenStation: 'hot' | 'cold' | 'bar' | 'prep';
  imageUrl?: string;
  modifiers?: Modifier[];
  pricePerPiece?: number;
  piecesPerPack?: number;
  nightSurcharge?: number;
  minOrderQty?: number; // Minimum quantity per add-to-cart action (default 1)
  guestMinQty?: number;       // guest_min_qty (default 1)
  guestMaxQty?: number | null; // guest_max_qty (null = no limit)
  posMaxQty?: number | null;  // pos_max_qty (null = no limit)
  packVariations?: { name: string; price: number; piecesPerPack: number }[];
}

export interface Category {
  id: string;
  name: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
  nightSurchargePct?: number;
  defaultGuestMinQty?: number;
  defaultGuestMaxQty?: number | null;
  defaultPosMinQty?: number;
  defaultPosMaxQty?: number | null;
}
export interface Modifier { id: string; name: string; price: number; isRequired?: boolean; type?: string; groupName?: string; stockItemId?: string; variantId?: string; }
export type TableStatus = 'free' | 'occupied' | 'reserved' | 'dirty';
export interface Table { id: string; number: string; capacity: number; status: TableStatus; currentOrderId?: string; section?: string; posX?: number; posY?: number; }
export interface OrderItem { productId: string; productName: string; quantity: number; unitPrice: number; saleUnit?: 'pack' | 'piece'; piecesPerPack?: number; variantId?: string; modifiers?: Modifier[]; notes?: string; status?: 'pending' | 'preparing' | 'ready' | 'served'; }
export interface CreateOrderRequest { outletId: string; tableId?: string; customerId?: string; staffId: string; orderType: 'dine_in' | 'takeaway' | 'delivery' | 'aggregator'; items: OrderItem[]; notes?: string; discountAmount?: number; discountType?: 'percentage' | 'fixed'; subtotal?: number; tax?: number; total?: number; guestPhone?: string; paymentMethod?: string; paymentStatus?: string; }
export interface CreateOrderResponse { success: boolean; orderId: string; orderNumber: number; total: number; }
export interface Order { id: string; orderNumber: number; tableId?: string; customerId?: string; orderType: string; status: string; items: OrderItem[]; subtotal: number; tax: number; discount: number; total: number; createdAt: string; guestPhone?: string; notes?: string; paymentMethod?: string; paymentStatus?: string; }
export interface KdsOrder { id: string; orderNumber: number; tableNumber?: string; items: KdsOrderItem[]; createdAt: string; priority: 'normal' | 'rush'; }
export interface KdsOrderItem { id: string; productName: string; quantity: number; modifiers?: string[]; notes?: string; station: string; status: 'pending' | 'preparing' | 'ready'; }
export interface Discount { id: string; name: string; type: 'percentage' | 'fixed'; value: number; isActive: boolean; }
export interface Staff { id: string; name: string; phone: string; role: string; isActive: boolean; outletId: string; }

export interface InventoryTransaction {
  id: string;
  type: 'sale' | 'purchase' | 'wastage' | 'adjustment';
  quantity: number;
  notes?: string;
  createdAt: string;
  itemName?: string;
}

export interface InventoryReport {
  date: string;
  summary: {
    totalItems: number;
    totalSold: number;
    totalPurchased: number;
    totalWasted: number;
    lowStockCount: number;
  };
  byCategory: Record<string, { count: number; totalStock: number }>;
  lowStockItems: any[];
  transactions: InventoryTransaction[];
}

export interface GuestProfile {
  phone: string;
  name: string;
  address?: string;
  totalOrders?: number;
  lastVisit?: string;
}

export async function getGuestByPhone(phone: string): Promise<GuestProfile | null> {
  const { data, error } = await supabase
    .from('guest_profiles')
    .select('*')
    .eq('phone', phone)
    .maybeSingle();

  if (error) {
    console.error('Error fetching guest:', error);
    return null;
  }

  if (!data) return null;

  return {
    phone: data.phone,
    name: data.name,
    address: data.address,
    totalOrders: data.total_orders,
    lastVisit: data.last_visit
  };
}

// Duplicate removed


export async function getInventoryReport(date: string): Promise<InventoryReport> {
  const startDate = new Date(date);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(date);
  endDate.setHours(23, 59, 59, 999);

  const startIso = startDate.toISOString();
  const endIso = endDate.toISOString();

  // 1. Fetch Transactions for the Date
  const { data: history, error: historyError } = await supabase
    .from('stock_history')
    .select(`
      id,
      action_type,
      quantity_change,
      notes,
      created_at,
      stock_item_id,
      stock_items (name)
    `)
    .gte('created_at', startIso)
    .lte('created_at', endIso)
    .order('created_at', { ascending: false });

  if (historyError) throw historyError;

  // 2. Fetch Current Stock Status (Snapshot)
  const { data: stockItems, error: stockError } = await supabase
    .from('stock_items')
    .select('id, category, current_stock, min_stock, name');

  if (stockError) throw stockError;

  // 3. Process Transactions
  const transactions: InventoryTransaction[] = history.map((h: any) => ({
    id: h.id,
    type: h.action_type as any, // 'sale' | 'purchase' | 'wastage' | 'adjustment'
    quantity: h.quantity_change,
    notes: h.notes,
    createdAt: h.created_at,
    itemName: h.stock_items?.name || 'Unknown Item'
  }));

  // Summary from Transactions
  const summary = {
    totalItems: stockItems.length,
    totalSold: 0,
    totalPurchased: 0,
    totalWasted: 0,
    lowStockCount: 0
  };

  transactions.forEach(t => {
    if (t.type === 'sale') summary.totalSold += Math.abs(t.quantity);
    if (t.type === 'purchase') summary.totalPurchased += t.quantity;
    if (t.type === 'wastage') summary.totalWasted += Math.abs(t.quantity);
  });

  // 4. Process Stock Status
  const byCategory: Record<string, { count: number; totalStock: number }> = {};
  const lowStockItems: any[] = [];

  stockItems.forEach((item: any) => {
    // Low Stock
    if (item.current_stock <= item.min_stock) {
      summary.lowStockCount++;
      lowStockItems.push({
        id: item.id,
        name: item.name,
        currentStock: item.current_stock,
        minStock: item.min_stock,
        category: item.category
      });
    }

    // Category Stats
    const cat = item.category || 'Uncategorized';
    if (!byCategory[cat]) byCategory[cat] = { count: 0, totalStock: 0 };
    byCategory[cat].count++;
    byCategory[cat].totalStock += item.current_stock;
  });

  return {
    date,
    summary,
    byCategory,
    lowStockItems,
    transactions
  };
}

export interface Shift { id: string; staffId: string; staffName: string; outletId: string; openedAt: string; closedAt?: string; openingCash: number; closingCash?: number; status: 'open' | 'closed'; }
export interface Ingredient { id: string; name: string; category: string; unit: string; currentStock: number; minStock: number; costPerUnit: number; }
export interface WastageLog { id: string; stockItemId: string; itemName: string; quantity: number; reason: string; date: string; unit?: string; staffName?: string; }
export interface PurchaseOrder { id: string; supplierId: string; supplierName: string; items: { ingredientId: string; quantity: number; unitCost: number }[]; status: 'draft' | 'ordered' | 'received' | 'cancelled'; totalAmount: number; createdAt: string; }
export interface StockVariant { id: string; stockItemId: string; name: string; quantityInPack: number; piecesPerPack?: number; priceMultiplier: number; sellPrice?: number; currentStock: number; sku?: string; isActive: boolean; }
export interface StockItem { id: string; outletId: string; category: string; name: string; sku?: string; description?: string; unit: string; piecesPerPack?: number; currentStock: number; minStock: number; costPrice: number; pricePerPiece?: number; sellPrice: number; nightSurchargePct: number; imageUrl?: string; isActive: boolean; variants: StockVariant[]; totalStock: number; status: 'ok' | 'low' | 'critical'; }
export interface CreateStockItemRequest { category: string; name: string; sku?: string; description?: string; unit?: string; piecesPerPack?: number; currentStock?: number; minStock?: number; costPrice?: number; sellPrice: number; pricePerPiece?: number; nightSurchargePct?: number; imageUrl?: string; type?: string; variants?: { name: string; quantityInPack?: number; piecesPerPack?: number; sellPrice?: number; priceMultiplier?: number; currentStock?: number; sku?: string; }[]; }
export interface CreateStockCategoryRequest { name: string; type?: string; icon?: string; hasNightPricing?: boolean; }

export interface AggregatorOrder { id: string; platform: 'swiggy' | 'zomato' | 'other'; externalOrderId: string; customerName: string; items: { name: string; quantity: number; price: number }[]; total: number; status: 'pending' | 'accepted' | 'preparing' | 'ready' | 'picked_up'; createdAt: string; }
export interface AnalyticsData { totalRevenue: number; grossSales?: number; netSales?: number; totalTax?: number; totalDiscount?: number; totalOrders: number; averageOrderValue: number; topProducts: { name: string; quantity: number; revenue: number }[]; }
export interface RolePermissions { [role: string]: string[]; }
export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  google?: string;
  zomato?: string;
  swiggy?: string;
}

export interface OperatingHours {
  alwaysOpen?: boolean;
  [day: string]: { open: string; close: string; closed?: boolean } | boolean | undefined;
}

export interface OutletSettings { id: string; name: string; address: string; phone: string; email: string; gstNumber: string; fssaiNumber: string; logoUrl: string; orderFormat: string; socialLinks: SocialLinks; operatingHours: OperatingHours; taxRate: number; serviceChargeRate: number; currency: string; timezone: string; printerEnabled: boolean; kdsEnabled: boolean; aggregatorEnabled: boolean; menuLinkUrl: string; khataSettings?: { defaultCreditLimit: number; overdueDays: number; autoRemind: boolean }; printerConfig?: { receipt?: { type: string; address?: string; host?: string; port?: number; name: string; id: string }; kot?: { type: string; address?: string; host?: string; port?: number; name: string; id: string } }; }

export interface PaymentSettings {
  id?: string;
  outlet_id: string;
  upi_enabled: boolean;
  upi_address: string;
  upi_merchant_name: string;
  razorpay_enabled: boolean;
  razorpay_key_id: string;
  night_start_hour?: number;
  night_end_hour?: number;
}

// Utility to fix missing images, consolidate brands, and sync surge prices
// Utility to fix missing images, consolidate brands, and sync surge prices
export async function bulkFixItemImages() {
  const { PRODUCT_DATABASE } = await import('./product_db');

  // 1. Get products, active stock, and recipes
  const [
    { data: prods, error: pErr },
    { data: activeStock, error: sErr },
    { data: recipes, error: rErr }
  ] = await Promise.all([
    supabase.from('products').select('*'),
    supabase.from('stock_items').select('*').eq('is_active', true),
    supabase.from('recipes').select('*')
  ]);

  if (pErr || sErr || rErr) throw (pErr || sErr || rErr);

  const activeStockMap = new Map(activeStock.map(s => [s.id, s]));
  const deactivations = new Set<string>();
  const reActivations = new Set<string>();
  const updates: any[] = [];
  const groupMap = new Map<string, any[]>();

  for (const p of prods) {
    const brandData = PRODUCT_DATABASE.find((db: any) => p.name.toLowerCase().includes(db.brand.toLowerCase()));

    if (brandData) {
      // Find matching variant
      const variant = (brandData.variants as string[]).find(v => p.name.toLowerCase().includes(v.toLowerCase())) || 'Regular';
      const groupKey = `${brandData.brand} ${variant}`;

      const list = groupMap.get(groupKey) || [];
      list.push({ product: p, brandData, variant });
      groupMap.set(groupKey, list);
    } else {
      // Non-cigarette orphan check
      if (p.is_available) {
        const productRecipes = recipes.filter(r => r.product_id === p.id);
        if (productRecipes.length > 0) {
          const hasInactiveIngredient = productRecipes.some(r => !activeStockMap.has(r.ingredient_id));
          if (hasInactiveIngredient) deactivations.add(p.id);
        }
      }
    }
  }

  for (const [key, members] of groupMap.entries()) {
    // Sort shortest name first to pick the "cleanest" candidate
    members.sort((a, b) => a.product.name.length - b.product.name.length);
    const mainMember = members.find(m => !m.product.name.toLowerCase().includes('10')) || members[0];
    const mainProduct = mainMember.product;
    const brandData = mainMember.brandData;
    const variant = mainMember.variant;

    const variations: any[] = [];
    const mainRecipe = recipes.find(r => r.product_id === mainProduct.id);
    const linkedStock = mainRecipe ? activeStockMap.get(mainRecipe.ingredient_id) : null;

    // Force normalized name (e.g. "Marlboro Gold")
    const cleanName = key.trim();

    // Box image from DB
    const targetImg = (brandData.images as any)?.[variant] || brandData.images?.default;

    for (const m of members) {
      if (m.product.id === mainProduct.id) continue;

      const p = m.product;
      const pieces = p.name.includes('10') ? 10 : (p.name.toLowerCase().includes('loose') ? 1 : 20);

      if (pieces > 1) {
        variations.push({
          name: p.name.includes('10') ? '10 Pack' : '20 Pack',
          price: p.price,
          piecesPerPack: pieces
        });
      }
      if (p.is_available) deactivations.add(p.id);
    }

    updates.push(supabase.from('products').update({
      name: cleanName,
      pack_variations: variations,
      image_url: targetImg,
      night_surcharge_rs: linkedStock?.night_surcharge_rs || 0,
      price_per_piece: linkedStock?.price_per_piece || mainProduct.price_per_piece,
      is_available: true
    }).eq('id', mainProduct.id));

    reActivations.add(mainProduct.id);
  }

  if (updates.length > 0) await Promise.all(updates);
  if (deactivations.size > 0) await supabase.from('products').update({ is_available: false }).in('id', Array.from(deactivations));
  if (reActivations.size > 0) await supabase.from('products').update({ is_available: true }).in('id', Array.from(reActivations));

  return { success: true, fixedCount: updates.length, cleanedCount: deactivations.size, recoveredCount: reActivations.size };
}

// ==========================================
// Surge Config
// ==========================================
export interface SurgeConfig {
  isEnabled: boolean;
  surgePercentage: number;
  startHour: number;
  endHour: number;
  excludedCategories: string[];
}

export async function getSurgeConfig(): Promise<SurgeConfig> {
  const { data, error } = await supabase
    .from('surge_config')
    .select('*')
    .single();

  if (error || !data) {
    // Return default config if no config in DB
    return {
      isEnabled: true,
      surgePercentage: 20,
      startHour: 0,
      endHour: 6,
      excludedCategories: []
    };
  }

  return {
    isEnabled: data.is_enabled,
    surgePercentage: data.surge_percentage,
    startHour: data.start_hour,
    endHour: data.end_hour,
    excludedCategories: data.excluded_categories || []
  };
}

// ==========================================
// Stock History Management
// ==========================================

export interface StockHistoryEntry {
  id: string;
  stockItemId: string;
  itemName: string;
  variantId: string | null;
  variantName: string | null;
  actionType: string;
  quantityBefore: number;
  quantityAfter: number;
  quantityChange: number;
  unitCost: number | null;
  unitPrice: number | null;
  staffId: string | null;
  staffName: string | null;
  orderId: string | null;
  notes: string | null;
  createdAt: string;
}

export interface StockHistoryFilters {
  stockItemId?: string;
  actionType?: string;
  staffId?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
}

export async function getStockHistory(filters: StockHistoryFilters = {}): Promise<StockHistoryEntry[]> {
  let query = supabase
    .from('stock_history')
    .select(`
      *,
      stock_items!inner(name, category),
      stock_variants(name),
      staff(name)
    `)
    .order('created_at', { ascending: false });

  if (filters.stockItemId) {
    query = query.eq('stock_item_id', filters.stockItemId);
  }
  if (filters.actionType) {
    query = query.eq('action_type', filters.actionType);
  }
  if (filters.staffId) {
    query = query.eq('staff_id', filters.staffId);
  }
  if (filters.dateFrom) {
    query = query.gte('created_at', filters.dateFrom);
  }
  if (filters.dateTo) {
    query = query.lte('created_at', filters.dateTo);
  }
  if (filters.limit) {
    query = query.limit(filters.limit);
  }
  if (filters.offset) {
    query = query.range(filters.offset, filters.offset + (filters.limit || 50) - 1);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((h: any) => ({
    id: h.id,
    stockItemId: h.stock_item_id,
    itemName: h.stock_items?.name || 'Unknown',
    variantId: h.variant_id,
    variantName: h.stock_variants?.name || null,
    actionType: h.action_type,
    quantityBefore: h.quantity_before,
    quantityAfter: h.quantity_after,
    quantityChange: h.quantity_change,
    unitCost: h.unit_cost,
    unitPrice: h.unit_price,
    staffId: h.staff_id,
    staffName: h.staff?.name || null,
    orderId: h.order_id,
    notes: h.notes,
    createdAt: h.created_at
  }));
}

export interface StockInsights {
  totalItems: number;
  totalStockValueCost: number;
  totalStockValueRetail: number;
  potentialProfit: number;
  lowStockCount: number;
  noMovementCount: number;
  topSellers: { name: string; soldCount: number }[];
  slowMovers: { name: string; daysSinceMovement: number }[];
  consumptionByDay: { date: string; quantity: number }[];
}

export async function getStockInsights(): Promise<StockInsights> {
  // Get basic stock data
  const { data: stockData, error: stockError } = await supabase
    .from('stock_items')
    .select('id, name, current_stock, cost_price, sell_price, min_stock')
    .eq('is_active', true);

  if (stockError) throw stockError;

  const items = stockData || [];
  const totalItems = items.length;
  const totalStockValueCost = items.reduce((sum, i) => sum + (i.current_stock * (i.cost_price || 0)), 0);
  const totalStockValueRetail = items.reduce((sum, i) => sum + (i.current_stock * (i.sell_price || 0)), 0);
  const potentialProfit = totalStockValueRetail - totalStockValueCost;
  const lowStockCount = items.filter(i => i.current_stock <= (i.min_stock || 0)).length;

  // Top sellers (last 30 days)
  const { data: salesData } = await supabase
    .from('stock_history')
    .select('stock_item_id, quantity_change, stock_items(name)')
    .eq('action_type', 'sale')
    .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

  const salesByItem: Record<string, { name: string; total: number }> = {};
  (salesData || []).forEach((s: any) => {
    const id = s.stock_item_id;
    if (!salesByItem[id]) {
      salesByItem[id] = { name: s.stock_items?.name || 'Unknown', total: 0 };
    }
    salesByItem[id].total += Math.abs(s.quantity_change);
  });

  const topSellers = Object.values(salesByItem)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)
    .map(s => ({ name: s.name, soldCount: s.total }));

  // Slow movers (no movement in 7+ days)
  const { data: lastMovements } = await supabase
    .from('stock_history')
    .select('stock_item_id, created_at, stock_items(name)')
    .order('created_at', { ascending: false });

  const lastMoveByItem: Record<string, { name: string; date: Date }> = {};
  (lastMovements || []).forEach((m: any) => {
    if (!lastMoveByItem[m.stock_item_id]) {
      lastMoveByItem[m.stock_item_id] = { name: m.stock_items?.name || 'Unknown', date: new Date(m.created_at) };
    }
  });

  const now = new Date();
  const slowMovers = Object.entries(lastMoveByItem)
    .map(([id, { name, date }]) => ({
      name,
      daysSinceMovement: Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
    }))
    .filter(s => s.daysSinceMovement >= 7)
    .sort((a, b) => b.daysSinceMovement - a.daysSinceMovement)
    .slice(0, 10);

  const noMovementCount = slowMovers.length;

  // Consumption by day (last 7 days)
  const consumptionByDay: { date: string; quantity: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const dateStr = date.toISOString().split('T')[0];
    const nextDate = new Date(date.getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const { data: dayData } = await supabase
      .from('stock_history')
      .select('quantity_change')
      .eq('action_type', 'sale')
      .gte('created_at', dateStr)
      .lt('created_at', nextDate);

    const total = (dayData || []).reduce((sum: number, d: any) => sum + Math.abs(d.quantity_change), 0);
    consumptionByDay.push({ date: dateStr, quantity: total });
  }

  return {
    totalItems,
    totalStockValueCost,
    totalStockValueRetail,
    potentialProfit,
    lowStockCount,
    noMovementCount,
    topSellers,
    slowMovers,
    consumptionByDay
  };
}

export interface StockAlert {
  id: string;
  stockItemId: string | null;
  itemName: string | null;
  alertType: string;
  threshold: number;
  daysThreshold: number | null;
  isActive: boolean;
  isTriggered: boolean;
  lastTriggeredAt: string | null;
}

export async function getStockAlerts(): Promise<StockAlert[]> {
  const { data, error } = await supabase
    .from('stock_alerts')
    .select(`*, stock_items(name)`)
    .eq('is_active', true);

  if (error) throw error;

  return (data || []).map((a: any) => ({
    id: a.id,
    stockItemId: a.stock_item_id,
    itemName: a.stock_items?.name || null,
    alertType: a.alert_type,
    threshold: a.threshold,
    daysThreshold: a.days_threshold,
    isActive: a.is_active,
    isTriggered: a.is_triggered,
    lastTriggeredAt: a.last_triggered_at
  }));
}

export async function createStockAlert(data: {
  stockItemId?: string;
  alertType: string;
  threshold: number;
  daysThreshold?: number;
}) {
  const { error } = await supabase.from('stock_alerts').insert({
    stock_item_id: data.stockItemId || null,
    alert_type: data.alertType,
    threshold: data.threshold,
    days_threshold: data.daysThreshold || null,
    is_active: true
  });

  if (error) throw error;
  return { success: true };
}

export async function deleteStockAlert(id: string) {
  const { error } = await supabase.from('stock_alerts').delete().eq('id', id);
  if (error) throw error;

  // Verify it was actually deleted (RLS can silently skip deletes)
  const { data: check } = await supabase.from('stock_alerts').select('id').eq('id', id).maybeSingle();
  if (check) throw new Error('Delete failed — alert still exists. Check database permissions.');

  return { success: true };
}

export interface PriceHistoryEntry {
  id: string;
  stockItemId: string;
  itemName: string;
  oldCostPrice: number | null;
  newCostPrice: number | null;
  oldSellPrice: number | null;
  newSellPrice: number | null;
  changedBy: string | null;
  reason: string | null;
  createdAt: string;
}

export async function getPriceHistory(stockItemId?: string): Promise<PriceHistoryEntry[]> {
  let query = supabase
    .from('price_history')
    .select(`*, stock_items(name), staff(name)`)
    .order('created_at', { ascending: false })
    .limit(100);

  if (stockItemId) {
    query = query.eq('stock_item_id', stockItemId);
  }

  const { data, error } = await query;
  if (error) throw error;

  return (data || []).map((p: any) => ({
    id: p.id,
    stockItemId: p.stock_item_id,
    itemName: p.stock_items?.name || 'Unknown',
    oldCostPrice: p.old_cost_price,
    newCostPrice: p.new_cost_price,
    oldSellPrice: p.old_sell_price,
    newSellPrice: p.new_sell_price,
    changedBy: p.staff?.name || null,
    reason: p.reason,
    createdAt: p.created_at
  }));
}

// ==========================================
// Customer Insights
// ==========================================
export interface CustomerStats {
  totalVisits: number;
  totalSpent: number;
  averageBill: number;
  lastVisit: string | null;
  visitsThisWeek: number;
  visitsThisMonth: number;
  preferredTime: string; // "Morning", "Afternoon", "Evening"
  visitsByDay: Record<string, number>; // { "Mon": 5, "Tue": 2 ... }
  visitsByHour: Record<string, number>; // { "11 AM": 2, "7 PM": 5 ... }
  recentOrders: {
    id: string;
    orderNumber: string;
    date: string;
    total: number;
    paymentMethod: string;
  }[];
}

export async function getCustomerStats(customerId: string): Promise<CustomerStats> {
  await ensureSession();
  // 1. Fetch Orders History
  const { data: orders, error } = await supabase
    .from('orders')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false })
    .limit(100); // Analyze last 100 orders for better stats

  if (error) throw error;

  if (!orders || orders.length === 0) {
    return {
      totalVisits: 0,
      totalSpent: 0,
      averageBill: 0,
      lastVisit: null,
      visitsThisWeek: 0,
      visitsThisMonth: 0,
      preferredTime: 'N/A',
      visitsByDay: {},
      visitsByHour: {},
      recentOrders: []
    };
  }

  // 2. Aggregate Data
  const now = new Date();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  let totalSpent = 0;
  let visitsThisWeek = 0;
  let visitsThisMonth = 0;

  // Timing analysis
  const timeSlots = { morning: 0, afternoon: 0, evening: 0 }; // < 12, 12-17, > 17
  const dayCounts: Record<string, number> = { 'Sun': 0, 'Mon': 0, 'Tue': 0, 'Wed': 0, 'Thu': 0, 'Fri': 0, 'Sat': 0 };
  const hourCounts: Record<string, number> = {};

  orders.forEach(order => {
    const date = new Date(order.created_at);
    totalSpent += parseFloat(order.total_amount || 0);

    if (date >= oneWeekAgo) visitsThisWeek++;
    if (date >= startOfMonth) visitsThisMonth++;

    const hour = date.getHours();

    // Day of Week
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayName = days[date.getDay()];
    dayCounts[dayName] = (dayCounts[dayName] || 0) + 1;

    // Hour Slot
    const hourLabel = hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`;
    hourCounts[hourLabel] = (hourCounts[hourLabel] || 0) + 1;

    // Time of Day
    if (hour < 12) timeSlots.morning++;
    else if (hour < 17) timeSlots.afternoon++;
    else timeSlots.evening++;
  });

  // Determine preferred time
  let preferredTime = 'Evening';
  if (timeSlots.morning > timeSlots.afternoon && timeSlots.morning > timeSlots.evening) preferredTime = 'Morning';
  else if (timeSlots.afternoon > timeSlots.morning && timeSlots.afternoon > timeSlots.evening) preferredTime = 'Afternoon';

  // Sort hour counts to get top 3 or just pass all
  // We'll pass raw hourly data for UI to visualize or pick top

  // 3. Format Recent Orders (Top 5)
  const recentOrders = orders.slice(0, 5).map(o => ({
    id: o.id,
    orderNumber: o.order_number?.toString() || '#',
    date: new Date(o.created_at).toLocaleDateString(),
    total: parseFloat(o.total_amount || 0),
    paymentMethod: o.payment_method || 'Cash'
  }));

  return {
    totalVisits: orders.length,
    totalSpent,
    averageBill: orders.length > 0 ? totalSpent / orders.length : 0,
    lastVisit: orders[0].created_at,
    visitsThisWeek,
    visitsThisMonth,
    preferredTime,
    visitsByDay: dayCounts,
    visitsByHour: hourCounts,
    recentOrders
  };
}

// ==========================================
// Staff Performance
// ==========================================
export interface StaffPerformance {
  id: string;
  name: string;
  role: string;
  orders: number;
  revenue: number;
  tips: number;
  avgTime: string; // "15m"
  rating: number; // Placeholder
  hoursWorked: number;
  isOnShift: boolean;
}

export async function getStaffPerformance(range: 'today' | 'week' | 'month'): Promise<StaffPerformance[]> {
  // 1. Determine Date Range
  const now = new Date();
  let startDate = new Date();

  if (range === 'today') {
    startDate.setHours(0, 0, 0, 0);
  } else if (range === 'week') {
    startDate.setDate(now.getDate() - 7);
  } else {
    startDate.setDate(1); // 1st of month
  }
  const dateIso = startDate.toISOString();

  // 2. Fetch Data in Parallel
  const [staffRes, ordersRes, shiftsRes] = await Promise.all([
    supabase.from('staff').select('*').eq('is_active', true),
    supabase.from('orders').select('*').gte('created_at', dateIso).not('status', 'eq', 'cancelled'),
    supabase.from('shifts').select('*').gte('clock_in', dateIso)
  ]);

  if (staffRes.error) throw staffRes.error;
  const staff = staffRes.data || [];
  const orders = ordersRes.data || [];
  const shifts = shiftsRes.data || [];

  // 3. Aggregate Metrics per Staff
  return staff.map(s => {
    // A. Financials
    const staffOrders = orders.filter(o => o.staff_id === s.id);
    const revenue = staffOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);

    // B. Speed (Avg completion time)
    // Naive calc: timestamp diff. In real world, complex if shifts span days.
    let totalMinutes = 0;
    let timedOrders = 0;
    staffOrders.forEach(o => {
      if (o.created_at && o.updated_at) {
        const start = new Date(o.created_at).getTime();
        const end = new Date(o.updated_at).getTime();
        if (end > start) {
          totalMinutes += (end - start) / 1000 / 60;
          timedOrders++;
        }
      }
    });
    const avgMinutes = timedOrders > 0 ? Math.round(totalMinutes / timedOrders) : 0;

    // C. Attendance
    const staffShifts = shifts.filter(sh => sh.staff_id === s.id);
    let hoursWorked = 0;
    let isOnShift = false;

    // Check strict current status query for 'isOnShift' if needed, 
    // but here we can infer from open shifts or a separate query.
    // For aggregate, 'hoursWorked' is sum of completed shifts + current duration of active shifts.
    staffShifts.forEach(sh => {
      const clockIn = new Date(sh.clock_in).getTime();
      const clockOut = sh.clock_out ? new Date(sh.clock_out).getTime() : Date.now();

      hoursWorked += (clockOut - clockIn) / 1000 / 60 / 60; // in Hours

      if (!sh.clock_out) isOnShift = true; // Still active
    });

    return {
      id: s.id,
      name: s.name,
      role: s.role,
      orders: staffOrders.length,
      revenue,
      tips: 0, // No column yet
      avgTime: avgMinutes > 0 ? `${avgMinutes}m` : '-',
      rating: 5.0, // Placeholder
      hoursWorked: parseFloat(hoursWorked.toFixed(1)),
      isOnShift
    };
  });
}

// ==========================================
// Business Intelligence (Analytics)
// ==========================================
export interface BIAnalyticsData {
  todaySales: number;
  grossSales: number;
  netSales: number;
  totalTax: number;
  totalDiscount: number;
  ordersToday: number;
  avgOrderValue: number;
  activeTables: number;
  hourlySales: { label: string; value: number }[];
  paymentMethods: { label: string; value: number; color: string }[];
  topItems: { label: string; value: number }[];
  categoryPerformance: { label: string; value: number }[];
  staffPerformance: { name: string; orders: number; sales: number }[];
  comparisons: { sales: number; orders: number; avgValue: number };
}

export async function getAnalytics(
  period: 'today' | 'week' | 'month' | 'custom',
  customStart?: Date,
  customEnd?: Date
): Promise<BIAnalyticsData> {

  // 1. Determine Date Range
  const now = new Date();
  let startDate = new Date();
  let searchEnd = new Date();
  searchEnd.setHours(23, 59, 59, 999);

  if (period === 'custom' && customStart && customEnd) {
    startDate = customStart;
    searchEnd = customEnd;
    searchEnd.setHours(23, 59, 59, 999);
  } else if (period === 'today') {
    startDate.setHours(0, 0, 0, 0);
  } else if (period === 'week') {
    startDate.setDate(now.getDate() - 7);
  } else {
    startDate.setDate(1); // 1st of month
  }

  const startIso = startDate.toISOString();
  const endIso = searchEnd.toISOString();

  // Comparison Range (Previous Period)
  const duration = searchEnd.getTime() - startDate.getTime();
  const prevStart = new Date(startDate.getTime() - duration);
  const prevEnd = new Date(searchEnd.getTime() - duration);

  // 2. Fetch Data
  // NOTE: Orders are created with status='pending' (for KDS) and payment_status='completed'/'credit'.
  // Filtering by payment_status captures all paid orders regardless of KDS completion.
  const [ordersRes, tablesRes, prevOrdersRes, staffRes] = await Promise.all([
    // Current Period Orders — all paid (completed or credit/borrow)
    supabase.from('orders')
      .select('*, order_items(*)')
      .gte('created_at', startIso)
      .lte('created_at', endIso)
      .in('payment_status', ['completed', 'credit'])
      .neq('status', 'cancelled'),

    // Active Tables (Snapshot, not historical)
    supabase.from('tables').select('*').eq('status', 'occupied'),

    // Previous Period Orders (for Comparison)
    supabase.from('orders')
      .select('total_amount, id')
      .gte('created_at', prevStart.toISOString())
      .lte('created_at', prevEnd.toISOString())
      .in('payment_status', ['completed', 'credit'])
      .neq('status', 'cancelled'),

    // Staff Names (for mapping)
    supabase.from('staff').select('id, name')
  ]);

  if (ordersRes.error) throw ordersRes.error;

  const orders = ordersRes.data || [];
  const prevOrders = prevOrdersRes.data || [];
  const activeTables = tablesRes.data?.length || 0;
  const staffMap = new Map((staffRes.data || []).map(s => [s.id, s.name]));

  // 3. Aggregate Metrics
  const totalSales = orders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const totalTax = orders.reduce((sum, o) => sum + (o.tax_amount || 0), 0);
  const totalDiscount = orders.reduce((sum, o) => sum + (o.discount_amount || 0), 0);
  const totalOrders = orders.length;
  const avgOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;

  // Previous Period Metrics
  const prevSales = prevOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const prevCount = prevOrders.length;
  const prevAvg = prevCount > 0 ? prevSales / prevCount : 0;

  // Caclulate Change %
  const calcChange = (curr: number, prev: number) => prev === 0 ? 0 : Math.round(((curr - prev) / prev) * 100);

  // 4. Trend Analysis
  // Hourly Sales
  const hourlyMap = new Map<number, number>();
  orders.forEach(o => {
    const hour = new Date(o.created_at).getHours();
    hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + (o.total_amount || 0));
  });

  // Fill 24h or relevant range
  const hourlySales = Array.from({ length: 24 }, (_, i) => ({
    label: i === 0 ? '12 AM' : i < 12 ? `${i} AM` : i === 12 ? '12 PM' : `${i - 12} PM`,
    value: hourlyMap.get(i) || 0
  })).filter(h => h.value > 0); // Optimization: only show hours with sales? Or keep all? Keeping all might be cleaner for chart.
  // Actually, let's keep all for chart continuity, but maybe strip empty tails if needed. 
  // For BarChart component simplicity, passing all 24h might crowd it if on mobile. 
  // Let's pass non-zero hours sorted.
  const denseHourly = Array.from(hourlyMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([h, val]) => ({
      label: h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`,
      value: val
    }));


  // Payment Methods
  const methodMap = new Map<string, number>();
  orders.forEach(o => {
    const method = o.payment_method || 'Cash';
    methodMap.set(method, (methodMap.get(method) || 0) + 1); // Count occurrences
  });
  const paymentMethods = Array.from(methodMap.entries()).map(([label, value], i) => ({
    label,
    value,
    color: ['#6366f1', '#10b981', '#f59e0b', '#ec4899'][i % 4]
  }));

  // 5. Deep Breakdown (Items, Categories, Staff)
  const itemMap = new Map<string, number>();
  const catRevenueMap = new Map<string, number>();

  orders.forEach(o => {
    o.order_items?.forEach((i: any) => {
      // Top items by quantity sold
      const name = i.product_name || 'Unknown';
      itemMap.set(name, (itemMap.get(name) || 0) + (i.quantity || 1));

      // Category revenue — use category field if present, else infer from sale_unit
      const cat = i.category || (i.sale_unit === 'pack' || i.sale_unit === 'piece' ? 'Cigarettes' : 'Other');
      catRevenueMap.set(cat, (catRevenueMap.get(cat) || 0) + (i.total_price || 0));
    });
  });

  const topItems = Array.from(itemMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, value]) => ({ label, value }));

  const categoryPerformance = Array.from(catRevenueMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));

  // Staff Performance
  const staffPerfMap = new Map<string, { orders: number, sales: number }>();
  orders.forEach(o => {
    const name = staffMap.get(o.staff_id) || 'Unknown';
    const curr = staffPerfMap.get(name) || { orders: 0, sales: 0 };
    curr.orders += 1;
    curr.sales += (o.total_amount || 0);
    staffPerfMap.set(name, curr);
  });

  const staffPerformance = Array.from(staffPerfMap.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 5);

  // grossSales = revenue before discounts were applied
  // netSales   = revenue after discounts (what was actually collected, before tax)
  const grossSales = totalSales + totalDiscount;
  const netSales = totalSales - totalTax;

  return {
    todaySales: totalSales,
    grossSales,
    netSales,
    totalTax,
    totalDiscount,
    ordersToday: totalOrders,
    avgOrderValue,
    activeTables,
    hourlySales: denseHourly.length > 0 ? denseHourly : [],
    paymentMethods,
    topItems,
    categoryPerformance,
    staffPerformance,
    comparisons: {
      sales: calcChange(totalSales, prevSales),
      orders: calcChange(totalOrders, prevCount),
      avgValue: calcChange(avgOrderValue, prevAvg)
    }
  };
}
export interface CreateGuestOrderRequest {
  outletId: string;
  staffId: string | null;  // null for guest orders (staff_id FK is nullable)
  orderType: 'dine_in' | 'takeaway' | 'delivery';
  items: CartItem[];
  total: number;
  guestPhone?: string;
  paymentStatus?: 'pending' | 'completed' | 'failed';
  paymentMethod?: string;
  transactionId?: string;
  notes?: string;
}

// Add CartItem if missing
export interface CartItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  variantId?: string; // Add variant support
  saleUnit?: 'pack' | 'piece';
}

export async function createGuestOrder(order: CreateGuestOrderRequest, profile: GuestProfile) {
  // 1. Create/Update Guest Profile
  //    Upsert first so the guest_phone FK on orders is satisfied.
  //    Errors here are logged but should not silently allow a broken order insert.
  const { error: profileError } = await supabase
    .from('guest_profiles')
    .upsert({
      phone: profile.phone,
      name: profile.name,
      address: profile.address,
      last_visit: new Date().toISOString()
    }, { onConflict: 'phone' });

  if (profileError) {
    // Surface this error — a silently failing profile upsert will break the
    // guest_phone FK on the orders insert.
    console.error('[createGuestOrder] Guest profile upsert failed:', profileError);
    throw new Error(`Guest profile could not be saved: ${profileError.message}`);
  }

  // 2. Build items payload for the RPC (same shape as the POS flow)
  //    The create_order_with_inventory RPC handles: order insert, order_items insert,
  //    recipe lookup, stock_items decrement, and inventory_transactions insert.
  const itemsJson = order.items.map(item => ({
    product_id: item.productId,
    product_name: item.productName,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    total_price: item.unitPrice * item.quantity,
    sale_unit: item.saleUnit || 'pack',
    pieces_per_pack: null,
  }));

  // 3. Call create_order_with_inventory RPC — this is the ONLY path that decrements stock.
  //    payment_status for Razorpay orders is 'completed'; for Cash orders it is 'pending'.
  //    The RPC hardcodes payment_status = 'completed' internally, so we override via
  //    a direct update after the RPC when payment is still pending (cash on delivery).
  const { data: rpcOrderId, error: rpcError } = await supabase.rpc('create_order_with_inventory', {
    p_outlet_id: order.outletId,
    p_table_id: null,
    p_staff_id: null,           // no staff for guest self-service orders
    p_order_type: order.orderType,
    p_subtotal: order.total,
    p_tax: 0,
    p_total: order.total,
    p_payment_method: order.paymentMethod || 'cash',
    p_items: itemsJson,
    p_customer_id: null,
  });

  if (rpcError) {
    // RPC failed — fall back to direct insert (no inventory decrement in fallback)
    console.warn('[createGuestOrder] RPC failed, using direct insert fallback:', rpcError.message);

    const { data: orderData, error: orderError } = await supabase
      .from('orders')
      .insert({
        outlet_id: order.outletId,
        staff_id: null,
        order_type: order.orderType,
        status: 'pending',
        subtotal: order.total,
        tax_amount: 0,
        total_amount: order.total,
        guest_phone: order.guestPhone,
        payment_status: order.paymentStatus || 'pending',
        payment_method: order.paymentMethod || 'cash',
        notes: order.notes || null,
      })
      .select('id, order_number')
      .single();

    if (orderError) throw orderError;

    const orderItems = order.items.map(item => ({
      order_id: orderData.id,
      product_id: item.productId || null,
      product_name: item.productName,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_price: item.unitPrice * item.quantity,
      sale_unit: item.saleUnit || 'pack',
      status: 'pending',
    }));

    const { error: itemsError } = await supabase.from('order_items').insert(orderItems);
    if (itemsError) throw itemsError;

    return orderData;
  }

  // 4. RPC succeeded — rpcOrderId is the new order UUID.
  //    The RPC always sets payment_status = 'completed'. For cash orders (payment still pending),
  //    update payment_status and notes to match the actual state.
  if (order.paymentStatus !== 'completed') {
    await supabase
      .from('orders')
      .update({
        payment_status: order.paymentStatus || 'pending',
        notes: order.notes || null,
      })
      .eq('id', rpcOrderId);
  } else if (order.notes) {
    await supabase
      .from('orders')
      .update({ notes: order.notes })
      .eq('id', rpcOrderId);
  }

  // 5. Attach the guest phone to the order row
  if (order.guestPhone) {
    await supabase
      .from('orders')
      .update({ guest_phone: order.guestPhone })
      .eq('id', rpcOrderId);
  }

  return { id: rpcOrderId };
}

// ============================================
// KDS Authentication API
// ============================================

export interface KdsAuthResult {
  success: boolean;
  credentialId?: string;
  stationId?: string;
  stationName?: string;
  role?: 'admin' | 'expo' | 'station';
  sessionId?: string;
}

// Client-side rate limiting for PIN verification
const pinAttemptTracker = {
  attempts: 0,
  lastAttempt: 0,
  lockedUntil: 0,
};

const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes

export async function verifyKdsPin(pin: string): Promise<KdsAuthResult> {
  // Validate PIN format (4-6 digits)
  if (!pin || !/^\d{4,6}$/.test(pin)) {
    return { success: false };
  }

  // Client-side rate limiting
  const now = Date.now();
  if (pinAttemptTracker.lockedUntil > now) {
    const remainSec = Math.ceil((pinAttemptTracker.lockedUntil - now) / 1000);
    console.warn(`[verifyKdsPin] Locked out. Try again in ${remainSec}s`);
    return { success: false };
  }

  pinAttemptTracker.attempts++;
  pinAttemptTracker.lastAttempt = now;

  if (pinAttemptTracker.attempts > PIN_MAX_ATTEMPTS) {
    pinAttemptTracker.lockedUntil = now + PIN_LOCKOUT_MS;
    pinAttemptTracker.attempts = 0;
    console.warn('[verifyKdsPin] Too many attempts. Locked for 5 minutes.');
    return { success: false };
  }

  try {
    const { data, error } = await supabase.rpc('verify_kds_pin', {
      p_pin: pin,
      p_ip_address: typeof window !== 'undefined' ? window.location.hostname : null,
      p_user_agent: typeof window !== 'undefined' ? navigator.userAgent : null,
    });

    if (error) {
      console.error('[verifyKdsPin] Authentication check failed');
      return { success: false };
    }

    if (!data || data.length === 0) {
      return { success: false };
    }

    const result = data[0];
    if (result.success) {
      // Reset rate limiter on success
      pinAttemptTracker.attempts = 0;
      pinAttemptTracker.lockedUntil = 0;
    }

    return {
      success: result.success,
      credentialId: result.credential_id,
      stationId: result.station_id,
      stationName: result.station_name,
      role: result.role,
      sessionId: result.session_id,
    };
  } catch (error) {
    console.error('[verifyKdsPin] Authentication check failed');
    return { success: false };
  }
}

export async function updateKdsPin(stationId: string, newPin: string, adminSessionId?: string): Promise<boolean> {
  if (!stationId) return false;
  if (!newPin || !/^\d{4,6}$/.test(newPin)) {
    console.error('[updateKdsPin] PIN must be 4-6 digits');
    return false;
  }

  try {
    const { data, error } = await supabase.rpc('update_kds_pin', {
      p_station_id: stationId,
      p_new_pin: newPin,
      p_admin_user_id: adminSessionId || null,
    });

    if (error) {
      console.error('[updateKdsPin] Failed to update PIN');
      return false;
    }

    return data === true;
  } catch (error) {
    console.error('[updateKdsPin] Failed to update PIN');
    return false;
  }
}

export async function logoutKdsSession(sessionId: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('logout_kds_session', {
      p_session_id: sessionId,
    });

    if (error) {
      console.error('[logoutKdsSession] RPC error:', error);
      return false;
    }

    return data === true;
  } catch (error) {
    console.error('[logoutKdsSession] Error:', error);
    return false;
  }
}

export async function getKdsCredentials(): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from('kds_stations_view')
      .select('id, station_id, station_name, role, is_active, last_login_at, login_count')
      .eq('is_active', true)
      .order('role', { ascending: false })
      .order('station_name', { ascending: true });

    if (error) {
      console.error('[getKdsCredentials] Error:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('[getKdsCredentials] Error:', error);
    return [];
  }
}

// ==========================================
// Category Routing (KDS)
// ==========================================

// Get category-to-station mappings based on product data
export async function getCategoryStationMappings() {
  const { data, error } = await supabase
    .from('products')
    .select('category_id, kitchen_station, categories(name)')
    .order('category_id');

  if (error) throw error;

  // Group by category to find the dominant station for each
  const categoryMap: Record<string, { categoryId: string; categoryName: string; station: string; productCount: number }> = {};

  for (const p of (data || [])) {
    const catId = p.category_id;
    if (!catId) continue;
    if (!categoryMap[catId]) {
      categoryMap[catId] = {
        categoryId: catId,
        categoryName: (p as any).categories?.name || 'Unknown',
        station: p.kitchen_station || 'general',
        productCount: 1,
      };
    } else {
      categoryMap[catId].productCount++;
    }
  }

  return Object.values(categoryMap);
}

// Update all products in a category to a specific station
export async function updateCategoryStation(categoryId: string, station: string) {
  const { error } = await supabase
    .from('products')
    .update({ kitchen_station: station })
    .eq('category_id', categoryId);

  if (error) throw error;
  return { success: true };
}

// Mark a category as excluded from KDS (set station to 'none')
export async function excludeCategoryFromKds(categoryId: string, exclude: boolean) {
  const station = exclude ? 'none' : 'general';
  const { error } = await supabase
    .from('products')
    .update({ kitchen_station: station })
    .eq('category_id', categoryId);

  if (error) throw error;
  return { success: true };
}
