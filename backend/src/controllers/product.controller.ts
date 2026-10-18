import { Request, Response } from "express";
import mongoose from "mongoose";
import { Product, type IProduct } from "../models/product.model.js";
import type { CreateProductInput, UpdateProductInput } from "../schemas/product.schema.js";

/**
 * Helper to auto-generate the next unique product code (PRD-1001, PRD-1002, etc.)
 */
async function generateNextProductCode(): Promise<string> {
  const products = await Product.find({ code: { $regex: /^PRD-\d+$/ } })
    .select("code")
    .lean();

  let maxSeq = 1000;
  for (const p of products) {
    if (p.code) {
      const match = p.code.match(/^PRD-(\d+)$/);
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (num > maxSeq) {
          maxSeq = num;
        }
      }
    }
  }

  // Double check candidate does not exist in collection
  let candidateSeq = maxSeq + 1;
  while (await Product.exists({ code: `PRD-${candidateSeq}` })) {
    candidateSeq++;
  }

  return `PRD-${candidateSeq}`;
}

/**
 * Initial sample products seeded when MongoDB collection is empty.
 */
const DEFAULT_PRODUCTS = [
  {
    name: "Camphor tablets",
    code: "PRD-1001",
    description: "Pure camphor · devotional use",
    category: "Camphor",
    unit: "1 jar",
    image: "/src/assets/camphor.webp",
    images: [],
    active: true,
  },
  {
    name: "Incense sticks",
    code: "PRD-1002",
    description: "Daily pooja · assorted fragrance",
    category: "Incense",
    unit: "1 box",
    image: "/src/assets/incense.webp",
    images: [],
    active: true,
  },
  {
    name: "Pooja oil",
    code: "PRD-1003",
    description: "Traditional lamp oil",
    category: "Pooja essentials",
    unit: "500 ml",
    image: "/src/assets/oil.webp",
    images: [],
    active: true,
  },
  {
    name: "Cotton wicks",
    code: "PRD-1004",
    description: "Hand-rolled cotton · daily use",
    category: "Pooja essentials",
    unit: "1 pack",
    image: "/src/assets/cotton.webp",
    images: [],
    active: true,
  },
];

/**
 * GET /api/products
 * Blazingly fast, indexed paginated retrieval for product catalog (Rule 10: 1M+ Records Scalability).
 */
export async function getProducts(req: Request, res: Response) {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 12));
    const search = ((req.query.search as string) || "").trim();
    const category = ((req.query.category as string) || "").trim();
    const status = ((req.query.status as string) || "").trim();

    const query: Record<string, any> = {};

    if (category && category !== "All" && category !== "All categories") {
      query.category = category;
    }

    if (status === "active") {
      query.active = true;
    } else if (status === "hidden" || status === "inactive") {
      query.active = false;
    }

    if (search) {
      const sanitized = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(sanitized, "i");
      query.$or = [
        { name: searchRegex },
        { code: searchRegex },
        { category: searchRegex },
        { description: searchRegex },
      ];
    }

    const skip = (page - 1) * limit;

    // Execute query with projection and limit (Rule 10)
    let [products, total] = await Promise.all([
      Product.find(query)
        .select("name code description category unit image images active createdAt updatedAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(query),
    ]);

    // Seed defaults if MongoDB has 0 items and no filters are applied
    if (total === 0 && !search && !category && !status) {
      const seeded = await Product.insertMany(DEFAULT_PRODUCTS);
      products = seeded.map((p) => p.toObject() as any);
      total = seeded.length;
    }

    const formatted = products.map((p: any) => ({
      id: p._id.toString(),
      name: p.name,
      code: p.code || "",
      description: p.description || "",
      category: p.category,
      unit: p.unit,
      image: p.image,
      images: p.images || [],
      active: p.active,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));

    res.json({
      success: true,
      data: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Failed to retrieve products",
      error: error.message,
    });
  }
}

/**
 * GET /api/products/categories
 * Distinct categories for filtering dropdown.
 */
export async function getProductCategories(_req: Request, res: Response) {
  try {
    const categories = await Product.distinct("category");
    res.json({
      success: true,
      data: categories.filter(Boolean).sort(),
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

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      data: {
        id: product._id.toString(),
        name: product.name,
        code: product.code,
        description: product.description,
        category: product.category,
        unit: product.unit,
        image: product.image,
        images: product.images || [],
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
        description: body.description?.trim() || "",
        category: body.category.trim(),
        unit: body.unit.trim(),
        image: body.image?.trim() || "/src/assets/camphor.webp",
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
          description: body.description?.trim() || "",
          category: body.category.trim(),
          unit: body.unit.trim(),
          image: body.image?.trim() || "/src/assets/camphor.webp",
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
        description: product.description,
        category: product.category,
        unit: product.unit,
        image: product.image,
        images: product.images,
        active: product.active,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      },
    });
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

    if (!product) {
      // Legacy demo product not yet persisted to DB — create it now!
      const code = await generateNextProductCode();
      const created = await Product.create({
        name: body.name?.trim() || "Product",
        code,
        description: body.description?.trim() || "",
        category: body.category?.trim() || "General",
        unit: body.unit?.trim() || "1 unit",
        image: body.image?.trim() || "/src/assets/camphor.webp",
        images: body.images || [],
        active: body.active !== undefined ? body.active : true,
      });

      return res.json({
        success: true,
        message: `Product ${created.name} (${created.code}) saved successfully`,
        data: {
          id: created._id.toString(),
          name: created.name,
          code: created.code,
          description: created.description,
          category: created.category,
          unit: created.unit,
          image: created.image,
          images: created.images,
          active: created.active,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        },
      });
    }

    if (body.name !== undefined) product.name = body.name.trim();
    if (body.description !== undefined) product.description = body.description.trim();
    if (body.category !== undefined) product.category = body.category.trim();
    if (body.unit !== undefined) product.unit = body.unit.trim();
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
        description: product.description,
        category: product.category,
        unit: product.unit,
        image: product.image,
        images: product.images,
        active: product.active,
        updatedAt: product.updatedAt,
      },
    });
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

    if (!product) {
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
      return res.json({
        success: true,
        message: "Product removed successfully",
      });
    }

    res.json({
      success: true,
      message: `Product ${deleted.name} (${deleted.code}) deleted successfully`,
    });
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

