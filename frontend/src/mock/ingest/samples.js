// Sample messages for "Try with sample messages", and the pretend inbox the demo Gmail connection reads.
// Dates are relative to today so they always make sense. They are made up.
const p = (n) => String(n).padStart(2, '0');
const day = (ago) => {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return d;
};
const dmy = (ago) => {
  const d = day(ago);
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${String(d.getFullYear()).slice(2)}`;
};
const mon = (ago) => {
  const d = day(ago);
  return `${p(d.getDate())}${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}${String(d.getFullYear()).slice(2)}`;
};

export const sampleSms = () =>
  [
    `Sent Rs.286.00 From HDFC Bank A/C *4821 To SWIGGY On ${dmy(1)} 20:42. Ref 633512904417. Not You? Call 18002586161`,
    `ICICI Bank Acct XX907 debited for Rs 1,249.00 on ${dmy(2)}; AMAZON PAY INDIA credited. UPI:633412785520. Call 18002662 for dispute.`,
    `Dear UPI user A/C X3310 debited by 20.0 on date ${mon(1)} trf to RAMESH TEA STALL Refno 633512118203. -SBI`,
    `Dear UPI user A/C X3310 debited by 20.0 on date ${mon(1)} trf to RAMESH TEA STALL Refno 633512118977. -SBI`,
    `Rs.350.00 credited to HDFC Bank A/c XX4821 on ${dmy(1)} by a/c linked to VPA karan@okaxis (UPI Ref No 633511870246)`,
    `482913 is your OTP for a transaction of Rs.1,249.00. Do not share it with anyone.`,
    `Get pre-approved loan of Rs.5,00,000 at 10.5%. Apply now! T&C apply.`,
    `Rs.199.00 will be debited from your A/c XX4821 on ${dmy(-2)} for NETFLIX e-mandate.`,
    `Your Airtel bill payment of 649 is done. Thank you, keep this note for your records. Paid.`,
  ].join('\n\n');

/** The demo inbox. Some receipts match bank messages already in the demo data, some are new, some are not receipts. */
export function sampleInbox(hints) {
  const at = (ago, hour, minute = 0) => {
    const d = day(ago);
    d.setHours(hour, minute, 0, 0);
    return (d > new Date() ? new Date(Date.now() - 3600_000) : d).toISOString();
  };
  return [
    ...(hints.swiggy ? [{ id: 'm1', from: 'noreply@swiggy.in', subject: 'Your Swiggy order was delivered', date: hints.swiggy.at, body: `Order ID: 184420917735\nOrder Total: ₹${hints.swiggy.rupees}\nPaid using UPI` }] : []),
    ...(hints.amazon ? [{ id: 'm2', from: 'auto-confirm@amazon.in', subject: 'Your Amazon.in order confirmation', date: hints.amazon.at, body: `Order number: 402-7719283-5520\nOrder Total: ₹${hints.amazon.rupees}` }] : []),
    { id: 'm3', from: 'no-reply@uber.com', subject: 'Your Tuesday evening trip with Uber', date: at(3, 19, 25), body: 'Total ₹214.60\nPaid using UPI' },
    { id: 'm4', from: 'tickets@bookmyshow.com', subject: 'Your tickets are confirmed', date: at(6, 17, 5), body: 'Booking ID: WX7Q2LM\nAmount Paid: ₹520.00\nPayment method: Card' },
    { id: 'm5', from: 'deals@amazon.in', subject: 'Great deals picked for you', date: at(2, 9), body: 'Up to 60% off. Total: ₹1.' },
    { id: 'm6', from: 'friend@gmail.com', subject: 'Trip photos', date: at(2, 22), body: 'Look at these' },
    { id: 'm7', from: 'receipts@myntra.com', subject: 'Your invoice', date: at(4, 13), body: 'Thank you for shopping. See the attached invoice for the amount.' },
  ];
}
