/**
 * Built-in demo fixtures: paired document versions with clear, extractable
 * changes so the demo is alive on first load (zero env, no upload needed).
 * These are illustrative sample contracts — not real agreements.
 */

export interface Fixture {
  id: string;
  name: string;
  v1: string;
  v2: string;
}

export const FIXTURES: Fixture[] = [
  {
    id: "service-agreement",
    name: "Service Agreement (v1 → v2)",
    v1: `SERVICE AGREEMENT

This Service Agreement is effective 1 January 2026 between PT Maju Bersama ("Client") and Studio Rekan ("Provider").

1. SCOPE. Provider shall deliver web development and monthly maintenance services.

2. FEES. The Client shall pay a total fee of Rp 120.000.000 for the services described herein.

3. PAYMENT TERMS. All invoices are due net 30 days from the invoice date.

4. TERM. This Agreement shall remain in effect for a period of 12 months from the effective date.

5. LIABILITY. The Provider's total liability shall not exceed Rp 50.000.000 in aggregate.

6. TERMINATION. Either party may terminate this Agreement with 30 days written notice.

7. GOVERNING LAW. This Agreement shall be governed by the laws of Indonesia.`,
    v2: `SERVICE AGREEMENT

This Service Agreement is effective 1 February 2026 between PT Maju Bersama ("Client") and Studio Rekan ("Provider").

1. SCOPE. Provider shall deliver web development, monthly maintenance, and priority support services.

2. FEES. The Client shall pay a total fee of Rp 180.000.000 for the services described herein.

3. PAYMENT TERMS. All invoices are due net 45 days from the invoice date.

4. TERM. This Agreement shall remain in effect for a period of 24 months from the effective date.

6. TERMINATION. Either party may terminate this Agreement with 60 days written notice.

7. GOVERNING LAW. This Agreement shall be governed by the laws of Singapore.`,
  },
  {
    id: "nda",
    name: "Mutual NDA (v1 → v2)",
    v1: `MUTUAL NON-DISCLOSURE AGREEMENT

This NDA is effective 15 March 2026 between the parties.

1. CONFIDENTIAL INFORMATION. Each party may disclose confidential business and technical information.

2. TERM. The confidentiality obligations shall survive for a period of 2 years after disclosure.

3. TERMINATION. This Agreement may be terminated with 14 days written notice.

4. GOVERNING LAW. This Agreement shall be governed by the laws of Indonesia.`,
    v2: `MUTUAL NON-DISCLOSURE AGREEMENT

This NDA is effective 15 March 2026 between the parties.

1. CONFIDENTIAL INFORMATION. Each party may disclose confidential business, technical, and financial information.

2. TERM. The confidentiality obligations shall survive for a period of 5 years after disclosure.

3. TERMINATION. This Agreement may be terminated with 30 days written notice.

4. GOVERNING LAW. This Agreement shall be governed by the laws of Indonesia.

5. INJUNCTIVE RELIEF. The disclosing party is entitled to seek injunctive relief for any breach.`,
  },
  {
    id: "sow",
    name: "Statement of Work (v1 → v2)",
    v1: `STATEMENT OF WORK

Effective 1 April 2026.

1. DELIVERABLES. Provider will build a dashboard and one integration.

2. FEES. Project fee is USD 8,000 payable on completion.

3. PAYMENT TERMS. Payment is due within 15 days of invoice.

4. TERM. Engagement runs for a period of 3 months.

5. GOVERNING LAW. Governed by the laws of New York.`,
    v2: `STATEMENT OF WORK

Effective 1 April 2026.

1. DELIVERABLES. Provider will build a dashboard and one integration.

2. FEES. Project fee is USD 8,000 payable on completion.

3. PAYMENT TERMS. Payment is due within 15 days of invoice.

4. TERM. Engagement runs for a period of 3 months.

5. GOVERNING LAW. Governed by the laws of New York.`,
  },
];

export function getFixture(id: string): Fixture | undefined {
  return FIXTURES.find((f) => f.id === id);
}
