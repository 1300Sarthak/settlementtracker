import { describe, it, expect } from "vitest";
import { parseCsv, csvRowsToEvidence } from "@/lib/csv";

describe("parseCsv", () => {
  it("parses headers and rows", () => {
    const { headers, rows } = parseCsv("Date,Merchant,Amount\n2024-01-01,Acme,9.99");
    expect(headers).toEqual(["Date", "Merchant", "Amount"]);
    expect(rows[0]).toEqual({ Date: "2024-01-01", Merchant: "Acme", Amount: "9.99" });
  });

  it("handles quoted fields with embedded commas and quotes", () => {
    const { rows } = parseCsv('Merchant,Note\n"Acme, Inc.","He said ""hi"""');
    expect(rows[0].Merchant).toBe("Acme, Inc.");
    expect(rows[0].Note).toBe('He said "hi"');
  });

  it("ignores blank lines", () => {
    const { rows } = parseCsv("a,b\n1,2\n\n3,4\n");
    expect(rows.length).toBe(2);
  });
});

describe("csvRowsToEvidence", () => {
  it("maps common column synonyms and normalizes dates/amounts", () => {
    const { rows } = parseCsv(
      "Order Date,Seller,Title,Total\n7/6/2024,Tom's of Maine,Toothpaste,$5.99"
    );
    const evidence = csvRowsToEvidence(rows);
    expect(evidence[0].merchant).toBe("Tom's of Maine");
    expect(evidence[0].product).toBe("Toothpaste");
    expect(evidence[0].amount).toBe(5.99);
    expect((evidence[0].transactionDate as Date).toISOString().slice(0, 10)).toBe("2024-07-06");
  });

  it("redacts sensitive content during mapping", () => {
    const { rows } = parseCsv("Merchant,Title\nStore,Card 4111111111111234");
    const evidence = csvRowsToEvidence(rows);
    expect(evidence[0].product).toContain("****1234");
  });

  it("drops empty rows", () => {
    const { rows } = parseCsv("Merchant,Title\n,\nAcme,Widget");
    const evidence = csvRowsToEvidence(rows);
    expect(evidence.length).toBe(1);
  });
});
