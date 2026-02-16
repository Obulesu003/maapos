import { Tag, Pause, RotateCcw, Trash2, Printer, CreditCard, Loader2, BookOpen } from 'lucide-react';

interface OrderActionsProps {
  onDiscount: () => void;
  onHoldOrder: () => void;
  onViewHeldOrders: () => void;
  onClearCart: () => void;
  onSubmitOrder: () => void;
  onPay: () => void;
  onCollectUdhar?: () => void;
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
  onCollectUdhar,
  isSubmitting,
  cartEmpty,
  total
}: OrderActionsProps) {
  return (
    <div className="p-3 border-t border-white/10 space-y-3 bg-slate-900 pb-6 md:pb-3">
      {/* Quick Actions */}
      <div className="grid grid-cols-5 gap-2">
        <button
          onClick={onDiscount}
          disabled={cartEmpty}
          className="flex flex-col items-center gap-1 p-2 bg-white/5 border border-white/5 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation group"
        >
          <Tag className="w-5 h-5 text-slate-500 group-hover:text-indigo-400 transition-colors" />
          <span className="text-[10px] font-medium">Discount</span>
        </button>

        <button
          onClick={onHoldOrder}
          disabled={cartEmpty}
          className="flex flex-col items-center gap-1 p-2 bg-white/5 border border-white/5 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation group"
        >
          <Pause className="w-5 h-5 text-slate-500 group-hover:text-amber-400 transition-colors" />
          <span className="text-[10px] font-medium">Hold</span>
        </button>

        <button
          onClick={onViewHeldOrders}
          className="flex flex-col items-center gap-1 p-2 bg-white/5 border border-white/5 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white transition-all active:scale-95 touch-manipulation group"
        >
          <RotateCcw className="w-5 h-5 text-slate-500 group-hover:text-emerald-400 transition-colors" />
          <span className="text-[10px] font-medium">Recall</span>
        </button>

        {onCollectUdhar && (
          <button
            onClick={onCollectUdhar}
            className="flex flex-col items-center gap-1 p-2 bg-white/5 border border-white/5 rounded-xl text-slate-400 hover:bg-emerald-500/20 hover:text-emerald-400 transition-all active:scale-95 touch-manipulation group"
          >
            <BookOpen className="w-5 h-5 text-slate-500 group-hover:text-emerald-400 transition-colors" />
            <span className="text-[10px] font-medium">Udhar</span>
          </button>
        )}

        <button
          onClick={onClearCart}
          disabled={cartEmpty}
          className="flex flex-col items-center gap-1 p-2 bg-white/5 border border-white/5 rounded-xl text-slate-400 hover:bg-red-500/20 hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation group"
        >
          <Trash2 className="w-5 h-5 text-slate-500 group-hover:text-red-400 transition-colors" />
          <span className="text-[10px] font-medium">Clear</span>
        </button>
      </div>

      {/* Main Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={onSubmitOrder}
          disabled={cartEmpty || isSubmitting}
          className="flex flex-col items-center justify-center gap-0.5 p-3 h-14 bg-emerald-600 shadow-lg shadow-emerald-500/20 rounded-2xl text-white font-bold hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation"
        >
          {isSubmitting ? (
            <Loader2 className="w-6 h-6 animate-spin text-white/80" />
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <Printer className="w-4 h-4" />
                <span className="text-base">Print</span>
              </div>
              <span className="text-[10px] opacity-80 font-normal">KOT to Kitchen</span>
            </>
          )}
        </button>

        <button
          onClick={onPay}
          disabled={cartEmpty || isSubmitting}
          className="flex flex-col items-center justify-center gap-0.5 p-3 h-14 bg-indigo-600 shadow-lg shadow-indigo-500/20 rounded-2xl text-white font-bold hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 touch-manipulation"
        >
          {isSubmitting ? (
            <Loader2 className="w-6 h-6 animate-spin text-white/80" />
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <CreditCard className="w-4 h-4" />
                <span className="text-base">Pay</span>
              </div>
              <span className="text-sm opacity-90">₹{total.toFixed(0)}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
