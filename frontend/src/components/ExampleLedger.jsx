export function ExampleLedger() {
  return (
    <figure className="dinner-example" aria-label="Example expense. Aditi paid ₹1,200 for four friends. Your share is ₹300.">
      <div className="dinner-ticket" aria-hidden="true">
        <span className="paid-stamp">Paid</span>
        <div className="ticket-name">Dinner for 4</div>
        <strong>₹1,200</strong>
        <div className="ticket-rule" />
      </div>
      <div className="dinner-entry">
        <div className="entry-heading"><b>Flat 4B</b><span>Friday dinner</span></div>
        <p>Aditi paid <strong>₹1,200</strong></p>
        <p>Split equally between 4</p>
        <div className="entry-total"><span>You owe Aditi</span><strong>₹300</strong></div>
      </div>
    </figure>
  );
}
