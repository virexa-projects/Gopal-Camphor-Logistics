import * as React from "react";
import {
  Package,
  Plus,
  FileSpreadsheet,
  Eye,
  EyeOff,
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
  ROW_CLASS,
  CELL,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { ProductDrawer } from "@/components/product-drawer";
import { ProductPricesPanel } from "@/components/product-prices-panel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  useProductsQuery,
  useProductCategoriesQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useToggleProductActiveMutation,
  useDeleteProductMutation,
} from "@/hooks/useProducts";
import {
  ALL_AGENCIES,
  ALL_DISTRICTS,
  priceDistrict,
  sampleAgencies as defaultSampleAgencies,
  sampleStates as defaultSampleStates,
  useWorkspaceData,
  type Product as WorkspaceProduct,
  type RegionalPrice,
} from "@/lib/workspace-data";
import type { diffPriceRows } from "@/lib/price-rows";
import type { ProductItem, CreateProductPayload, UpdateProductPayload } from "@/lib/product-api";
import { exportCatalogCsv } from "@/lib/catalog-export";
import { toast } from "sonner";

const PRODUCT_COLS = "minmax(0,1.8fr) 1fr 0.9fr 0.8fr 140px";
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

  // Pricing panel state
  const [pricingProductId, setPricingProductId] = React.useState<string | null>(null);

  // Delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = React.useState<ProductItem | null>(null);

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

  const prices = props.prices ?? ws.prices;
  const stores = ws.stores;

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

  // Pricing territory helpers
  const priceStates = React.useMemo(() => {
    if (props.priceStates) return props.priceStates;
    const outletCount = (state: string) => stores.filter((store) => store.state === state).length;
    return Array.from(
      new Set([
        ...stores.map((store) => store.state),
        ...prices.map((price) => price.state),
        ...defaultSampleStates,
      ])
    )
      .filter(Boolean)
      .sort((a, b) => outletCount(b) - outletCount(a) || a.localeCompare(b));
  }, [props.priceStates, stores, prices]);

  const priceDistricts = React.useMemo(() => {
    if (props.priceDistricts) return props.priceDistricts;
    return Array.from(
      new Set([...stores.map((store) => store.district ?? ""), ...prices.map(priceDistrict)])
    )
      .filter((item) => item && item !== ALL_DISTRICTS)
      .sort();
  }, [props.priceDistricts, stores, prices]);

  const priceAgencies = React.useMemo(() => {
    if (props.priceAgencies) return props.priceAgencies;
    return Array.from(
      new Set([...defaultSampleAgencies, ...prices.map((price) => price.agency)])
    )
      .filter((item) => item && item !== ALL_AGENCIES)
      .sort();
  }, [props.priceAgencies, prices]);

  // Price changes handler
  const handleApplyPriceChanges = React.useCallback(
    (changes: ReturnType<typeof diffPriceRows>, productName: string) => {
      if (props.applyPriceChanges) {
        props.applyPriceChanges(changes, productName);
        return;
      }
      changes.added.forEach(ws.addPrice);
      changes.updated.forEach(ws.updatePrice);
      changes.deleted.forEach(ws.deletePrice);
      toast.success(`Pricing updated for ${productName}`);
    },
    [props.applyPriceChanges, ws.addPrice, ws.updatePrice, ws.deletePrice]
  );

  // Catalog CSV Export
  const downloadCatalog = React.useCallback(() => {
    if (props.downloadCatalog) {
      props.downloadCatalog();
      return;
    }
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
          <p className="mb-2 text-xs font-semibold text-primary">CATALOG CONTROL</p>
          <h1 className="font-display text-[27px] font-semibold leading-tight md:text-[31px]">
            Products
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Manage active product inventory, packaging units, and master catalog records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" className="gap-2" onClick={downloadCatalog}>
            <FileSpreadsheet className="size-4" /> Export CSV
          </Button>
          <Button
            size="sm"
            className="gap-2"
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
          <TableHead cols={PRODUCT_COLS} minWidth="720px">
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
                style={{ gridTemplateColumns: PRODUCT_COLS, minWidth: "720px" }}
              >
                {/* Product Name, Image & Code */}
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    className="size-11 shrink-0 rounded-md border border-border object-cover"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {product.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {product.code ? `${product.code} · ` : ""}
                      {product.description || "Catalog item"}
                    </span>
                  </span>
                </div>

                {/* Category */}
                <span className={CELL}>{product.category}</span>

                {/* Pack / Unit */}
                <span className={CELL}>{product.unit}</span>

                {/* Visibility Badge */}
                <StatusBadge on={product.active} onLabel="Visible" offLabel="Hidden" />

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

                  {/* Toggle Visibility */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    title={product.active ? "Hide product" : "Show product"}
                    aria-label={`${product.active ? "Hide" : "Show"} ${product.name}`}
                    onClick={() => handleToggleActive(product)}
                  >
                    {product.active ? (
                      <Eye className="size-4 text-success" />
                    ) : (
                      <EyeOff className="size-4 text-muted-foreground" />
                    )}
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

        <TablePager page={page} pageCount={pageCount} onPage={(p) => setPage(p)} />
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
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              Are you sure you want to remove{" "}
              <strong className="text-foreground">{deleteTarget?.name}</strong> from the catalog?
              Any regional pricing rules attached to this product will also be deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Product"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
