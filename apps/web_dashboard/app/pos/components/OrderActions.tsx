'use client';

interface OrderActionsProps {
  onDiscount: () => void;
  onHoldOrder: () => void;
  onViewHeldOrders: () => void;
  onClearCart: () => void;
  onSubmitOrder: () => void;
  onPay: () => void;
  isSubmitting: boolean;
  cartEmpty: boolean;
  total: number;
}

export default function OrderActions({
  onDiscount,
  onHoldOrder,
  onViewHeldOrders,
  onClearCart,
  onSubmitOrder,
  onPay,
  isSubmitting,
  cartEmpty,
  total
}: OrderActionsProps) {
  return (
    <div className="p-3 border-t border-white/5 space-y-2 bg-slate-900/60 backdrop-blur-md">
      {/* Quick Actions */}
      <div className="grid grid-cols-4 gap-2">
        <button
          onClick={onDiscount}
          disabled={cartEmpty}
          className="flex flex-col items-center gap-1 p-1.5 bg-white/5 border border-white/5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <span className="text-lg">🏷️</span>
          <span className="text-[9px]">Discount</span>
        </button>

        <button
          onClick={onHoldOrder}
          disabled={cartEmpty}
          className="flex flex-col items-center gap-1 p-1.5 bg-white/5 border border-white/5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <span className="text-lg">⏸️</span>
          <span className="text-[9px]">Hold</span>
        </button>

        <button
          onClick={onViewHeldOrders}
          className="flex flex-col items-center gap-1 p-1.5 bg-white/5 border border-white/5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-all"
        >
          <span className="text-lg">📂</span>
          <span className="text-[9px]">Recall</span>
        </button>

        <button
          onClick={onClearCart}
          disabled={cartEmpty}
          className="flex flex-col items-center gap-1 p-1.5 bg-white/5 border border-white/5 rounded-lg text-slate-400 hover:bg-red-500/20 hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <span className="text-lg">🗑️</span>
          <span className="text-[9px]">Clear</span>
        </button>
      </div>

      {/* Main Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onSubmitOrder}
          disabled={cartEmpty || isSubmitting}
          className="flex items-center justify-center gap-2 p-3 bg-emerald-600 shadow-lg shadow-emerald-500/20 rounded-xl text-white font-bold hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm"
        >
          {isSubmitting ? (
            <>
              <span className="animate-spin">⏳</span>
              Process...
            </>
          ) : (
            <>
              <span>🧾</span>
              Print KOT
            </>
          )}
        </button>

        <button
          onClick={onPay}
          disabled={cartEmpty || isSubmitting}
          className="flex items-center justify-center gap-2 p-3 bg-indigo-600 shadow-lg shadow-indigo-500/20 rounded-xl text-white font-bold hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all text-sm"
        >
          {isSubmitting ? (
            <>
              <span className="animate-spin">⏳</span>
              Process...
            </>
          ) : (
            <>
              <span>💰</span>
              Pay ₹{total.toFixed(0)}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
