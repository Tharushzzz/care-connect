import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

type PaymentState = {
  status: string;
  amount?: number;
  currency?: string;
  orderId?: string;
};

const PaymentResult = ({ cancelled = false }: { cancelled?: boolean }) => {
  const [params] = useSearchParams();
  const orderId = params.get('order_id') || '';
  const [payment, setPayment] = useState<PaymentState | null>(null);
  const [message, setMessage] = useState(
    cancelled ? 'Payment was cancelled.' : 'Waiting for PayHere to confirm this payment.'
  );

  useEffect(() => {
    if (!orderId || cancelled) return;

    let attempts = 0;
    let timer = 0;

    const load = async () => {
      const token = localStorage.getItem('careconnect_token');
      try {
        const res = await fetch(`/api/payments/status/${encodeURIComponent(orderId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) {
          setMessage('We could not find this payment on your account.');
          return;
        }
        const data = await res.json();
        setPayment(data.payment);
        if (data.payment?.status === 'PAID') {
          setMessage('PayHere confirmed this payment.');
          return;
        }
        if (data.payment?.status === 'FAILED') {
          setMessage('PayHere reported that this payment failed.');
          return;
        }
      } catch {
        setMessage('Could not check the payment status.');
        return;
      }

      attempts += 1;
      if (attempts < 6) {
        timer = window.setTimeout(load, 3000);
      } else {
        setMessage('PayHere has not confirmed the payment yet. If you completed checkout, refresh this page in a moment.');
      }
    };

    load();
    return () => window.clearTimeout(timer);
  }, [orderId, cancelled]);

  const paid = payment?.status === 'PAID';

  return (
    <div className="min-h-[70vh] bg-[#F4F8FC] px-4 py-16">
      <div className="mx-auto max-w-lg rounded-3xl border border-[#E3EDF6] bg-white p-8 text-center shadow-xs">
        <p className="text-xs font-bold uppercase tracking-wide text-[#0B8BD8]">
          {cancelled ? 'Checkout cancelled' : paid ? 'Payment confirmed' : 'PayHere sandbox'}
        </p>
        <h1 className="mt-3 text-2xl font-extrabold text-[#0D182B]">
          {cancelled ? 'No payment was taken' : paid ? 'Booking payment received' : 'Payment submitted'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-gray-600">{message}</p>
        {orderId ? (
          <p className="mt-4 text-xs font-semibold text-gray-500">Order {orderId}</p>
        ) : null}
        {payment?.amount ? (
          <p className="mt-2 text-lg font-bold text-[#0B3B60]">
            {payment.currency || 'LKR'} {Number(payment.amount).toFixed(2)}
          </p>
        ) : null}
        <Link
          to="/bookings"
          className="mt-8 inline-flex rounded-xl bg-[#0B8BD8] px-6 py-2.5 text-sm font-bold text-white"
        >
          View bookings
        </Link>
      </div>
    </div>
  );
};

export default PaymentResult;
