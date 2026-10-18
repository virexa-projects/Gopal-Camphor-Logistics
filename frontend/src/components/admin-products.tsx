import * as React from "react";
import { Package, Plus, Save, FileSpreadsheet, Eye, EyeOff } from "lucide-react";
import {
  TableShell,
  TableToolbar,
  TableSearch,
  TableSummary,
  TableScroll,
  TableHead,
  TablePager,
  TableEmpty,
  StatusBadge,
  ROW_CLASS,
  CELL,
  usePaged,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductEditor } from "@/components/product-editor";
import { ProductPriceList } from "@/components/product-price-list";
import { PhotoManager, type ProductPhotos } from "@/components/photo-manager";
import type { Product, RegionalPrice } from "@/lib/workspace-data";
import type { diffPriceRows } from "@/lib/price-rows";

const PRODUCT_COLS = "minmax(0,1.8fr) 1fr 0.9fr 0.8fr 120px";

interface AdminProductsProps {
  products: Product[];
  prices: RegionalPrice[];
  priceStates: string[];
  priceDistricts: string[];
  priceAgencies: string[];
  addProduct: (product: Omit<Product, "id">) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  applyPriceChanges: (changes: ReturnType<typeof diffPriceRows>, productName: string) => void;
  downloadCatalog: () => void;
  setNotice: (msg: string) => void;
  sampleProductImages: readonly { label?: string; src: string; alt?: string }[];
}

export function AdminProducts({
  products,
  prices,
  priceStates,
  priceDistricts,
  priceAgencies,
  addProduct,
  updateProduct,
  deleteProduct,
  applyPriceChanges,
  downloadCatalog,
  setNotice,
  sampleProductImages,
}: AdminProductsProps) {
  const [productForm, setProductForm] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [productName, setProductName] = React.useState("");
  const [productUnit, setProductUnit] = React.useState("");
  const [productCategory, setProductCategory] = React.useState("");
  const [productDescription, setProductDescription] = React.useState("");
  const [productPhotos, setProductPhotos] = React.useState<ProductPhotos>({
    image: sampleProductImages[0]?.src ?? "",
    images: [],
  });

  const filteredProducts = React.useMemo(
    () => products.filter((p) => `${p.name} ${p.category}`.toLowerCase().includes(search.toLowerCase())),
    [products, search],
  );

  const productPaging = usePaged(filteredProducts);

  return (
    <section aria-label="Product catalog">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-base font-semibold">Visible catalog</h2>
          <p className="mt-1 text-xs text-muted-foreground">Only active products appear during order entry.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={downloadCatalog}>
            <FileSpreadsheet className="size-4" /> Export CSV
          </Button>
          <Button size="sm" className="gap-2" onClick={() => setProductForm((open) => !open)}>
            <Plus className="size-4" /> Add product
          </Button>
        </div>
      </div>

      {productForm && (
        <form
          className="mb-5 rounded-md border border-primary/25 bg-card p-4 md:p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!productName.trim() || !productUnit.trim() || !productCategory.trim()) return;
            addProduct({
              name: productName.trim(),
              unit: productUnit.trim(),
              category: productCategory.trim(),
              description: productDescription.trim() || "Catalog item",
              image: productPhotos.image,
              images: productPhotos.images,
              active: true,
            });
            setNotice("Product added to this browser preview. Add a state and agency price rule before using it in an order.");
            setProductName("");
            setProductUnit("");
            setProductCategory("");
            setProductDescription("");
            setProductPhotos({ image: sampleProductImages[0]?.src ?? "", images: [] });
            setProductForm(false);
          }}
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">New product</h3>
              <p className="mt-1 text-xs text-muted-foreground">These are exactly the details the marketing person sees during order entry.</p>
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={() => setProductForm(false)}>
              Cancel
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">Product name</span>
              <Input required value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="e.g. Camphor tablets" />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">Pack or unit</span>
              <Input required value={productUnit} onChange={(e) => setProductUnit(e.target.value)} placeholder="e.g. 1 jar · 500 ml" />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
              <span className="mb-1.5 block">Category</span>
              <Input required value={productCategory} onChange={(e) => setProductCategory(e.target.value)} placeholder="e.g. Camphor" />
            </label>
            <label className="block min-w-0 text-xs font-semibold text-muted-foreground sm:col-span-2">
              <span className="mb-1.5 block">Short description</span>
              <textarea
                className="min-h-20 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-ring"
                rows={2}
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                placeholder="Optional product detail staff see under the name"
              />
            </label>
          </div>
          <div className="mt-4">
            <PhotoManager value={productPhotos} onChange={setProductPhotos} />
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="submit" className="gap-2" disabled={!productPhotos.image.trim()}>
              <Save className="size-4" /> Save product
            </Button>
          </div>
        </form>
      )}

      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search catalog"
            placeholder="Search name or category"
            value={search}
            onChange={(v) => {
              setSearch(v);
              productPaging.reset();
            }}
          />
        </TableToolbar>
        <TableSummary shown={filteredProducts.length} total={products.length} noun="products" />
        <TableScroll>
          <TableHead cols={PRODUCT_COLS} minWidth="720px">
            <span>Product</span>
            <span>Category</span>
            <span>Pack</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </TableHead>
          {productPaging.visible.length ? (
            productPaging.visible.map((product) => (
              <div key={product.id} className={ROW_CLASS} style={{ gridTemplateColumns: PRODUCT_COLS, minWidth: "720px" }}>
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={product.image}
                    alt=""
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="size-11 shrink-0 rounded-sm object-cover"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">{product.name}</span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">{product.description}</span>
                  </span>
                </div>
                <span className={CELL}>{product.category}</span>
                <span className={CELL}>{product.unit}</span>
                <StatusBadge on={product.active} onLabel="Visible" offLabel="Hidden" />
                <span className="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label={`${product.active ? "Hide" : "Show"} ${product.name}`}
                    onClick={() => updateProduct({ ...product, active: !product.active })}
                  >
                    {product.active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </Button>
                  <ProductEditor
                    product={product}
                    onSave={(updated) => {
                      updateProduct(updated);
                      setNotice("Product updated in this browser preview.");
                    }}
                    onDelete={() => {
                      deleteProduct(product.id);
                      setNotice("Product and its price rules deleted from this browser preview.");
                    }}
                    pricesSlot={
                      <ProductPriceList
                        product={product}
                        products={products}
                        prices={prices}
                        states={priceStates}
                        districts={priceDistricts}
                        agencies={priceAgencies}
                        onSave={applyPriceChanges}
                      />
                    }
                  />
                </span>
              </div>
            ))
          ) : (
            <TableEmpty icon={Package} title="No matching products" hint="Try a different name or category." />
          )}
        </TableScroll>
        <TablePager page={productPaging.page} pageCount={productPaging.pageCount} onPage={productPaging.setPage} />
      </TableShell>
    </section>
  );
}
