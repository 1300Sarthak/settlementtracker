import { describe, it, expect } from "vitest";
import { parseExtraction, htmlToText } from "@/lib/extraction";

const validJson = JSON.stringify({
  title: "Colgate Toothpaste Labeling Settlement",
  defendant_company: "Colgate-Palmolive Company",
  brands: ["Tom's of Maine"],
  administrator: "Epiq",
  case_name: "In re Colgate",
  case_number: "1:24-cv-1234",
  official_website_url: "https://toothpastesettlement.com",
  claim_form_url: "https://epiqglobal.com/colgate/file",
  status: "open",
  claim_deadline: "2026-07-06",
  exclusion_deadline: null,
  objection_deadline: null,
  final_approval_hearing: null,
  proof_required: "no",
  no_proof_allowed: true,
  no_proof_limit: "$25",
  eligibility_summary: "No proof of purchase is required for consumers who purchased the product.",
  claim_period_start: "2018-01-01",
  claim_period_end: "2024-12-31",
  covered_locations: ["Nationwide"],
  payout_estimate_min: "5",
  payout_estimate_max: "25",
  payout_notes: "Up to $25 without proof.",
  required_documents: [],
  payment_methods: ["check", "paypal"],
  source_evidence: {
    deadline: "Claim deadline July 6, 2026",
    proof_required: "No proof of purchase is required.",
    eligibility: "Consumers who purchased covered products",
    payout: "Up to $25",
  },
  confidence_score: 92,
});

describe("htmlToText", () => {
  it("strips tags and scripts", () => {
    const text = htmlToText("<div>Hello <script>evil()</script><b>World</b></div>");
    expect(text).toContain("Hello");
    expect(text).toContain("World");
    expect(text).not.toContain("evil");
  });
});

describe("parseExtraction", () => {
  it("parses and validates well-formed JSON", () => {
    const out = parseExtraction(validJson, "https://toothpastesettlement.com");
    expect(out.ok).toBe(true);
    expect(out.data?.title).toMatch(/Colgate/);
    expect(out.confidence).toBe(92);
    expect(out.manualReview).toBe(false);
  });

  it("extracts JSON from fenced code blocks", () => {
    const out = parseExtraction("Here is the data:\n```json\n" + validJson + "\n```");
    expect(out.ok).toBe(true);
  });

  it("fails closed on non-JSON output", () => {
    const out = parseExtraction("I could not find the information.");
    expect(out.ok).toBe(false);
    expect(out.manualReview).toBe(true);
  });

  it("fails validation when a required field has the wrong type", () => {
    const bad = JSON.stringify({ ...JSON.parse(validJson), confidence_score: "high" });
    const out = parseExtraction(bad);
    expect(out.ok).toBe(false);
    expect(out.error).toMatch(/validation/i);
  });

  it("forces manual review when the model's proof claim contradicts the detector", () => {
    // Model says proof required, but evidence text explicitly says no proof needed.
    const contradiction = JSON.stringify({
      ...JSON.parse(validJson),
      proof_required: "yes",
      confidence_score: 95,
      source_evidence: { ...JSON.parse(validJson).source_evidence, proof_required: "No proof of purchase is required." },
    });
    const out = parseExtraction(contradiction);
    expect(out.ok).toBe(true);
    expect(out.manualReview).toBe(true);
    expect(out.confidence).toBeLessThanOrEqual(50);
  });
});
