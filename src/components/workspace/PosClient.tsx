"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  FileText,
  Keyboard,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useAutoDismissState } from "@/hooks/useAutoDismissState";
import { formatPkr } from "@/lib/format";

export interface PosProductDTO {
  id: string;
  sku: string | null;
  barcode: string | null;
  name: string;
  category?: string | null;
  unit: string;
  salePrice: number;
  costPrice: number;
  stockQty: number;
}

export interface PosCustomerDTO {
  id: string;
  name: string;
  phone: string | null;
  currentBalance: number;
  balanceDir: string;
}

export interface HeldBillDTO {
  id: string;
  receiptNo: string;
  partyId: string | null;
  partyName: string;
  discountTotal: number;
  grandTotal: number;
  createdAt: string;
  items: Array<{
    inventoryItemId: string | null;
    itemName: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    costPrice: number;
  }>;
}

export interface CompletedPosSaleDTO {
  id: string;
  receiptNo: string;
  partyId: string | null;
  partyName: string;
  paymentMethod: string;
  paymentMode: string | null;
  splitLegs: Array<{ account: string; amountPkr: number }>;
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  paidAmount: number;
  changeAmount: number;
  receiptFormat: "THERMAL_80MM" | "A4";
  soldAt: string;
  items: Array<{
    inventoryItemId: string | null;
    itemName: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    costPrice: number;
  }>;
}

interface CartLine {
  inventoryItemId: string | null;
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
}

type PaymentModeOption =
  | "CASH"
  | "RAAST_BANK"
  | "EASYPAISA_JAZZCASH"
  | "UDHAAR"
  | "SPLIT";

interface PrintedReceiptSnapshot {
  receiptNo: string;
  soldAt: string;
  customerName: string;
  paymentMode: PaymentModeOption;
  receiptFormat: "THERMAL_80MM" | "A4";
  items: CartLine[];
  subtotal: number;
  discountPkr: number;
  grandTotal: number;
  paidPkr: number;
  changeReturn: number;
  udhaarBalance: number;
}

const PAYMENT_MODES: Array<{
  value: PaymentModeOption;
  label: string;
  shortcut: string;
}> = [
  { value: "CASH", label: "Cash", shortcut: "Alt+1" },
  { value: "RAAST_BANK", label: "Raast / Bank", shortcut: "Alt+2" },
  { value: "EASYPAISA_JAZZCASH", label: "EP / JazzCash", shortcut: "Alt+3" },
  { value: "UDHAAR", label: "Udhaar", shortcut: "Alt+4" },
  { value: "SPLIT", label: "Split", shortcut: "Alt+5" },
];

const KEYBOARD_SHORTCUTS: Array<{ key: string; action: string }> = [
  { key: "F1 / ?", action: "Toggle keyboard shortcuts guide" },
  { key: "F2", action: "Focus barcode / item search" },
  { key: "Arrow Up / Down", action: "Select item in search results" },
  { key: "Enter (in search)", action: "Add scanned / highlighted item" },
  { key: "F3", action: "Focus customer selector" },
  { key: "F4", action: "Focus discount input" },
  { key: "F6", action: "Focus cash / amount received" },
  { key: "F7", action: "Open held bills drawer" },
  { key: "F8", action: "Hold current bill" },
  { key: "F9", action: "Toggle full-screen POS mode" },
  { key: "F10", action: "Complete sale & print receipt" },
  { key: "Alt + 1..5", action: "Switch payment mode (Cash..Split)" },
  { key: "Alt + / Alt -", action: "Adjust selected row qty (+/- 1)" },
  { key: "Esc", action: "Close modal or exit full screen" },
];

export function PosClient({
  workspaceId,
  workspaceName,
  workspaceCity,
  workspacePhone,
  receiptFooter,
  initialProducts,
  initialCustomers,
  initialHeldBills,
  initialCompletedSales = [],
}: {
  workspaceId: string;
  workspaceName: string;
  workspaceCity: string | null;
  workspacePhone: string | null;
  receiptFooter?: string | null;
  initialProducts: PosProductDTO[];
  initialCustomers: PosCustomerDTO[];
  initialHeldBills: HeldBillDTO[];
  initialCompletedSales?: CompletedPosSaleDTO[];
}) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const customerRef = useRef<HTMLSelectElement>(null);
  const discountRef = useRef<HTMLInputElement>(null);
  const receivedRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useSyncedState<PosProductDTO[]>(initialProducts);
  const [customers, setCustomers] = useSyncedState<PosCustomerDTO[]>(initialCustomers);
  const [heldBills, setHeldBills] = useSyncedState<HeldBillDTO[]>(initialHeldBills);
  const [completedSales, setCompletedSales] = useSyncedState<CompletedPosSaleDTO[]>(
    initialCompletedSales
  );

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);
  const [invoicesDrawerOpen, setInvoicesDrawerOpen] = useState(false);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [editingSale, setEditingSale] = useState<CompletedPosSaleDTO | null>(null);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [selectedCartIdx, setSelectedCartIdx] = useState<number>(0);
  const [activeHoldId, setActiveHoldId] = useState<string | null>(null);

  // Quick Custom / Misc Item bar
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customQty, setCustomQty] = useState("1");

  const [partyId, setPartyId] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<PaymentModeOption>("CASH");
  const [discountStr, setDiscountStr] = useState("0");
  const [receivedStr, setReceivedStr] = useState("");

  // Split payment legs
  const [splitCash, setSplitCash] = useState("");
  const [splitRaast, setSplitRaast] = useState("");
  const [splitWallet, setSplitWallet] = useState("");

  const [receiptFormat, setReceiptFormat] = useState<"THERMAL_80MM" | "A4">(
    "THERMAL_80MM"
  );
  const [lastReceipt, setLastReceipt] = useState<PrintedReceiptSnapshot | null>(null);

  // Inline + Add Customer
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");

  const [error, setError] = useAutoDismissState(null, 4500);
  const [notice, setNotice] = useAutoDismissState(null, 3500);
  const [submitting, setSubmitting] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category && p.category.trim()) set.add(p.category.trim());
    });
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (selectedCategory !== "ALL" && (p.category ?? "").trim() !== selectedCategory) {
          return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.sku?.toLowerCase().includes(q) ?? false) ||
          (p.barcode?.toLowerCase().includes(q) ?? false)
        );
      })
      .slice(0, isFullscreen ? 24 : 16);
  }, [products, search, selectedCategory, isFullscreen]);

  const subtotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
    [cart]
  );
  const totalQty = useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity, 0),
    [cart]
  );
  const discountPkr = Math.max(0, Math.min(Number(discountStr || 0), subtotal));
  const grandTotal = Math.max(0, subtotal - discountPkr);

  const splitTotal =
    Number(splitCash || 0) + Number(splitRaast || 0) + Number(splitWallet || 0);
  const effectiveReceived =
    paymentMode === "SPLIT"
      ? splitTotal
      : paymentMode === "UDHAAR"
        ? Number(receivedStr || 0)
        : receivedStr === ""
          ? grandTotal
          : Number(receivedStr || 0);

  const changeReturn = Math.max(0, effectiveReceived - grandTotal);
  const udhaarBalance = Math.max(0, grandTotal - effectiveReceived);

  const selectedCustomer = customers.find((c) => c.id === partyId) ?? null;

  const toggleFullscreen = useCallback(async () => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        void rootRef.current?.requestFullscreen?.().catch(() => undefined);
      } else if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => undefined);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [isFullscreen]);

  const getMaxAllowedQty = useCallback(
    (product: PosProductDTO) => {
      if (!editingSale) return product.stockQty;
      const origQty = editingSale.items
        .filter((i) => i.inventoryItemId === product.id)
        .reduce((s, i) => s + i.quantity, 0);
      return product.stockQty + origQty;
    },
    [editingSale]
  );

  const addItemToCart = useCallback(
    (product: PosProductDTO) => {
      const maxAllowed = getMaxAllowedQty(product);
      if (maxAllowed <= 0) {
        setError(`"${product.name}" is out of stock.`);
        return;
      }
      const existingLine = cart.find((c) => c.inventoryItemId === product.id);
      if (existingLine && existingLine.quantity >= maxAllowed) {
        setError(
          `Only ${maxAllowed} ${product.unit} available for "${product.name}".`
        );
        return;
      }

      setError(null);
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.inventoryItemId === product.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
          setSelectedCartIdx(idx);
          return next;
        }
        setSelectedCartIdx(prev.length);
        return [
          ...prev,
          {
            inventoryItemId: product.id,
            itemName: product.name,
            unit: product.unit,
            quantity: 1,
            unitPrice: product.salePrice,
            costPrice: product.costPrice,
          },
        ];
      });
    },
    [cart, getMaxAllowedQty, setError]
  );

  const updateLineQty = useCallback(
    (index: number, delta: number) => {
      setError(null);
      setCart((prev) =>
        prev
          .map((line, i) => {
            if (i !== index) return line;
            const nextQty = Math.max(0, line.quantity + delta);
            if (delta > 0 && line.inventoryItemId) {
              const prod = products.find((p) => p.id === line.inventoryItemId);
              if (prod) {
                const maxAllowed = getMaxAllowedQty(prod);
                if (nextQty > maxAllowed) {
                  setError(
                    `Only ${maxAllowed} ${prod.unit} available for "${prod.name}".`
                  );
                  return line;
                }
              }
            }
            return { ...line, quantity: nextQty };
          })
          .filter((line) => line.quantity > 0)
      );
    },
    [getMaxAllowedQty, products, setError]
  );

  const setExactLineQty = (index: number, nextQtyRaw: number) => {
    if (Number.isNaN(nextQtyRaw)) return;
    setError(null);
    if (nextQtyRaw <= 0) {
      setCart((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    setCart((prev) =>
      prev.map((line, i) => {
        if (i !== index) return line;
        if (line.inventoryItemId) {
          const prod = products.find((p) => p.id === line.inventoryItemId);
          if (prod) {
            const maxAllowed = getMaxAllowedQty(prod);
            if (nextQtyRaw > maxAllowed) {
              setError(
                `Only ${maxAllowed} ${prod.unit} available for "${prod.name}".`
              );
              return { ...line, quantity: maxAllowed };
            }
          }
        }
        return { ...line, quantity: nextQtyRaw };
      })
    );
  };

  const setLineUnitPrice = (index: number, nextPrice: number) => {
    if (Number.isNaN(nextPrice) || nextPrice < 0) return;
    setCart((prev) =>
      prev.map((line, i) =>
        i === index ? { ...line, unitPrice: nextPrice } : line
      )
    );
  };

  const resetCart = useCallback(() => {
    setCart([]);
    setSelectedCartIdx(0);
    setActiveHoldId(null);
    setEditingSale(null);
    setDiscountStr("0");
    setReceivedStr("");
    setSplitCash("");
    setSplitRaast("");
    setSplitWallet("");
    setPartyId("");
    setPaymentMode("CASH");
  }, []);

  const handleAddCustomLine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    const rate = Number(customPrice || 0);
    const qtyVal = Math.max(0.001, Number(customQty || 1));
    if (!trimmed || rate < 0) return;

    setCart((prev) => {
      setSelectedCartIdx(prev.length);
      return [
        ...prev,
        {
          inventoryItemId: null,
          itemName: trimmed,
          unit: "PCS",
          quantity: qtyVal,
          unitPrice: rate,
          costPrice: 0,
        },
      ];
    });
    setCustomName("");
    setCustomPrice("");
    setCustomQty("1");
    setCustomOpen(false);
    searchRef.current?.focus();
  };

  const handleSubmitSale = useCallback(
    async (mode: "COMPLETED" | "HOLD", printReceipt = true) => {
      if (cart.length === 0) {
        setError("Add at least one item to the bill.");
        return;
      }
      if (editingSale && mode === "HOLD") {
        setError("Cannot move an existing completed POS invoice to Hold. Cancel Edit first.");
        return;
      }
      setError(null);
      setNotice(null);
      setSubmitting(true);

      try {
        const isEditing = Boolean(editingSale);
        const payload = isEditing
          ? {
              partyId: partyId || null,
              paymentMode,
              discountPkr,
              cashReceivedPkr: effectiveReceived,
              splitLegs:
                paymentMode === "SPLIT"
                  ? [
                      { account: "CASH" as const, amountPkr: Number(splitCash || 0) },
                      { account: "RAAST_BANK" as const, amountPkr: Number(splitRaast || 0) },
                      {
                        account: "EASYPAISA_JAZZCASH" as const,
                        amountPkr: Number(splitWallet || 0),
                      },
                    ]
                  : undefined,
              receiptFormat,
              items: cart,
            }
          : {
              partyId: partyId || null,
              holdSaleId: activeHoldId,
              status: mode,
              paymentMode,
              discountPkr,
              cashReceivedPkr: effectiveReceived,
              splitLegs:
                paymentMode === "SPLIT"
                  ? [
                      { account: "CASH" as const, amountPkr: Number(splitCash || 0) },
                      { account: "RAAST_BANK" as const, amountPkr: Number(splitRaast || 0) },
                      {
                        account: "EASYPAISA_JAZZCASH" as const,
                        amountPkr: Number(splitWallet || 0),
                      },
                    ]
                  : undefined,
              receiptFormat,
              items: cart,
            };

        const endpoint = editingSale
          ? `/api/workspaces/${workspaceId}/pos/${editingSale.id}`
          : `/api/workspaces/${workspaceId}/pos`;

        const res = await fetch(endpoint, {
          method: editingSale ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
          setError(data.error ?? "Unable to save POS bill.");
          return;
        }

        if (mode === "HOLD") {
          setNotice(`Bill ${data.sale.receiptNo} placed on hold.`);
          const posRes = await fetch(`/api/workspaces/${workspaceId}/pos`);
          if (posRes.ok) {
            const posData = await posRes.json();
            setHeldBills(posData.heldBills ?? []);
          }
          resetCart();
          searchRef.current?.focus();
          return;
        }

        const snapshot: PrintedReceiptSnapshot = {
          receiptNo: data.sale.receiptNo,
          soldAt: data.sale.soldAt,
          customerName: selectedCustomer?.name ?? "Walk-in Customer",
          paymentMode,
          receiptFormat,
          items: cart.map((c) => ({ ...c })),
          subtotal,
          discountPkr,
          grandTotal,
          paidPkr: effectiveReceived,
          changeReturn,
          udhaarBalance,
        };
        setLastReceipt(snapshot);

        // Refresh POS lists & product stock from server
        const posRes = await fetch(`/api/workspaces/${workspaceId}/pos`);
        if (posRes.ok) {
          const posData = await posRes.json();
          setHeldBills(posData.heldBills ?? []);
          setCompletedSales(posData.completedSales ?? []);
        }

        setProducts((prev) =>
          prev.map((prod) => {
            const origQty = editingSale
              ? editingSale.items
                  .filter((i) => i.inventoryItemId === prod.id)
                  .reduce((s, i) => s + i.quantity, 0)
              : 0;
            const newQty = cart
              .filter((c) => c.inventoryItemId === prod.id)
              .reduce((s, c) => s + c.quantity, 0);
            const netDelta = origQty - newQty;
            return netDelta !== 0
              ? { ...prod, stockQty: prod.stockQty + netDelta }
              : prod;
          })
        );

        setNotice(
          isEditing
            ? `POS invoice ${data.sale.receiptNo} updated.`
            : `Sale ${data.sale.receiptNo} completed.`
        );
        resetCart();
        router.refresh();
        if (printReceipt) {
          setTimeout(() => {
            window.print();
            searchRef.current?.focus();
          }, 80);
        } else {
          searchRef.current?.focus();
        }
      } catch {
        setError("Network error while saving POS bill.");
      } finally {
        setSubmitting(false);
      }
    },
    [
      activeHoldId,
      cart,
      changeReturn,
      discountPkr,
      editingSale,
      effectiveReceived,
      grandTotal,
      partyId,
      paymentMode,
      receiptFormat,
      resetCart,
      router,
      selectedCustomer,
      setCompletedSales,
      setError,
      setHeldBills,
      setNotice,
      setProducts,
      splitCash,
      splitRaast,
      splitWallet,
      subtotal,
      udhaarBalance,
      workspaceId,
    ]
  );

  // Global keyboard shortcuts for zero-mouse POS speed
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1" || (e.key === "?" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement))) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === "F2") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === "F3") {
        e.preventDefault();
        customerRef.current?.focus();
      } else if (e.key === "F4") {
        e.preventDefault();
        discountRef.current?.focus();
        discountRef.current?.select();
      } else if (e.key === "F6") {
        e.preventDefault();
        receivedRef.current?.focus();
        receivedRef.current?.select();
      } else if (e.key === "F7") {
        e.preventDefault();
        setHeldDrawerOpen((prev) => !prev);
      } else if (e.key === "F8") {
        e.preventDefault();
        void handleSubmitSale("HOLD", false);
      } else if (e.key === "F9") {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === "F10") {
        e.preventDefault();
        void handleSubmitSale("COMPLETED", true);
      } else if (e.altKey && ["1", "2", "3", "4", "5"].includes(e.key)) {
        e.preventDefault();
        const mode = PAYMENT_MODES[Number(e.key) - 1];
        if (mode) setPaymentMode(mode.value);
      } else if (e.altKey && (e.key === "=" || e.key === "+") && cart.length > 0) {
        e.preventDefault();
        const targetIdx = Math.min(selectedCartIdx, cart.length - 1);
        updateLineQty(targetIdx, 1);
      } else if (e.altKey && e.key === "-" && cart.length > 0) {
        e.preventDefault();
        const targetIdx = Math.min(selectedCartIdx, cart.length - 1);
        updateLineQty(targetIdx, -1);
      } else if (e.key === "Escape") {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (heldDrawerOpen) {
          setHeldDrawerOpen(false);
        } else if (invoicesDrawerOpen) {
          setInvoicesDrawerOpen(false);
        } else if (customOpen) {
          setCustomOpen(false);
        } else if (isFullscreen) {
          void toggleFullscreen();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cart.length,
    customOpen,
    handleSubmitSale,
    heldDrawerOpen,
    invoicesDrawerOpen,
    isFullscreen,
    selectedCartIdx,
    shortcutsOpen,
    toggleFullscreen,
    updateLineQty,
  ]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && filteredProducts.length > 0) {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % filteredProducts.length);
      return;
    }
    if (e.key === "ArrowUp" && filteredProducts.length > 0) {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        (prev - 1 + filteredProducts.length) % filteredProducts.length
      );
      return;
    }
    if (e.key === "Enter" && filteredProducts.length > 0) {
      e.preventDefault();
      const trimmed = search.trim().toLowerCase();
      const exactBarcode = trimmed
        ? products.find(
            (p) => p.barcode && p.barcode.toLowerCase() === trimmed
          )
        : undefined;
      const clampedIdx = Math.min(highlightedIdx, filteredProducts.length - 1);
      const target = exactBarcode ?? filteredProducts[clampedIdx];
      if (target) {
        if (getMaxAllowedQty(target) <= 0) {
          setError(`"${target.name}" is out of stock and cannot be added.`);
          return;
        }
        addItemToCart(target);
        setSearch("");
        setHighlightedIdx(0);
      }
    }
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim()) return;
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/parties`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCustomerName.trim(),
          phone: newCustomerPhone.trim(),
          partyType: "CUSTOMER",
        }),
      });
      const data = await res.json();
      if (res.ok && data.party) {
        setCustomers((prev) => [...prev, data.party]);
        setPartyId(data.party.id);
        setNewCustomerName("");
        setNewCustomerPhone("");
        setAddingCustomer(false);
      }
    } catch {
      // ignore
    }
  };

  const loadHeldBill = (bill: HeldBillDTO) => {
    setEditingSale(null);
    setCart(bill.items);
    setSelectedCartIdx(0);
    setActiveHoldId(bill.id);
    setPartyId(bill.partyId ?? "");
    setDiscountStr(String(bill.discountTotal));
    setHeldDrawerOpen(false);
    setNotice(`Loaded held bill ${bill.receiptNo}.`);
    searchRef.current?.focus();
  };

  const resolveModeFromSale = (sale: CompletedPosSaleDTO): PaymentModeOption => {
    if (
      sale.paymentMode === "CASH" ||
      sale.paymentMode === "RAAST_BANK" ||
      sale.paymentMode === "EASYPAISA_JAZZCASH" ||
      sale.paymentMode === "UDHAAR" ||
      sale.paymentMode === "SPLIT"
    ) {
      return sale.paymentMode;
    }
    if (sale.paymentMethod === "CREDIT_KHATA") return "UDHAAR";
    if (sale.paymentMethod === "BANK_TRANSFER") return "RAAST_BANK";
    if (sale.paymentMethod === "EASYPAISA" || sale.paymentMethod === "JAZZCASH") {
      return "EASYPAISA_JAZZCASH";
    }
    if (sale.paymentMethod === "SPLIT") return "SPLIT";
    return "CASH";
  };

  const loadCompletedSaleForEdit = (sale: CompletedPosSaleDTO) => {
    const mode = resolveModeFromSale(sale);
    setEditingSale(sale);
    setActiveHoldId(null);
    setCart(sale.items.map((i) => ({ ...i })));
    setSelectedCartIdx(0);
    setPartyId(sale.partyId ?? "");
    setDiscountStr(String(sale.discountTotal));
    setPaymentMode(mode);
    setReceiptFormat(sale.receiptFormat);
    if (mode === "SPLIT") {
      const cashLeg = sale.splitLegs.find((l) => l.account === "CASH");
      const raastLeg = sale.splitLegs.find((l) => l.account === "RAAST_BANK");
      const walletLeg = sale.splitLegs.find(
        (l) => l.account === "EASYPAISA_JAZZCASH"
      );
      setSplitCash(cashLeg ? String(cashLeg.amountPkr) : "");
      setSplitRaast(raastLeg ? String(raastLeg.amountPkr) : "");
      setSplitWallet(walletLeg ? String(walletLeg.amountPkr) : "");
      setReceivedStr("");
    } else {
      setSplitCash("");
      setSplitRaast("");
      setSplitWallet("");
      setReceivedStr(String(sale.paidAmount + sale.changeAmount));
    }
    setInvoicesDrawerOpen(false);
    setError(null);
    setNotice(`Editing POS invoice ${sale.receiptNo}.`);
    searchRef.current?.focus();
  };

  const printCompletedSale = (sale: CompletedPosSaleDTO) => {
    const mode = resolveModeFromSale(sale);
    setLastReceipt({
      receiptNo: sale.receiptNo,
      soldAt: sale.soldAt,
      customerName: sale.partyName,
      paymentMode: mode,
      receiptFormat: sale.receiptFormat,
      items: sale.items.map((i) => ({ ...i })),
      subtotal: sale.subtotal,
      discountPkr: sale.discountTotal,
      grandTotal: sale.grandTotal,
      paidPkr: sale.paidAmount + sale.changeAmount,
      changeReturn: sale.changeAmount,
      udhaarBalance: Math.max(0, sale.grandTotal - sale.paidAmount),
    });
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const filteredCompletedSales = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return completedSales;
    return completedSales.filter(
      (s) =>
        s.receiptNo.toLowerCase().includes(q) ||
        s.partyName.toLowerCase().includes(q)
    );
  }, [completedSales, invoiceSearch]);

  const triggerReprintLast = () => {
    if (!lastReceipt) return;
    setTimeout(() => {
      window.print();
    }, 60);
  };

  return (
    <div
      ref={rootRef}
      className={
        isFullscreen
          ? "fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-page)] p-4 sm:p-5 space-y-4"
          : "space-y-4"
      }
    >
      {/* POS Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              POS Terminal
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Fast billing counter with barcode scan, quick tenders, held bills &amp; keyboard keys
            </p>
          </div>
          {lastReceipt ? (
            <Button size="sm" variant="secondary" onClick={triggerReprintLast}>
              <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="tabular-nums">Reprint {lastReceipt.receiptNo}</span>
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShortcutsOpen((prev) => !prev)}
          >
            <Keyboard className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Keys (F1)</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setInvoicesDrawerOpen(true)}
          >
            <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">
              POS Invoices ({completedSales.length})
            </span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setHeldDrawerOpen(true)}
          >
            <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">Held ({heldBills.length}) [F7]</span>
          </Button>
          {cart.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={resetCart}>
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Clear Bill</span>
            </Button>
          ) : null}
          <Button
            variant={isFullscreen ? "primary" : "secondary"}
            size="sm"
            onClick={() => void toggleFullscreen()}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>{isFullscreen ? "Exit Full Screen (F9)" : "Full Screen (F9)"}</span>
          </Button>
        </div>
      </div>

      {/* Always-Scannable Keyboard Quick-Keys Helper Strip */}
      <div className="no-print flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
        <span className="font-semibold uppercase tracking-wider text-[var(--text-primary)]">
          Quick Keys:
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">F2</code> Search
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">Up/Down + Enter</code> Pick
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">F3</code> Customer
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">F4</code> Discount
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">F6</code> Cash Paid
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">Alt+1..5</code> Mode
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">Alt +/-</code> Qty
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">F8</code> Hold
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5">
          <code className="font-mono font-semibold text-[var(--text-primary)]">F9</code> Full Screen
        </span>
        <span className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-accent-soft)] px-2 py-0.5 text-[var(--accent-primary)]">
          <code className="font-mono font-semibold">F10</code> Complete &amp; Print
        </span>
      </div>

      {editingSale ? (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--accent-primary)] bg-[var(--bg-accent-soft)] px-3 py-2 text-xs">
          <div>
            <span className="font-bold text-[var(--accent-primary)]">
              Editing POS Invoice {editingSale.receiptNo}
            </span>
            <span className="ml-2 text-[var(--text-muted)]">
              Update items, customer, discount, or payment and click Update Receipt.
            </span>
          </div>
          <Button size="sm" variant="secondary" onClick={resetCart}>
            Cancel Edit
          </Button>
        </div>
      ) : null}

      {error ? (
        <div className="no-print flex items-center justify-between gap-2 rounded-[8px] border border-[var(--semantic-negative)] bg-[var(--semantic-negative-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-negative)]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
      {notice ? (
        <div className="no-print flex items-center justify-between gap-2 rounded-[8px] border border-[var(--semantic-positive)] bg-[var(--semantic-positive-soft)] px-3 py-2 text-xs font-medium text-[var(--semantic-positive)]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
            className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* 2-Column Spacious Real-POS Grid (no on-screen Receipt Preview) */}
      <div className="no-print grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        {/* LEFT: Search, Categories, Quick-Pick Grid, Active Bill Table */}
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              {/* Search + Custom Item Toggle */}
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
                    strokeWidth={1.75}
                  />
                  <input
                    ref={searchRef}
                    autoFocus
                    type="text"
                    placeholder="Scan barcode or search item name / SKU (F2)..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setHighlightedIdx(0);
                    }}
                    onKeyDown={handleSearchKeyDown}
                    className="h-9 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
                <Button
                  variant={customOpen ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setCustomOpen((prev) => !prev)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Custom Item</span>
                </Button>
              </div>

              {/* Inline Misc / Custom Item Bar */}
              {customOpen ? (
                <form
                  onSubmit={handleAddCustomLine}
                  className="grid gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <Input
                      placeholder="Custom item / service name"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Rate (Rs.)"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      min="0.001"
                      step="0.001"
                      placeholder="Qty"
                      value={customQty}
                      onChange={(e) => setCustomQty(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Button type="submit" fullWidth size="sm" className="h-9">
                      Add
                    </Button>
                  </div>
                </form>
              ) : null}

              {/* Category Filter Strip */}
              {categories.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("ALL");
                      setHighlightedIdx(0);
                    }}
                    className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selectedCategory === "ALL"
                        ? "border-[var(--accent-primary)] bg-[var(--bg-accent-soft)] text-[var(--accent-primary)]"
                        : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    All Items
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setHighlightedIdx(0);
                      }}
                      className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? "border-[var(--accent-primary)] bg-[var(--bg-accent-soft)] text-[var(--accent-primary)]"
                          : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Quick-Pick Product Grid */}
              <div
                className={`grid grid-cols-2 gap-2 sm:grid-cols-3 ${
                  isFullscreen ? "lg:grid-cols-4" : ""
                }`}
              >
                {filteredProducts.length === 0 ? (
                  <p className="col-span-full py-4 text-center text-xs text-[var(--text-muted)]">
                    No matching catalog items found. Use &ldquo;Custom Item&rdquo; above or adjust search.
                  </p>
                ) : (
                  filteredProducts.map((product, idx) => {
                    const isOutOfStock = getMaxAllowedQty(product) <= 0;
                    const isHighlighted = idx === highlightedIdx && search.trim().length > 0;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        disabled={isOutOfStock}
                        aria-disabled={isOutOfStock}
                        onClick={() => addItemToCart(product)}
                        className={`flex flex-col justify-between rounded-[8px] border p-2.5 text-left transition-colors ${
                          isHighlighted
                            ? "border-[var(--accent-primary)] bg-[var(--bg-accent-soft)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)]"
                        } ${
                          isOutOfStock
                            ? "cursor-not-allowed opacity-50"
                            : "cursor-pointer hover:border-[var(--accent-primary)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {product.name}
                          </p>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums">
                          <span className="font-bold text-[var(--accent-primary)]">
                            {formatPkr(product.salePrice)}
                          </span>
                          <span
                            className={
                              isOutOfStock
                                ? "font-semibold text-[var(--semantic-negative)]"
                                : "text-[var(--text-muted)]"
                            }
                          >
                            {isOutOfStock
                              ? "Out of stock"
                              : `${product.stockQty} ${product.unit}`}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>

          {/* Active Bill Table */}
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead numeric>Rate (Rs.)</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead numeric>Total</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {cart.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-xs text-[var(--text-muted)]">
                      Bill is empty. Scan a barcode or pick an item above.
                    </TableCell>
                  </TableRow>
                ) : (
                  cart.map((line, index) => (
                    <TableRow
                      key={`${line.inventoryItemId ?? line.itemName}-${index}`}
                      onClick={() => setSelectedCartIdx(index)}
                      className={
                        index === selectedCartIdx
                          ? "bg-[var(--bg-accent-soft)]/40"
                          : undefined
                      }
                    >
                      <TableCell className="font-semibold">
                        <div>{line.itemName}</div>
                        <div className="text-[11px] font-normal text-[var(--text-muted)]">
                          {line.unit}
                          {!line.inventoryItemId ? " • Custom" : ""}
                        </div>
                      </TableCell>
                      <TableCell numeric>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) =>
                            setLineUnitPrice(index, Number(e.target.value || 0))
                          }
                          aria-label={`Rate for ${line.itemName}`}
                          className="h-7 w-20 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-right text-xs font-medium tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </TableCell>
                      <TableCell>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateLineQty(index, -1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="number"
                            min="0.001"
                            step="1"
                            value={line.quantity}
                            onChange={(e) =>
                              setExactLineQty(index, Number(e.target.value || 0))
                            }
                            aria-label={`Quantity for ${line.itemName}`}
                            className="h-7 w-12 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] text-center text-xs font-semibold tabular-nums focus:border-[var(--accent-primary)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => updateLineQty(index, 1)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </TableCell>
                      <TableCell numeric className="font-semibold">
                        {formatPkr(line.quantity * line.unitPrice)}
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          type="button"
                          onClick={() => updateLineQty(index, -line.quantity)}
                          className="text-[var(--text-muted)] hover:text-[var(--semantic-negative)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </div>

        {/* RIGHT: Real-POS Checkout & Payment Dock */}
        <Card className="h-fit xl:sticky xl:top-4">
          <CardHeader>
            <CardTitle>Checkout &amp; Payment</CardTitle>
            <div className="flex items-center gap-2">
              <Badge tone="accent" className="tabular-nums">
                {cart.length} lines • {totalQty} qty
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Customer + Balance + Inline Add */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Customer (F3)
                </span>
                <button
                  type="button"
                  onClick={() => setAddingCustomer((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  <UserPlus className="h-3 w-3" />
                  <span>+ Add Customer</span>
                </button>
              </div>
              <Select
                ref={customerRef}
                value={partyId}
                onChange={(e) => setPartyId(e.target.value)}
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.phone ? ` (${c.phone})` : ""}
                  </option>
                ))}
              </Select>

              {selectedCustomer ? (
                <div className="flex items-center justify-between rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px]">
                  <span className="text-[var(--text-muted)]">Account Balance</span>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {formatPkr(Math.abs(selectedCustomer.currentBalance))}{" "}
                    {selectedCustomer.balanceDir}
                  </span>
                </div>
              ) : null}

              {addingCustomer ? (
                <form
                  onSubmit={handleAddCustomer}
                  className="space-y-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5"
                >
                  <Input
                    placeholder="Customer Name"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    required
                  />
                  <div className="flex gap-2">
                    <Input
                      placeholder="Phone"
                      value={newCustomerPhone}
                      onChange={(e) => setNewCustomerPhone(e.target.value)}
                    />
                    <Button type="submit" size="sm">
                      Add
                    </Button>
                  </div>
                </form>
              ) : null}
            </div>

            {/* 1-Click Payment Mode Selector */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Payment Mode (Alt+1..5)
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {PAYMENT_MODES.map((m) => {
                  const active = paymentMode === m.value;
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setPaymentMode(m.value)}
                      className={`flex items-center justify-between rounded-[8px] border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--accent-primary)] bg-[var(--bg-accent-soft)] font-semibold text-[var(--accent-primary)]"
                          : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                      }`}
                    >
                      <span>{m.label}</span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {m.shortcut}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Discount + Quick Discount Pills */}
            <div className="space-y-1.5">
              <Input
                ref={discountRef}
                label="Discount (Rs.) [F4]"
                type="number"
                min="0"
                value={discountStr}
                onChange={(e) => setDiscountStr(e.target.value)}
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "No Disc", val: 0 },
                  { label: "Rs. 50", val: 50 },
                  { label: "Rs. 100", val: 100 },
                  { label: "5%", val: Math.round(subtotal * 0.05) },
                  { label: "10%", val: Math.round(subtotal * 0.1) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDiscountStr(String(preset.val))}
                    className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Cash / Split Payment + Quick Note Tenders */}
            {paymentMode === "SPLIT" ? (
              <div className="grid grid-cols-3 gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5">
                <Input
                  label="Cash"
                  type="number"
                  min="0"
                  value={splitCash}
                  onChange={(e) => setSplitCash(e.target.value)}
                />
                <Input
                  label="Raast/Bank"
                  type="number"
                  min="0"
                  value={splitRaast}
                  onChange={(e) => setSplitRaast(e.target.value)}
                />
                <Input
                  label="EP/JC"
                  type="number"
                  min="0"
                  value={splitWallet}
                  onChange={(e) => setSplitWallet(e.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Input
                  ref={receivedRef}
                  label="Cash / Amount Received (Rs.) [F6]"
                  type="number"
                  min="0"
                  placeholder={paymentMode === "UDHAAR" ? "0" : String(grandTotal)}
                  value={receivedStr}
                  onChange={(e) => setReceivedStr(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReceivedStr(String(grandTotal))}
                    className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Exact
                  </button>
                  {[500, 1000, 2000, 5000].map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => setReceivedStr(String(note))}
                      className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Rs. {note.toLocaleString("en-PK")}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Totals Summary + Receipt Print Format */}
            <div className="space-y-1.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatPkr(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Discount</span>
                <span className="font-semibold tabular-nums">-{formatPkr(discountPkr)}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-[var(--border-default)] pt-2">
                <span className="text-sm font-bold">Net Total</span>
                <span className="text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
                  {formatPkr(grandTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Change Return</span>
                <span className="font-semibold text-[var(--semantic-positive)] tabular-nums">
                  {formatPkr(changeReturn)}
                </span>
              </div>
              {udhaarBalance > 0 ? (
                <div className="flex justify-between">
                  <span className="text-[var(--semantic-warning)]">Udhaar Added</span>
                  <span className="font-semibold text-[var(--semantic-warning)] tabular-nums">
                    {formatPkr(udhaarBalance)}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-[var(--border-default)] pt-2">
                <span className="text-[var(--text-muted)]">Print Format</span>
                <select
                  value={receiptFormat}
                  onChange={(e) =>
                    setReceiptFormat(e.target.value as "THERMAL_80MM" | "A4")
                  }
                  className="h-7 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-xs font-medium"
                >
                  <option value="THERMAL_80MM">80mm Thermal</option>
                  <option value="A4">A4 Invoice</option>
                </select>
              </div>
            </div>

            {/* Primary Checkout Buttons */}
            <div className="space-y-2">
              <Button
                fullWidth
                disabled={submitting || cart.length === 0}
                onClick={() => void handleSubmitSale("COMPLETED", true)}
              >
                <Printer className="h-4 w-4" strokeWidth={1.75} />
                <span>
                  {submitting
                    ? "Processing..."
                    : editingSale
                      ? "Update & Print Receipt (F10)"
                      : "Complete & Print Receipt (F10)"}
                </span>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  disabled={submitting || cart.length === 0}
                  onClick={() => void handleSubmitSale("COMPLETED", false)}
                >
                  {editingSale ? "Update (No Print)" : "Save (No Print)"}
                </Button>
                {editingSale ? (
                  <Button
                    variant="secondary"
                    disabled={submitting}
                    onClick={resetCart}
                  >
                    Cancel Edit
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    disabled={submitting || cart.length === 0}
                    onClick={() => void handleSubmitSale("HOLD", false)}
                  >
                    Hold Bill (F8)
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Print-Only Receipt (hidden completely on screen, renders cleanly on Print / F10) */}
      {lastReceipt ? (
        <div
          className={`print-area hidden bg-white p-4 text-black ${
            lastReceipt.receiptFormat === "THERMAL_80MM"
              ? "print-area-80mm mx-auto max-w-[300px]"
              : ""
          }`}
        >
          <div className="border-b border-dashed border-gray-300 pb-2 text-center">
            <p className="text-sm font-bold">{workspaceName}</p>
            {workspaceCity ? (
              <p className="text-[11px] text-gray-600">{workspaceCity}</p>
            ) : null}
            {workspacePhone ? (
              <p className="text-[11px] text-gray-600">{workspacePhone}</p>
            ) : null}
          </div>

          <div className="mt-2 space-y-0.5 text-[11px] text-gray-700">
            <div className="flex justify-between">
              <span>Receipt:</span>
              <span className="font-semibold tabular-nums">{lastReceipt.receiptNo}</span>
            </div>
            <div className="flex justify-between">
              <span>Customer:</span>
              <span>{lastReceipt.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span>Mode:</span>
              <span>{lastReceipt.paymentMode}</span>
            </div>
            <div className="flex justify-between">
              <span>Date:</span>
              <span className="tabular-nums">
                {new Date(lastReceipt.soldAt).toLocaleString("en-PK")}
              </span>
            </div>
          </div>

          <div className="mt-3 border-y border-dashed border-gray-300 py-2">
            <div className="mb-1 flex justify-between text-[10px] font-bold uppercase text-gray-600">
              <span>Item</span>
              <span>Qty x Rate = Total</span>
            </div>
            <div className="space-y-1 text-[11px]">
              {lastReceipt.items.map((line, i) => (
                <div key={i} className="flex justify-between gap-2">
                  <span className="truncate">{line.itemName}</span>
                  <span className="shrink-0 tabular-nums">
                    {line.quantity} x {line.unitPrice} ={" "}
                    <strong>{formatPkr(line.quantity * line.unitPrice)}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-2 space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatPkr(lastReceipt.subtotal)}</span>
            </div>
            {lastReceipt.discountPkr > 0 ? (
              <div className="flex justify-between">
                <span>Discount</span>
                <span className="tabular-nums">-{formatPkr(lastReceipt.discountPkr)}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-gray-300 pt-1 text-xs font-bold">
              <span>NET TOTAL</span>
              <span className="tabular-nums">{formatPkr(lastReceipt.grandTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Paid</span>
              <span className="tabular-nums">{formatPkr(lastReceipt.paidPkr)}</span>
            </div>
            {lastReceipt.changeReturn > 0 ? (
              <div className="flex justify-between">
                <span>Change</span>
                <span className="tabular-nums">{formatPkr(lastReceipt.changeReturn)}</span>
              </div>
            ) : null}
            {lastReceipt.udhaarBalance > 0 ? (
              <div className="flex justify-between font-semibold">
                <span>Udhaar Added</span>
                <span className="tabular-nums">{formatPkr(lastReceipt.udhaarBalance)}</span>
              </div>
            ) : null}
          </div>

          <p className="mt-3 border-t border-dashed border-gray-300 pt-2 text-center text-[10px] text-gray-500">
            {receiptFooter?.trim() || "Thank you for your business — Powered by businessOS"}
          </p>
        </div>
      ) : null}

      {/* Completed POS Invoices Drawer */}
      {invoicesDrawerOpen ? (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/35">
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div>
                <h2 className="text-sm font-bold">
                  POS Invoices ({completedSales.length})
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Load any completed POS receipt into the terminal to edit or reprint
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInvoicesDrawerOpen(false)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3">
              <Input
                placeholder="Search receipt # or customer..."
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
              />
            </div>

            <div className="space-y-2.5">
              {filteredCompletedSales.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No completed POS invoices found.
                </p>
              ) : (
                filteredCompletedSales.map((sale) => {
                  const unpaid = Math.max(0, sale.grandTotal - sale.paidAmount);
                  return (
                    <div
                      key={sale.id}
                      className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-bold tabular-nums text-[var(--text-primary)]">
                            {sale.receiptNo}
                          </p>
                          <Badge tone="default">{sale.paymentMethod}</Badge>
                          {unpaid > 0 ? (
                            <Badge tone="warning">
                              Due {formatPkr(unpaid)}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                          {sale.partyName} • {sale.items.length} items •{" "}
                          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                            {formatPkr(sale.grandTotal)}
                          </span>
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
                          {new Date(sale.soldAt).toLocaleString("en-PK")}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => printCompletedSale(sale)}
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => loadCompletedSaleForEdit(sale)}
                        >
                          Edit
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Held Bills Drawer */}
      {heldDrawerOpen ? (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/35">
          <div className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--border-default)] bg-[var(--bg-card)] p-5">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h2 className="text-sm font-bold">Held Bills ({heldBills.length})</h2>
              <button
                type="button"
                onClick={() => setHeldDrawerOpen(false)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {heldBills.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No bills on hold.</p>
              ) : (
                heldBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3"
                  >
                    <div>
                      <p className="text-xs font-bold tabular-nums">{bill.receiptNo}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {bill.partyName} • {bill.items.length} items •{" "}
                        <span className="tabular-nums">{formatPkr(bill.grandTotal)}</span>
                      </p>
                    </div>
                    <Button size="sm" onClick={() => loadHeldBill(bill)}>
                      Resume
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Keyboard Shortcuts Reference Modal (F1 / ?) */}
      {shortcutsOpen ? (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>POS Keyboard Shortcuts</CardTitle>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="rounded-[6px] border border-[var(--border-default)] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-2">
              {KEYBOARD_SHORTCUTS.map((sc) => (
                <div
                  key={sc.key}
                  className="flex items-center justify-between rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                >
                  <span className="text-[var(--text-primary)]">{sc.action}</span>
                  <code className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-primary)]">
                    {sc.key}
                  </code>
                </div>
              ))}
              <div className="pt-2 text-right">
                <Button variant="secondary" size="sm" onClick={() => setShortcutsOpen(false)}>
                  Close (Esc)
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
