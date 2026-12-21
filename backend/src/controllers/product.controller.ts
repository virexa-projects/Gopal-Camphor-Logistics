import fs from "node:fs";
import path from "node:path";
import { Request, Response } from "express";
import mongoose from "mongoose";
import { Product } from "../models/product.model.js";
import { broadcastCatalogUpdate } from "../websocket.js";
import type { CreateProductInput, UpdateProductInput } from "../schemas/product.schema.js";
import { allocateNextSequence } from "../utils/counter.js";
import { buildProductSearchConditions } from "../utils/product-search.js";
import { apiReadCache } from "../utils/read-cache.js";

const LEGACY_MISSING_PRODUCT_IMAGE = "/uploads/products/gopal-camphor-original.webp";
const PRODUCT_UPLOADS_CACHE_KEY = "uploads:products";

async function listExistingProductUploadFiles(): Promise<Set<string> | null> {
  return apiReadCache.getOrLoad(PRODUCT_UPLOADS_CACHE_KEY, 2 * 60_000, async () => {
    try {
      const dir = path.resolve(process.cwd(), "uploads", "products");
      const files = await fs.promises.readdir(dir);
      return new Set(files);
    } catch (error: any) {
      if (error?.code === "ENOENT") return new Set();
      return null;
    }
  });
}

function resolveProductImage(
  imageUrl: unknown,
  existingUploadFiles: Set<string> | null
): string {
  const raw = typeof imageUrl === "string" ? imageUrl.trim() : "";
  if (!raw || raw === LEGACY_MISSING_PRODUCT_IMAGE) return "";
  if (raw.startsWith("/uploads/products/") && existingUploadFiles) {
    const filename = raw.slice("/uploads/products/".length).split("?")[0] || "";
    if (!filename || !existingUploadFiles.has(filename)) {
      return "";
    }
  }
  return raw;
}

async function resolveMaxProductSeq(): Promise<number> {
  const products = await Product.find({ code: { $regex: /^PRD-\d+$/ } })
    .select("code")
    .lean();

  let maxSeq = 1000;
  for (const p of products) {
    if (p.code) {
      const match = p.code.match(/^PRD-(\d+)$/);
      if (match?.[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    }
  }
  return maxSeq;
}

/**
 * Helper to atomically generate the next unique product code (PRD-1001, PRD-1002, etc.) (Rule 10).
 */
async function generateNextProductCode(): Promise<string> {
  for (let i = 0; i < 15; i++) {
    const seq = await allocateNextSequence("product_prd", resolveMaxProductSeq);
    const candidate = `PRD-${seq}`;
    const exists = await Product.exists({ code: candidate });
    if (!exists) return candidate;
  }

  const fallbackSeq = await allocateNextSequence("product_prd", resolveMaxProductSeq);
  return `PRD-${fallbackSeq}`;
}


/**
 * GET /api/products
 * Blazingly fast, indexed paginated retrieval for product catalog (Rule 10: 1M+ Records Scalability).
 */
export async function getProducts(req: Request, res: Response) {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit as string) || 12));
    const search = ((req.query.search as string) || "").trim();
    const category = ((req.query.category as string) || "").trim();
    const status = ((req.query.status as string) || "").trim();

    const query: Record<string, any> = {};

    if (category && category !== "All" && category !== "All items" && category !== "All categories") {
      const sanitized = category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.category = { $regex: new RegExp(`^${sanitized}$`, "i") };
    }

    if (req.user?.role !== "admin") {
      // Non-admin callers must only ever see active catalog products (Rule 8)
      query.active = true;
    } else if (status === "active") {
      query.active = true;
    } else if (status === "hidden" || status === "inactive") {
      query.active = false;
    }

    if (search) {
      query.$or = buildProductSearchConditions(search);
    }

    const skip = (page - 1) * limit;
    const isAdmin = req.user?.role === "admin";
    const loadProductPayload = async () => {
      const [products, total, existingUploadFiles] = await Promise.all([
        Product.find(query)
          .select("name code productNo description category unit pack basicRate gstRate image images active createdAt updatedAt")
          .sort({ createdAt: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Product.countDocuments(query),
        listExistingProductUploadFiles(),
      ]);

      const formatted = products.map((p: any) => ({
        id: p._id.toString(),
        name: p.name,
        code: p.code || "",
        productNo: p.productNo || "",
        description: p.description || "",
        category: p.category,
        unit: p.unit,
        pack: p.pack || p.unit || "",
        basicRate: typeof p.basicRate === "number" ? p.basicRate : 0,
        gstRate: typeof p.gstRate === "number" ? p.gstRate : 0,
        image: resolveProductImage(p.image, existingUploadFiles),
        images: Array.isArray(p.images)
          ? p.images
              .map((img: unknown) => resolveProductImage(img, existingUploadFiles))
              .filter(Boolean)
          : [],
        active: p.active,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));

      return {
        success: true,
        data: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    };

    const payload = search
      ? await loadProductPayload()
      : await apiReadCache.getOrLoad(
          `products:list:${isAdmin ? "admin" : "public"}:${status}:${category}:${page}:${limit}`,
          60_000,
          loadProductPayload
        );

    res.json(payload);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to retrieve products",
      error: error.message,
    });
  }
}

const MASTER_CATEGORIES = [
  "Camphor",
  "Borneal",
  "Pooja Powder",
  "Pooja Tablets",
  "Kumkum",
  "Rose Water",
  "Vibuthi",
  "Sambrani",
];

/**
 * GET /api/products/categories
 * Distinct categories for filtering dropdown, matching master categories and active products.
 */
export async function getProductCategories(_req: Request, res: Response) {
  try {
    const merged = await apiReadCache.getOrLoad("products:categories", 5 * 60_000, async () => {
      const dbCategories = await Product.distinct("category");
      const activeCats = dbCategories
        .map((c) => (typeof c === "string" ? c.trim() : ""))
        .filter((c): c is string => Boolean(c && c.length > 0));
      return Array.from(new Set([...MASTER_CATEGORIES, ...activeCats]));
    });

    res.json({
      success: true,
      data: merged,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to retrieve categories",
      error: error.message,
    });
  }
}

/**
 * GET /api/products/:id
 * Retrieve a single product by ObjectId or product code.
 */
export async function getProductById(req: Request, res: Response) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0]! : (req.params.id ?? "");
    let product: any = null;

    if (id && mongoose.Types.ObjectId.isValid(id)) {
      product = await Product.findById(id).lean();
    }
    if (!product && id) {
      product = await Product.findOne({ code: id }).lean();
    }

    if (!product || (req.user?.role !== "admin" && product.active === false)) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const existingUploadFiles = await listExistingProductUploadFiles();

    res.json({
      success: true,
      data: {
        id: product._id.toString(),
        name: product.name,
        code: product.code,
        productNo: product.productNo || "",
        description: product.description,
        category: product.category,
        unit: product.unit,
        basicRate: typeof product.basicRate === "number" ? product.basicRate : 0,
        gstRate: typeof product.gstRate === "number" ? product.gstRate : 0,
        image: resolveProductImage(product.image, existingUploadFiles),
        images: Array.isArray(product.images)
          ? product.images
              .map((img: unknown) => resolveProductImage(img, existingUploadFiles))
              .filter(Boolean)
          : [],
        active: product.active,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to retrieve product",
      error: error.message,
    });
  }
}

/**
 * POST /api/products
 * Create a new catalog product with auto-generated product code.
 */
export async function createProduct(req: Request, res: Response) {
  try {
    const body = req.body as CreateProductInput;

    let product;
    try {
      const code = await generateNextProductCode();
      product = await Product.create({
        name: body.name.trim(),
        code,
        productNo: body.productNo?.trim() || "",
        description: body.description?.trim() || "",
        category: body.category.trim(),
        unit: body.unit.trim(),
        pack: (body.pack || body.unit).trim(),
        basicRate: typeof body.basicRate === "number" ? body.basicRate : 0,
        gstRate: typeof body.gstRate === "number" ? body.gstRate : 0,
        image: body.image?.trim() || "",
        images: body.images || [],
        active: body.active !== undefined ? body.active : true,
      });
    } catch (err: any) {
      if (err.code === 11000) {
        // Automatic retry with guaranteed fresh sequence
        const retryCode = await generateNextProductCode();
        product = await Product.create({
          name: body.name.trim(),
          code: retryCode,
          productNo: body.productNo?.trim() || "",
          description: body.description?.trim() || "",
          category: body.category.trim(),
          unit: body.unit.trim(),
          pack: (body.pack || body.unit).trim(),
          basicRate: typeof body.basicRate === "number" ? body.basicRate : 0,
          gstRate: typeof body.gstRate === "number" ? body.gstRate : 0,
          image: body.image?.trim() || "",
          images: body.images || [],
          active: body.active !== undefined ? body.active : true,
        });
      } else {
        throw err;
      }
    }

    res.status(201).json({
      success: true,
      message: `Product ${product.name} (${product.code}) created successfully`,
      data: {
        id: product._id.toString(),
        name: product.name,
        code: product.code,
        productNo: product.productNo || "",
        description: product.description,
        category: product.category,
        unit: product.unit,
        basicRate: typeof product.basicRate === "number" ? product.basicRate : 0,
        gstRate: typeof product.gstRate === "number" ? product.gstRate : 0,
        image: product.image,
        images: product.images,
        active: product.active,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      },
    });

    try {
      broadcastCatalogUpdate("PRODUCTS_UPDATED");
    } catch {}
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to create product",
      error: error.message,
    });
  }
}

/**
 * PUT /api/products/:id
 * Update product details.
 */
export async function updateProduct(req: Request, res: Response) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0]! : (req.params.id ?? "");
    const body = req.body as UpdateProductInput;

    let product: any = null;
    if (id && mongoose.Types.ObjectId.isValid(id)) {
      product = await Product.findById(id);
    }
    if (!product && id) {
      product = await Product.findOne({ code: id });
    }

    if (!product || (req.user?.role !== "admin" && product.active === false)) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    if (body.name !== undefined) product.name = body.name.trim();
    if (body.productNo !== undefined) product.productNo = body.productNo.trim();
    if (body.description !== undefined) product.description = body.description.trim();
    if (body.category !== undefined) product.category = body.category.trim();
    if (body.unit !== undefined) {
      product.unit = body.unit.trim();
      if (body.pack === undefined) product.pack = body.unit.trim();
    }
    if (body.pack !== undefined) product.pack = body.pack.trim();
    if (body.basicRate !== undefined) product.basicRate = body.basicRate;
    if (body.gstRate !== undefined) product.gstRate = body.gstRate;
    if (body.image !== undefined) product.image = body.image.trim();
    if (body.images !== undefined) product.images = body.images;
    if (body.active !== undefined) product.active = body.active;

    await product.save();

    res.json({
      success: true,
      message: `Product ${product.name} updated successfully`,
      data: {
        id: product._id.toString(),
        name: product.name,
        code: product.code,
        productNo: product.productNo || "",
        description: product.description,
        category: product.category,
        unit: product.unit,
        basicRate: typeof product.basicRate === "number" ? product.basicRate : 0,
        gstRate: typeof product.gstRate === "number" ? product.gstRate : 0,
        image: product.image,
        images: product.images,
        active: product.active,
        updatedAt: product.updatedAt,
      },
    });

    try {
      broadcastCatalogUpdate("PRODUCTS_UPDATED");
    } catch {}
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to update product",
      error: error.message,
    });
  }
}

/**
 * PATCH /api/products/:id/toggle-active
 * Quickly toggle product visibility (active / hidden).
 */
export async function toggleProductActive(req: Request, res: Response) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0]! : (req.params.id ?? "");
    let product: any = null;

    if (id && mongoose.Types.ObjectId.isValid(id)) {
      product = await Product.findById(id);
    }
    if (!product && id) {
      product = await Product.findOne({ code: id });
    }

    if (!product || (req.user?.role !== "admin" && product.active === false)) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    product.active = !product.active;
    await product.save();

    res.json({
      success: true,
      message: `Product is now ${product.active ? "Visible" : "Hidden"} in catalog`,
      data: {
        id: product._id.toString(),
        active: product.active,
      },
    });

    try {
      broadcastCatalogUpdate("PRODUCTS_UPDATED");
    } catch {}
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to toggle product status",
      error: error.message,
    });
  }
}

/**
 * DELETE /api/products/:id
 * Delete a product by ID or code.
 */
export async function deleteProduct(req: Request, res: Response) {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0]! : (req.params.id ?? "");
    let deleted: any = null;

    if (id && mongoose.Types.ObjectId.isValid(id)) {
      deleted = await Product.findByIdAndDelete(id);
    }
    if (!deleted && id) {
      deleted = await Product.findOneAndDelete({ code: id });
    }

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      message: `Product ${deleted.name} (${deleted.code}) deleted successfully`,
    });

    try {
      broadcastCatalogUpdate("PRODUCTS_UPDATED");
    } catch {}
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to delete product",
      error: error.message,
    });
  }
}

/**
 * POST /api/products/upload-image
 * Dedicated endpoint to upload and convert any image format to WebP via Sharp.
 */
export async function uploadProductImage(req: Request, res: Response) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No image file provided",
      });
    }

    // Format URL path for frontend consumption
    const imageUrl = `/uploads/products/${req.file.filename}`;
    apiReadCache.delete(PRODUCT_UPLOADS_CACHE_KEY);

    res.json({
      success: true,
      message: "Product image converted to WebP successfully",
      data: {
        url: imageUrl,
        filename: req.file.filename,
        mimetype: "image/webp",
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to upload product image",
      error: error.message,
    });
  }
}

/**
 * POST /api/products/upload-images
 * Dedicated batch endpoint to upload multiple images (2 to 6 files) and convert each to WebP.
 */
export async function uploadProductImages(req: Request, res: Response) {
  try {
    const urls = (req as any).convertedUrls as string[] | undefined;
    if (!urls || urls.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No image files provided",
      });
    }
    apiReadCache.delete(PRODUCT_UPLOADS_CACHE_KEY);

    res.json({
      success: true,
      message: `${urls.length} product image(s) converted to WebP successfully`,
      data: {
        urls,
        url: urls[0],
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to upload product images",
      error: error.message,
    });
  }
}

