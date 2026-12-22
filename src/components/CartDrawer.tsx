import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { ProductVisual } from './ProductVisual.tsx';
import { formatINR } from '../lib/api.ts';
import type { CartState } from '../types.ts';

interface CartDrawerProps {
  open: boolean;
  cart: CartState;
  signedIn: boolean;
  onClose: () => void;
  onUpdateQty: (productId: number, qty: number) => void;
  onRemoveItem: (productId: number) => void;
  onProceedToCheckout: () => void;
  onOpenAuth: () => void;
}

export function CartDrawer({
  open,
  cart,
  signedIn,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
  onOpenAuth,
}: CartDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className="relative z-10 w-full max-w-md h-full bg-white dark:bg-[#111827] border-l border-[#E4E7EC] dark:border-[#1F2937] flex flex-col shadow-2xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC] dark:border-[#1F2937]">
          <div className="flex items-baseline gap-2">
            <h2 className="text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Shopping Cart</h2>
            <span className="text-xs font-mono text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1F2937] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {!signedIn ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-4 py-12">
              <ShoppingBag className="w-10 h-10 text-[#94A3B8] stroke-[1.5]" />
              <div>
                <p className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">Sign in to save your cart</p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8] max-w-xs">
                  Cart items are persisted directly in the relational database and validated against live warehouse stock.
                </p>
              </div>
              <button
                type="button"
                onClick={() => { onClose(); onOpenAuth(); }}
                className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium transition-colors"
              >
                Sign In or Register
              </button>
            </div>
          ) : cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
              <ShoppingBag className="w-10 h-10 text-[#94A3B8] stroke-[1.5]" />
              <p className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">Your cart is empty</p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Browse the catalog to add items.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E7EC] dark:divide-[#1F2937]">
              {cart.items.map((item) => (
                <li key={item.productId} className="py-4 flex gap-4">
                  <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 border border-[#E4E7EC] dark:border-[#1F2937]">
                    <ProductVisual
                      imageUrl={item.imageUrl}
                      visualVariant={item.visualVariant}
                      name={item.name}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">{item.name}</p>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#94A3B8] hover:text-[#B91C1C] transition-colors shrink-0 p-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {formatINR(item.price)} each · {item.quantityAvailable} in stock
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D0D5DD] dark:border-[#334155] rounded-lg">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-[#1F2937] rounded-l-lg transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-3 text-xs font-mono font-medium tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.quantityAvailable}
                          onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-[#1F2937] rounded-r-lg transition-colors disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="text-sm font-mono font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                        {formatINR(item.lineTotal)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {signedIn && cart.items.length > 0 && (
          <div className="border-t border-[#E4E7EC] dark:border-[#1F2937] px-6 py-5 space-y-3 bg-[#F8FAFC] dark:bg-[#0B0F17]">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatINR(cart.pricing.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                <span>Estimated GST (18%)</span>
                <span className="font-mono tabular-nums">{formatINR(cart.pricing.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
                <span>Delivery</span>
                <span className="font-mono tabular-nums">
                  {cart.pricing.deliveryCharge === 0 ? 'Free' : formatINR(cart.pricing.deliveryCharge)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E4E7EC] dark:border-[#1F2937] flex justify-between text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatINR(cart.pricing.totalAmount)}</span>
              </div>
            </div>
            {cart.pricing.subtotal < 1999 && (
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Add {formatINR(1999 - cart.pricing.subtotal)} more for free standard delivery.
              </p>
            )}
            <button
              type="button"
              onClick={() => { onClose(); onProceedToCheckout(); }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
