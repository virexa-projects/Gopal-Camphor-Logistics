import * as React from "react";
import {
  Package,
  Plus,
  FileSpreadsheet,
  Upload,
  Eye,
  Pencil,
  Trash2,
  IndianRupee,
  RefreshCw,
} from "lucide-react";
import {
  TableShell,
  TableToolbar,
  TableSearch,
  TableFilter,
  TableSummary,
  TableScroll,
  TableHead,
  TablePager,
  TableEmpty,
  StatusBadge,
  ProductThumbnail,
  ROW_CLASS,
  CELL,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { ProductDrawer } from "@/components/product-drawer";
import { ProductDetailsDrawer } from "@/components/product-details-drawer";
import { ProductPricesPanel } from "@/components/product-prices-panel";
import { ProductDeleteDialog } from "@/components/product-delete-dialog";
import { ProductImportDialog } from "@/components/product-import-dialog";
import {
  useProductsQuery,
  useProductCategoriesQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useToggleProductActiveMutation,
  useDeleteProductMutation,
} from "@/hooks/useProducts";
import {
  useWorkspaceData,
  type Product as WorkspaceProduct,
  type RegionalPrice,
} from "@/lib/workspace-data";
import { useProductPricingTerritories } from "@/hooks/useProductPricingTerritories";
import type { diffPriceRows } from "@/lib/price-rows";
import type { ProductItem, CreateProductPayload, UpdateProductPayload } from "@/lib/product-api";
import { exportCatalogCsv } from "@/lib/catalog-export";
import { toast } from "sonner";

const PRODUCT_COLS = "100px minmax(0,1.8fr) 1fr 0.9fr 0.8fr 140px";
const PAGE_SIZE = 12;

interface AdminProductsProps {
  products?: WorkspaceProduct[] | undefined;
  prices?: RegionalPrice[] | undefined;
  priceStates?: string[] | undefined;
  priceDistricts?: string[] | undefined;
  priceAgencies?: string[] | undefined;
  addProduct?: ((product: Omit<WorkspaceProduct, "id">) => void) | undefined;
  updateProduct?: ((product: WorkspaceProduct) => void) | undefined;
  deleteProduct?: ((id: string) => void) | undefined;
  applyPriceChanges?: ((changes: ReturnType<typeof diffPriceRows>, productName: string) => void) | undefined;
  downloadCatalog?: (() => void) | undefined;
  setNotice?: ((msg: string) => void) | undefined;
  sampleProductImages?: readonly { label?: string; src: string; alt?: string }[] | undefined;
}

/**
 * Full Admin Products Management module (Rule 1, Rule 3, Rule 7, Rule 10).
 * Integrated with TanStack Query, MongoDB backend, Zod validation, WebP upload, and reusable slide-over ProductDrawer.
 */
export function AdminProducts(props: AdminProductsProps = {}) {
  const ws = useWorkspaceData();

  // Filter & Search states
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("All categories");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [page, setPage] = React.useState(0);

  // Drawer & Edit states
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductItem | null>(null);
  const [viewingProduct, setViewingProduct] = React.useState<ProductItem | null>(null);

  // Pricing panel state
  const [pricingProductId, setPricingProductId] = React.useState<string | null>(null);

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = React.useState<ProductItem | null>(null);

  // Import spreadsheet dialog state
  const [importOpen, setImportOpen] = React.useState(false);

  // TanStack Query Hooks (Rule 7)
  const productsQuery = useProductsQuery({
    page: page + 1,
    limit: PAGE_SIZE,
    search: search.trim() || undefined,
    category: categoryFilter !== "All categories" ? categoryFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
  });

  const categoriesQuery = useProductCategoriesQuery();
  const createMutation = useCreateProductMutation();
  const updateMutation = useUpdateProductMutation();
  const toggleMutation = useToggleProductActiveMutation();
  const deleteMutation = useDeleteProductMutation();


  // Resolved products list with server-first data and fallback
  const products: ProductItem[] = React.useMemo(() => {
    if (productsQuery.data?.data) {
      return productsQuery.data.data;
    }
    // Fallback to local workspace if query is pending or offline
    const source = props.products ?? ws.products;
    return source.map((p) => ({
      id: p.id,
      name: p.name,
      code: "PRD-MOCK",
      description: p.description,
      category: p.category,
      unit: p.unit,
      image: p.image,
      images: p.images || [],
      active: p.active,
    }));
  }, [productsQuery.data, props.products, ws.products]);

  const totalCount = productsQuery.data?.pagination?.total ?? products.length;
  const pageCount =
    productsQuery.data?.pagination?.totalPages ?? Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // Dynamic category options from backend query or fallback
  const availableCategories = React.useMemo(() => {
    if (categoriesQuery.data?.data && categoriesQuery.data.data.length > 0) {
      return categoriesQuery.data.data;
    }
    const source = props.products ?? ws.products;
    return Array.from(new Set(source.map((p) => p.category))).sort();
  }, [categoriesQuery.data, props.products, ws.products]);

  // Live Pricing API, Store DB locations & Batch saving (Rule 7 & Rule 10)
  const {
    prices,
    priceStates,
    priceDistricts,
    priceAgencies,
    handleApplyPriceChanges,
  } = useProductPricingTerritories({
    overridePrices: props.prices,
    overrideStates: props.priceStates,
    overrideDistricts: props.priceDistricts,
    overrideAgencies: props.priceAgencies,
    onApplyOverride: props.applyPriceChanges,
    onSyncLocal: {
      addPrice: ws.addPrice,
      updatePrice: ws.updatePrice,
      deletePrice: ws.deletePrice,
    },
  });

  // Catalog CSV Export (Rule 1 & Rule 9)
  const downloadCatalog = React.useCallback(async () => {
    if (props.downloadCatalog) {
      props.downloadCatalog();
      return;
    }
    try {
      const res = await fetch("/api/products/export", { credentials: "include" });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "Gopal_Camphor_Pricing.csv";
        a.click();
        URL.revokeObjectURL(url);
        toast.success("All products exported to CSV");
        return;
      }
    } catch {}
    exportCatalogCsv(products, prices);
    toast.success("Product catalog exported to CSV");
  }, [props.downloadCatalog, products, prices]);

  // Drawer Save Handlers
  const handleSaveCreate = async (payload: CreateProductPayload) => {
    await createMutation.mutateAsync(payload);
    // Sync with local workspace data for offline compatibility
    ws.addProduct({
      name: payload.name,
      category: payload.category,
      unit: payload.unit,
      description: payload.description || "Catalog item",
      image: payload.image,
      images: payload.images || [],
      active: payload.active ?? true,
    });
    toast.success(`Product ${payload.name} created successfully`);
    setDrawerOpen(false);
  };

  const handleSaveUpdate = async (id: string, payload: UpdateProductPayload) => {
    await updateMutation.mutateAsync({ id, payload });
    // Sync with local workspace data
    ws.updateProduct({
      id,
      name: payload.name || editingProduct?.name || "",
      category: payload.category || editingProduct?.category || "",
      unit: payload.unit || editingProduct?.unit || "",
      description: payload.description ?? editingProduct?.description ?? "",
      image: payload.image || editingProduct?.image || "",
      images: payload.images || editingProduct?.images || [],
      active: payload.active ?? editingProduct?.active ?? true,
    });
    toast.success(`Product updated successfully`);
    setDrawerOpen(false);
  };

  // Toggle Active Visibility
  const handleToggleActive = async (product: ProductItem) => {
    try {
      await toggleMutation.mutateAsync(product.id);
      ws.updateProduct({
        id: product.id,
        name: product.name,
        category: product.category,
        unit: product.unit,
        description: product.description,
        image: product.image,
        images: product.images || [],
        active: !product.active,
      });
      toast.success(`${product.name} is now ${!product.active ? "Visible" : "Hidden"}`);
    } catch {
      // Offline fallback toggle
      ws.updateProduct({
        id: product.id,
        name: product.name,
        category: product.category,
        unit: product.unit,
        description: product.description,
        image: product.image,
        images: product.images || [],
        active: !product.active,
      });
    }
  };

  // Delete Action
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.id.startsWith("demo-") || deleteTarget.code === "PRD-MOCK") {
        ws.deleteProduct(deleteTarget.id);
        toast.success(`Product ${deleteTarget.name} removed successfully`);
        setDeleteTarget(null);
        return;
      }
      await deleteMutation.mutateAsync(deleteTarget.id);
      ws.deleteProduct(deleteTarget.id);
      toast.success(`Product ${deleteTarget.name} deleted successfully`);
      setDeleteTarget(null);
    } catch (err: any) {
      if (err.status === 404) {
        ws.deleteProduct(deleteTarget.id);
        toast.success(`Product ${deleteTarget.name} removed successfully`);
        setDeleteTarget(null);
        return;
      }
      toast.error(err.message || "Failed to delete product");
    }
  };

  // Selected product for prices panel
  const pricingProduct = React.useMemo(() => {
    if (!pricingProductId) return null;
    const found = products.find((p) => p.id === pricingProductId);
    if (!found) return null;
    return {
      id: found.id,
      name: found.name,
      category: found.category,
      unit: found.unit,
      description: found.description,
      image: found.image,
      images: found.images || [],
      active: found.active,
    };
  }, [pricingProductId, products]);

  return (
    <section aria-label="Product catalog">
      {/* Page Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="app-kicker mb-1.5">CATALOG CONTROL</p>
          <h1 className="app-page-title">
            Products
          </h1>
          <p className="app-subtitle mt-1 max-w-2xl">
            Manage active product inventory, packaging units, and master catalog records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            className="h-9 px-3.5 text-xs font-semibold gap-2 rounded-lg cursor-pointer"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-4" /> Import CSV / Excel
          </Button>
          <Button
            variant="outline"
            className="h-9 px-3.5 text-xs font-semibold gap-2 rounded-lg cursor-pointer"
            onClick={downloadCatalog}
          >
            <FileSpreadsheet className="size-4" /> Export CSV
          </Button>
          <Button
            className="h-9 px-4 text-xs font-semibold gap-2 rounded-lg shadow-xs cursor-pointer"
            onClick={() => {
              setEditingProduct(null);
              setDrawerOpen(true);
            }}
          >
            <Plus className="size-4" /> Add product
          </Button>
        </div>
      </div>

      {/* Main Table Shell with TanStack Query */}
      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search catalog"
            placeholder="Search name, code, or category..."
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(0);
            }}
          />
          <TableFilter
            label="Category"
            value={categoryFilter}
            onChange={(v) => {
              setCategoryFilter(v);
              setPage(0);
            }}
          >
            <option value="All categories">All categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </TableFilter>

          <TableFilter
            label="Status"
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(0);
            }}
          >
            <option value="all">All status</option>
            <option value="active">Visible only</option>
            <option value="hidden">Hidden only</option>
          </TableFilter>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 shrink-0 text-muted-foreground"
            title="Refresh catalog list"
            onClick={() => productsQuery.refetch()}
          >
            <RefreshCw className={`size-4 ${productsQuery.isFetching ? "animate-spin" : ""}`} />
          </Button>
        </TableToolbar>

        <TableSummary shown={products.length} total={totalCount} noun="products" />

        <TableScroll>
          <TableHead cols={PRODUCT_COLS} minWidth="800px">
            <span>Item Code</span>
            <span>Product</span>
            <span>Category</span>
            <span>Pack</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </TableHead>

          {products.length > 0 ? (
            products.map((product) => (
              <div
                key={product.id}
                className={ROW_CLASS}
                style={{ gridTemplateColumns: PRODUCT_COLS, minWidth: "800px" }}
              >
                {/* Item Code */}
                <div className="flex items-center">
                  <span className="inline-block text-xs font-bold text-primary ">
                    {product.code || "—"}
                  </span>
                </div>

                {/* Product Name, Image & Description */}
                <div className="flex min-w-0 items-center gap-3">
                  <ProductThumbnail src={product.image} alt={product.name} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {product.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {product.description || "Catalog item"}
                    </span>
                  </span>
                </div>

                {/* Category */}
                <span className={CELL}>{product.category}</span>

                {/* Pack / Unit */}
                <span className={CELL}>{product.unit}</span>

                {/* Visibility Badge (click to toggle) */}
                <button
                  type="button"
                  onClick={() => handleToggleActive(product)}
                  className="inline-flex cursor-pointer rounded-full transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  title={`Status: ${product.active ? "Visible" : "Hidden"} (Click to toggle)`}
                >
                  <StatusBadge on={product.active} onLabel="Visible" offLabel="Hidden" />
                </button>

                {/* Actions */}
                <span className="flex items-center justify-end gap-1">
                  {/* Pricing Rules Panel */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-primary"
                    title={`Manage price rules for ${product.name}`}
                    aria-label={`Manage prices for ${product.name}`}
                    onClick={() => setPricingProductId(product.id)}
                  >
                    <IndianRupee className="size-4" />
                  </Button>

                  {/* View Details via Slide-over Drawer */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    title={`View details for ${product.name}`}
                    aria-label={`View details for ${product.name}`}
                    onClick={() => setViewingProduct(product)}
                  >
                    <Eye className="size-4" />
                  </Button>

                  {/* Edit via Slide-over Drawer */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    title={`Edit ${product.name}`}
                    aria-label={`Edit ${product.name}`}
                    onClick={() => {
                      setEditingProduct(product);
                      setDrawerOpen(true);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>

                  {/* Delete Product */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-destructive hover:bg-destructive/10"
                    title={`Delete ${product.name}`}
                    aria-label={`Delete ${product.name}`}
                    onClick={() => setDeleteTarget(product)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </span>
              </div>
            ))
          ) : (
            <TableEmpty
              icon={Package}
              title="No matching products"
              hint="Try clearing filters or adding a new catalog item."
            />
          )}
        </TableScroll>

        <TablePager
          page={page}
          pageCount={pageCount}
          onPage={(p) => setPage(p)}
          total={totalCount}
          pageSize={PAGE_SIZE}
        />
      </TableShell>

      {/* Slide-over Product Drawer */}
      <ProductDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingProduct(null);
        }}
        product={editingProduct}
        onSaveCreate={handleSaveCreate}
        onSaveUpdate={handleSaveUpdate}
        existingCategories={availableCategories}
      />

      {/* Product Details Drawer */}
      <ProductDetailsDrawer
        open={Boolean(viewingProduct)}
        product={
          viewingProduct
            ? products.find((p) => p.id === viewingProduct.id) || viewingProduct
            : null
        }
        onClose={() => setViewingProduct(null)}
        onEdit={(prod) => {
          setViewingProduct(null);
          setEditingProduct(prod);
          setDrawerOpen(true);
        }}
        onManagePricing={(prod) => {
          setViewingProduct(null);
          setPricingProductId(prod.id);
        }}
        onToggleActive={(prod) => handleToggleActive(prod)}
        isToggling={toggleMutation.isPending}
      />

      {/* Regional Pricing Rules Dialog */}
      {pricingProduct && (
        <ProductPricesPanel
          open={Boolean(pricingProductId)}
          productId={pricingProduct.id}
          products={products.map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            unit: p.unit,
            description: p.description,
            image: p.image,
            active: p.active,
          }))}
          prices={prices}
          states={priceStates}
          districts={priceDistricts}
          agencies={priceAgencies}
          onClose={() => setPricingProductId(null)}
          onSave={handleApplyPriceChanges}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <ProductDeleteDialog
        open={Boolean(deleteTarget)}
        product={deleteTarget}
        isPending={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />

      {/* Spreadsheet Import Dialog (CSV / Excel .xlsx) */}
      <ProductImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
      />
    </section>
  );
}
