import React from 'react';
import { ChevronLeft, Loader2 } from 'lucide-react';

export interface Step3PaymentProps {
  totalLabel: string;
  paying: boolean;
  error: string;
  onPrev: () => void;
  onPay: () => void;
}

export const Step3Payment: React.FC<Step3PaymentProps> = ({
  totalLabel,
  paying,
  error,
  onPrev,
  onPay,
}) => {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-[#EEF4FA] pb-4">
        <h2 className="text-xl font-bold text-[#0D182B]">
          Pay with PayHere
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          You will be taken to the PayHere sandbox checkout to pay {totalLabel}. Card details stay on PayHere.
        </p>
      </div>

      <div className="rounded-2xl border border-[#D2E6F5] bg-[#F4FAFE] p-5 space-y-2">
        <p className="text-sm font-semibold text-[#0D182B]">Sandbox checkout</p>
        <p className="text-sm text-gray-600 leading-relaxed">
          Use a PayHere sandbox test card on the next page. After payment, PayHere sends you back here and confirms the booking.
        </p>
        <p className="text-lg font-extrabold text-[#0B3B60]">{totalLabel}</p>
      </div>

      {error ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      <div className="flex items-center justify-between pt-4 border-t border-[#EEF4FA]">
        <button
          type="button"
          onClick={onPrev}
          disabled={paying}
          className="px-6 py-2.5 rounded-xl border border-[#D0D5DD] bg-white text-sm font-bold text-[#344054] hover:bg-gray-50 transition-colors cursor-pointer flex items-center gap-2 disabled:opacity-60"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Review</span>
        </button>

        <button
          type="button"
          onClick={onPay}
          disabled={paying}
          className="px-8 py-2.5 rounded-xl bg-[#0B8BD8] hover:bg-[#0879B6] text-white text-sm font-bold shadow-md transition-colors cursor-pointer flex items-center gap-2 disabled:opacity-70"
        >
          {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          <span>{paying ? 'Opening PayHere...' : `Pay ${totalLabel}`}</span>
        </button>
      </div>
    </div>
  );
};

export default Step3Payment;
