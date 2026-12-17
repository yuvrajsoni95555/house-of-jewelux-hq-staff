'use client';
export default function PrintButton() {
  return <button className="noprint" onClick={() => window.print()}>Print or save PDF</button>;
}
