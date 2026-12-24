import crypto from "crypto";

const md5 = (value) => {
  return crypto
    .createHash("md5")
    .update(value)
    .digest("hex")
    .toUpperCase();
};

// Generate checkout hash
export const generatePayHereHash = (
  merchantId,
  orderId,
  amount,
  currency,
  merchantSecret
) => {
  const hashedSecret = md5(merchantSecret);

  return md5(
    merchantId +
    orderId +
    amount +
    currency +
    hashedSecret
  );
};

// Verify PayHere notification signature
export const verifyPayHereSignature = ({
  merchantId,
  orderId,
  amount,
  currency,
  statusCode,
  receivedSignature,
  merchantSecret,
}) => {
  const hashedSecret = md5(merchantSecret);

  const localSignature = md5(
    merchantId +
    orderId +
    amount +
    currency +
    statusCode +
    hashedSecret
  );

  const received = Buffer.from(
    String(receivedSignature || "").toUpperCase()
  );

  const expected = Buffer.from(localSignature);

  return (
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected)
  );
};