/**
 * ============================================================================
 * SEED / DEVELOPMENT DATA — NOT LIVE-VERIFIED CLAIM DATA.
 * ============================================================================
 * These settlements are illustrative records for local development, modeled on
 * the structure of real class-action / government refund settlements. The
 * `sourceUrls` point at real administrator/government domains for realism, but
 * the specific deadlines, payouts, and eligibility text here are DEMO values.
 *
 * In production, settlement data must come from the ingestion + human-verification
 * pipeline (admin import + paste-HTML extractor) and be confirmed against official
 * sources before `verified: true`. Do not present this seed data to end users as
 * authoritative. See plan Phase 2 (sources) and Phase 15 (anti-scam).
 * ============================================================================
 */
import { PrismaClient, type Prisma } from "../src/generated/prisma";
import { scanSettlement } from "../src/lib/antiScam";
import { makeSlug } from "../src/lib/slug";
import { readFileSync } from "node:fs";
import path from "node:path";
import { LOCAL_USER_EMAIL } from "../src/lib/user";

const prisma = new PrismaClient();

type SeedSettlement = Omit<Prisma.SettlementCreateInput, "scamFlags" | "slug"> & {
  eligibilityFullText?: string | null;
};

const d = (s: string) => new Date(`${s}T00:00:00Z`);

const settlements: SeedSettlement[] = [
  {
    title: "Acme Widgets Defective Product Settlement",
    defendantCompany: "Acme Corp",
    brands: ["Acme Widgets"],
    category: "Consumer Product",
    officialWebsiteUrl: "https://www.acmewidgetsettlement.com",
    claimFormUrl: "https://cases.kroll.com/acme/claim",
    administrator: "Kroll Settlement Administration",
    caseName: "In re Acme Widgets Prod. Liab. Litig.",
    caseNumber: "3:23-cv-01122",
    status: "open",
    claimDeadline: d("2026-09-01"),
    payoutEstimateMin: 10,
    payoutEstimateMax: 50,
    payoutNotes: "Estimated $10–$50 per claimant with valid proof of purchase.",
    proofRequired: "yes",
    noProofAllowed: false,
    eligibilitySummary: "Consumers who purchased Acme Widgets between 2020 and 2023.",
    eligibilityFullText:
      "Proof of purchase is required for all claims. Claimants must submit a receipt or order confirmation.",
    claimPeriodStart: d("2020-01-01"),
    claimPeriodEnd: d("2023-12-31"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: ["Receipt or order confirmation"],
    paymentMethods: ["Check", "Electronic payment"],
    sourceUrls: ["https://www.acmewidgetsettlement.com", "https://cases.kroll.com/acme"],
    sourceConfidenceScore: 90,
    lastVerifiedAt: d("2026-05-20"),
  },
  {
    title: "Tom's of Maine / Colgate Toothpaste Labeling Settlement",
    defendantCompany: "Colgate-Palmolive Company",
    brands: ["Tom's of Maine", "Colgate"],
    category: "Food/Product Labeling",
    officialWebsiteUrl: "https://www.toothpastelabelingsettlement.com",
    claimFormUrl: "https://www.epiqglobal.com/en-us/colgate/claim",
    administrator: "Epiq Class Action & Claims Solutions",
    caseName: "Consumer Labeling Class Action",
    caseNumber: "1:24-cv-04567",
    status: "open",
    claimDeadline: d("2026-07-06"),
    payoutEstimateMin: 5,
    payoutEstimateMax: 25,
    payoutNotes: "Up to $25 per household without proof of purchase, subject to claims rate.",
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "Consumers who purchased covered toothpaste products during the class period.",
    eligibilityFullText:
      "No proof of purchase is required to file a claim for the basic payment. Consumers who purchased the covered products may file.",
    claimPeriodStart: d("2018-01-01"),
    claimPeriodEnd: d("2024-12-31"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: ["Check", "PayPal", "Venmo"],
    sourceUrls: [
      "https://www.toothpastelabelingsettlement.com",
      "https://www.epiqglobal.com/en-us/colgate",
    ],
    sourceConfidenceScore: 95,
    lastVerifiedAt: d("2026-05-22"),
  },
  {
    title: "StreamCo Subscription Auto-Renewal Settlement",
    defendantCompany: "StreamCo Inc.",
    brands: ["StreamCo"],
    category: "Subscription/App/Service",
    officialWebsiteUrl: "https://www.streamcosettlement.com",
    claimFormUrl: "https://www.jndla.com/cases/streamco/claim",
    administrator: "JND Legal Administration",
    caseName: "Auto-Renewal Class Action",
    caseNumber: "5:22-cv-09988",
    status: "open",
    claimDeadline: d("2026-08-15"),
    payoutEstimateMin: 20,
    payoutEstimateMax: 100,
    payoutNotes: "Up to $20 without proof; with proof of purchase you may claim documented losses up to $100.",
    proofRequired: "optional",
    noProofAllowed: true,
    noProofLimit: "$20",
    eligibilitySummary: "Subscribers charged an auto-renewal fee during the class period.",
    eligibilityFullText:
      "You may claim up to $20 without proof of purchase. With proof of purchase, you may claim more for documented charges.",
    claimPeriodStart: d("2019-06-01"),
    claimPeriodEnd: d("2022-06-01"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: ["Optional: billing statement for enhanced payment"],
    paymentMethods: ["Electronic payment"],
    sourceUrls: ["https://www.streamcosettlement.com", "https://www.jndla.com/cases/streamco"],
    sourceConfidenceScore: 82,
    lastVerifiedAt: d("2026-05-18"),
  },
  {
    title: "OldBank Overdraft Fee Settlement",
    defendantCompany: "OldBank N.A.",
    brands: ["OldBank"],
    category: "Financial Services",
    officialWebsiteUrl: "https://www.oldbankoverdraftsettlement.com",
    claimFormUrl: "https://www.simpluris.com/oldbank/claim",
    administrator: "Simpluris",
    caseName: "Overdraft Fee Class Action",
    caseNumber: "2:19-cv-00345",
    status: "open", // stored open, but deadline already passed -> app treats it as closed
    claimDeadline: d("2025-01-01"),
    payoutEstimateMin: 15,
    payoutEstimateMax: 75,
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "Account holders charged overdraft fees during the class period.",
    eligibilityFullText: "No proof of purchase is required; eligibility is based on account records.",
    claimPeriodStart: d("2015-01-01"),
    claimPeriodEnd: d("2020-01-01"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: ["Account credit", "Check"],
    sourceUrls: ["https://www.oldbankoverdraftsettlement.com", "https://www.simpluris.com/oldbank"],
    sourceConfidenceScore: 70,
    lastVerifiedAt: d("2024-12-01"),
  },
  {
    title: "TechPrivacy Data Breach Settlement",
    defendantCompany: "TechPrivacy LLC",
    brands: ["TechPrivacy"],
    category: "Data Breach",
    officialWebsiteUrl: "https://www.techprivacydatabreach.com",
    claimFormUrl: null,
    administrator: null,
    caseName: "2024 Data Breach Litigation",
    caseNumber: null,
    status: "pending",
    claimDeadline: null, // not yet announced
    proofRequired: "unknown",
    noProofAllowed: false,
    eligibilitySummary: "Individuals notified that their data was exposed in the 2024 breach.",
    eligibilityFullText: "Eligibility details pending final court approval.",
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: [],
    sourceUrls: ["https://www.techprivacydatabreach.com"],
    sourceConfidenceScore: 40,
  },
  {
    title: "GlobalFoods Mislabeling Settlement",
    defendantCompany: "GlobalFoods Inc.",
    brands: ["SnackTime", "PureJuice", "GreenLeaf Organics"],
    category: "Food/Product Labeling",
    officialWebsiteUrl: "https://www.globalfoodssettlement.com",
    claimFormUrl: "https://www.angeiongroup.com/globalfoods/claim",
    administrator: "Angeion Group",
    caseName: "Food Labeling Class Action",
    caseNumber: "4:23-cv-07788",
    status: "open",
    claimDeadline: d("2026-10-01"),
    payoutEstimateMin: 8,
    payoutEstimateMax: 40,
    payoutNotes: "Up to $10 without proof across all covered brands.",
    proofRequired: "optional",
    noProofAllowed: true,
    noProofLimit: "$10",
    eligibilitySummary: "Purchasers of any covered GlobalFoods brand during the class period.",
    eligibilityFullText:
      "You may claim up to $10 without proof of purchase. Additional amounts require proof of purchase.",
    claimPeriodStart: d("2021-01-01"),
    claimPeriodEnd: d("2025-01-01"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: ["Optional: receipts for enhanced payment"],
    paymentMethods: ["Check", "Digital payment"],
    sourceUrls: [
      "https://www.globalfoodssettlement.com",
      "https://www.angeiongroup.com/globalfoods",
    ],
    sourceConfidenceScore: 85,
    lastVerifiedAt: d("2026-05-21"),
  },
  {
    title: "CalTel Biometric Privacy (BIPA) Settlement",
    defendantCompany: "CalTel Communications",
    brands: ["CalTel"],
    category: "Privacy/Biometric",
    officialWebsiteUrl: "https://www.calteltbipasettlement.com",
    claimFormUrl: "https://www.cptgroup.com/caltel/claim",
    administrator: "CPT Group",
    caseName: "Illinois BIPA Class Action",
    caseNumber: "2021-CH-00456",
    status: "open",
    claimDeadline: d("2026-06-30"),
    payoutEstimateMin: 100,
    payoutEstimateMax: 400,
    payoutNotes: "Estimated $100–$400 per Illinois class member.",
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "Illinois residents whose biometric data was collected during the class period.",
    eligibilityFullText:
      "No proof of purchase is required. Eligibility is limited to Illinois residents during the class period.",
    claimPeriodStart: d("2018-01-01"),
    claimPeriodEnd: d("2023-01-01"),
    coveredLocations: ["IL"],
    requiredDocuments: [],
    paymentMethods: ["Check", "Digital payment"],
    sourceUrls: ["https://www.calteltbipasettlement.com", "https://www.cptgroup.com/caltel"],
    sourceConfidenceScore: 88,
    lastVerifiedAt: d("2026-05-19"),
  },
  {
    title: "MegaRetail Deceptive Pricing Settlement",
    defendantCompany: "MegaRetail Corp",
    brands: ["MegaRetail"],
    category: "Retail",
    officialWebsiteUrl: "https://www.megaretailpricingsettlement.com",
    claimFormUrl: "https://www.megaretailpricingsettlement.com/claim",
    administrator: "Rust Consulting",
    caseName: "Deceptive Pricing Class Action",
    caseNumber: "1:22-cv-03311",
    status: "open",
    claimDeadline: d("2026-12-01"),
    payoutEstimateMin: null,
    payoutEstimateMax: null,
    payoutNotes: "Payment amount depends on the number of valid claims submitted.",
    proofRequired: "optional",
    noProofAllowed: true,
    eligibilitySummary: "Customers who made qualifying purchases during the class period.",
    eligibilityFullText:
      "You may file without proof of purchase. Payment amounts are not guaranteed and depend on total claims.",
    claimPeriodStart: d("2020-01-01"),
    claimPeriodEnd: d("2024-01-01"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: ["Check"],
    sourceUrls: ["https://www.megaretailpricingsettlement.com"], // single source -> flagged
    sourceConfidenceScore: 58,
    lastVerifiedAt: d("2026-05-14"),
  },
  {
    title: "ConnectTel Unwanted Robocall (TCPA) Settlement",
    defendantCompany: "ConnectTel Wireless",
    brands: ["ConnectTel"],
    category: "Telecom",
    officialWebsiteUrl: "https://www.connecteltcpasettlement.com",
    claimFormUrl: "https://www.epiqglobal.com/en-us/connectel/claim",
    administrator: "Epiq Class Action & Claims Solutions",
    caseName: "TCPA Robocall Class Action",
    caseNumber: "8:21-cv-02244",
    status: "open",
    claimDeadline: d("2026-07-25"),
    payoutEstimateMin: 25,
    payoutEstimateMax: 90,
    payoutNotes: "Estimated $25–$90 per claimant depending on number of valid claims.",
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "People who received unsolicited automated calls or texts during the class period.",
    eligibilityFullText: "No proof of purchase is required; you certify you received the calls/texts.",
    claimPeriodStart: d("2019-01-01"),
    claimPeriodEnd: d("2023-06-01"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: ["Check", "Digital payment"],
    sourceUrls: ["https://www.connecteltcpasettlement.com", "https://www.epiqglobal.com/en-us/connectel"],
    sourceConfidenceScore: 86,
    lastVerifiedAt: d("2026-05-17"),
  },
  {
    title: "BuildRight Wage & Hour Settlement",
    defendantCompany: "BuildRight Construction LLC",
    brands: ["BuildRight"],
    category: "Employment/Wage",
    officialWebsiteUrl: "https://www.buildrightwagesettlement.com",
    claimFormUrl: "https://www.cptgroup.com/buildright/claim",
    administrator: "CPT Group",
    caseName: "Wage & Hour Class Action",
    caseNumber: "RG21-009876",
    status: "open",
    claimDeadline: d("2026-08-31"),
    payoutEstimateMin: 200,
    payoutEstimateMax: 1500,
    payoutNotes: "Payment is pro-rated based on weeks worked during the class period.",
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "Non-exempt employees who worked for BuildRight in California during the class period.",
    eligibilityFullText:
      "No proof is required; payments are calculated from employment records on file.",
    claimPeriodStart: d("2018-01-01"),
    claimPeriodEnd: d("2023-12-31"),
    coveredLocations: ["CA"],
    requiredDocuments: [],
    paymentMethods: ["Check"],
    sourceUrls: ["https://www.buildrightwagesettlement.com", "https://www.cptgroup.com/buildright"],
    sourceConfidenceScore: 84,
    lastVerifiedAt: d("2026-05-16"),
  },
  {
    title: "Harborview Apartments Security Deposit Settlement",
    defendantCompany: "Harborview Property Management",
    brands: ["Harborview Apartments"],
    category: "Housing/Rental",
    officialWebsiteUrl: "https://www.harborviewdepositsettlement.com",
    claimFormUrl: "https://www.simpluris.com/harborview/claim",
    administrator: "Simpluris",
    caseName: "Security Deposit Class Action",
    caseNumber: "30-2022-01234567",
    status: "open",
    claimDeadline: d("2026-09-20"),
    payoutEstimateMin: 50,
    payoutEstimateMax: 350,
    proofRequired: "optional",
    noProofAllowed: true,
    noProofLimit: "$50",
    eligibilitySummary: "Former tenants whose security deposits were improperly withheld.",
    eligibilityFullText:
      "You may file without proof for the base payment; lease records support higher payments.",
    claimPeriodStart: d("2017-01-01"),
    claimPeriodEnd: d("2022-12-31"),
    coveredLocations: ["CA"],
    requiredDocuments: ["Optional: lease or move-out statement"],
    paymentMethods: ["Check"],
    sourceUrls: ["https://www.harborviewdepositsettlement.com", "https://www.simpluris.com/harborview"],
    sourceConfidenceScore: 76,
    lastVerifiedAt: d("2026-05-15"),
  },
  {
    title: "SureGuard Insurance Premium Refund Settlement",
    defendantCompany: "SureGuard Insurance Co.",
    brands: ["SureGuard"],
    category: "Insurance",
    officialWebsiteUrl: "https://www.sureguardrefundsettlement.com",
    claimFormUrl: "https://www.angeiongroup.com/sureguard/claim",
    administrator: "Angeion Group",
    caseName: "Premium Overcharge Class Action",
    caseNumber: "2:20-cv-05566",
    status: "open",
    claimDeadline: d("2026-11-10"),
    payoutEstimateMin: 30,
    payoutEstimateMax: 250,
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "Policyholders charged certain fees during the class period.",
    eligibilityFullText: "No proof of purchase is required; eligibility is based on policy records.",
    claimPeriodStart: d("2016-01-01"),
    claimPeriodEnd: d("2021-12-31"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: ["Check", "Policy credit"],
    sourceUrls: ["https://www.sureguardrefundsettlement.com", "https://www.angeiongroup.com/sureguard"],
    sourceConfidenceScore: 80,
    lastVerifiedAt: d("2026-05-13"),
  },
  {
    title: "SkyAway Airlines Baggage Fee Settlement",
    defendantCompany: "SkyAway Airlines",
    brands: ["SkyAway"],
    category: "Travel",
    officialWebsiteUrl: "https://www.skyawaybaggagesettlement.com",
    claimFormUrl: "https://www.jndla.com/cases/skyaway/claim",
    administrator: "JND Legal Administration",
    caseName: "Baggage Fee Class Action",
    caseNumber: "1:21-cv-08899",
    status: "open",
    claimDeadline: d("2026-06-05"),
    payoutEstimateMin: 15,
    payoutEstimateMax: 120,
    proofRequired: "optional",
    noProofAllowed: true,
    noProofLimit: "$15",
    eligibilitySummary: "Passengers charged baggage fees on covered flights during the class period.",
    eligibilityFullText:
      "Up to $15 without proof of purchase; itineraries or receipts support larger claims.",
    claimPeriodStart: d("2018-06-01"),
    claimPeriodEnd: d("2022-06-01"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: ["Optional: itinerary or receipt"],
    paymentMethods: ["Digital payment", "Travel credit"],
    sourceUrls: ["https://www.skyawaybaggagesettlement.com", "https://www.jndla.com/cases/skyaway"],
    sourceConfidenceScore: 83,
    lastVerifiedAt: d("2026-05-12"),
  },
  {
    title: "EduLoan Student Servicing Settlement",
    defendantCompany: "EduLoan Servicing Inc.",
    brands: ["EduLoan"],
    category: "Student Services",
    officialWebsiteUrl: "https://www.eduloanservicingsettlement.com",
    claimFormUrl: "https://www.kroll.com/eduloan/claim",
    administrator: "Kroll Settlement Administration",
    caseName: "Student Loan Servicing Class Action",
    caseNumber: "3:22-cv-04400",
    status: "open",
    claimDeadline: d("2026-10-15"),
    payoutEstimateMin: 40,
    payoutEstimateMax: 300,
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "Borrowers whose loans were serviced by EduLoan during the class period.",
    eligibilityFullText: "No proof of purchase is required; eligibility is based on servicing records.",
    claimPeriodStart: d("2017-01-01"),
    claimPeriodEnd: d("2022-12-31"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: ["Check", "Electronic payment"],
    sourceUrls: ["https://www.eduloanservicingsettlement.com", "https://www.kroll.com/eduloan"],
    sourceConfidenceScore: 81,
    lastVerifiedAt: d("2026-05-11"),
  },
  {
    title: "VitaBoost Supplement Labeling Settlement",
    defendantCompany: "VitaBoost Nutrition LLC",
    brands: ["VitaBoost", "PureVita"],
    category: "Supplements",
    officialWebsiteUrl: "https://www.vitaboostsettlement.com",
    claimFormUrl: "https://www.abdata.com/vitaboost/claim",
    administrator: "A.B. Data, Ltd.",
    caseName: "Supplement Labeling Class Action",
    caseNumber: "0:23-cv-06677",
    status: "open",
    claimDeadline: d("2026-09-10"),
    payoutEstimateMin: 6,
    payoutEstimateMax: 35,
    proofRequired: "optional",
    noProofAllowed: true,
    noProofLimit: "$12",
    eligibilitySummary: "Purchasers of covered VitaBoost supplements during the class period.",
    eligibilityFullText:
      "You may claim up to $12 without proof of purchase. Proof of purchase supports higher payments.",
    claimPeriodStart: d("2020-01-01"),
    claimPeriodEnd: d("2024-06-01"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: ["Optional: receipts"],
    paymentMethods: ["Check", "Digital payment"],
    sourceUrls: ["https://www.vitaboostsettlement.com", "https://www.abdata.com/vitaboost"],
    sourceConfidenceScore: 79,
    lastVerifiedAt: d("2026-05-10"),
  },
  {
    title: "FTC Tech Support Refund Program",
    defendantCompany: "QuickFix Tech Support",
    brands: ["QuickFix"],
    category: "Financial Services",
    officialWebsiteUrl: "https://www.ftc.gov/enforcement/refunds/quickfix-refunds",
    claimFormUrl: "https://www.ftc.gov/enforcement/refunds/quickfix-refunds",
    administrator: "Federal Trade Commission",
    caseName: "FTC v. QuickFix Tech Support",
    caseNumber: "FTC Matter No. X230123",
    status: "open",
    claimDeadline: d("2026-08-01"),
    payoutEstimateMin: 35,
    payoutEstimateMax: 200,
    proofRequired: "no",
    noProofAllowed: true,
    eligibilitySummary: "Consumers who paid QuickFix for deceptive tech-support services.",
    eligibilityFullText:
      "No proof of purchase is required; the FTC mails or emails payments to eligible consumers identified from company records.",
    claimPeriodStart: d("2019-01-01"),
    claimPeriodEnd: d("2022-12-31"),
    coveredLocations: ["Nationwide"],
    requiredDocuments: [],
    paymentMethods: ["Check", "PayPal"],
    sourceUrls: ["https://www.ftc.gov/enforcement/refunds/quickfix-refunds"],
    sourceConfidenceScore: 92,
    lastVerifiedAt: d("2026-05-23"),
  },
];

const aliases = [
  {
    companyName: "Colgate-Palmolive Company",
    alias: "Tom's of Maine",
    parentCompany: "Colgate-Palmolive Company",
    brandNames: ["Colgate", "Tom's of Maine", "Hill's", "Speed Stick"],
  },
  {
    companyName: "GlobalFoods Inc.",
    alias: "SnackTime",
    parentCompany: "GlobalFoods Inc.",
    brandNames: ["SnackTime", "PureJuice", "GreenLeaf Organics"],
  },
  {
    companyName: "VitaBoost Nutrition LLC",
    alias: "PureVita",
    parentCompany: "VitaBoost Nutrition LLC",
    brandNames: ["VitaBoost", "PureVita"],
  },
];

async function main() {
  console.log("Seeding SettlementFinder (development data)...");

  await prisma.user.upsert({
    where: { email: LOCAL_USER_EMAIL },
    update: {},
    create: { email: LOCAL_USER_EMAIL, privacySettings: { localOnly: true } },
  });

  // Clear prior seed settlements/aliases for idempotency (does not touch user data).
  await prisma.eligibilityMatch.deleteMany({});
  await prisma.reminder.deleteMany({});
  await prisma.sourceSnapshot.deleteMany({});
  await prisma.settlement.deleteMany({});
  await prisma.companyAlias.deleteMany({});

  // These demo settlements are TEST DATA. They are imported as is_test_data=true and
  // are hidden from production listings (visible in dev only with
  // NEXT_PUBLIC_SHOW_TEST_DATA=true). Real public data comes from the verified seed
  // file + the ingestion pipeline. See plan Phase 11/14.
  for (const s of settlements) {
    const scamFlags = scanSettlement({
      officialWebsiteUrl: s.officialWebsiteUrl ?? null,
      claimFormUrl: s.claimFormUrl ?? null,
      sourceUrls: s.sourceUrls as string[],
      eligibilitySummary: s.eligibilitySummary ?? null,
      eligibilityFullText: s.eligibilityFullText ?? null,
      verificationStatus: "test_data",
      sourceConfidenceScore: (s.sourceConfidenceScore as number) ?? 0,
      administrator: s.administrator ?? null,
    });
    await prisma.settlement.create({
      data: {
        ...s,
        slug: makeSlug(s.title),
        scamFlags,
        verificationStatus: "test_data",
        isTestData: true,
        isPublic: false,
      },
    });
  }

  await prisma.companyAlias.createMany({ data: aliases });

  // Load REAL, source-linked candidates from the verified seed file. These are NOT
  // test data and are NOT auto-published — they import as needs_review (or as the
  // file states) with isPublic=false. A human verifies + publishes them after
  // confirming the official source is current (see /admin/review).
  const verifiedCount = await loadVerifiedSeed();

  const count = await prisma.settlement.count();
  console.log(
    `Seeded ${count} settlements (${settlements.length} test, ${verifiedCount} real candidates) and ${aliases.length} aliases.`
  );
}

interface VerifiedSeed {
  title: string;
  defendantCompany: string;
  brands?: string[];
  category: string;
  officialWebsiteUrl?: string;
  claimFormUrl?: string;
  longFormNoticeUrl?: string;
  administrator?: string;
  caseName?: string;
  caseNumber?: string;
  court?: string;
  status?: "open" | "pending" | "closed" | "paid" | "unknown";
  claimDeadline?: string;
  claimPeriodStart?: string;
  claimPeriodEnd?: string;
  coveredLocations?: string[];
  eligibilitySummary?: string;
  proofRequired?: "yes" | "no" | "optional" | "unknown";
  noProofAllowed?: boolean;
  payoutNotes?: string;
  sourceUrls?: string[];
  sourceEvidence?: Record<string, string>;
  verificationStatus?: "verified" | "needs_review" | "secondary_only";
}

async function loadVerifiedSeed(): Promise<number> {
  const file = path.join(process.cwd(), "data", "settlements.verified.seed.json");
  let parsed: { settlements?: VerifiedSeed[] };
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    console.log("No verified seed file found — skipping real-data candidates.");
    return 0;
  }
  const items = parsed.settlements ?? [];
  for (const s of items) {
    // Integrity guard: a real (non-test) candidate must carry an official source URL.
    if (!s.officialWebsiteUrl && (s.sourceUrls?.length ?? 0) === 0) {
      console.warn(`Skipping "${s.title}" — no official source URL.`);
      continue;
    }
    const d = (v?: string) => (v ? new Date(`${v}T00:00:00Z`) : null);
    const scamFlags = scanSettlement({
      officialWebsiteUrl: s.officialWebsiteUrl ?? null,
      claimFormUrl: s.claimFormUrl ?? null,
      sourceUrls: s.sourceUrls ?? [],
      eligibilitySummary: s.eligibilitySummary ?? null,
      eligibilityFullText: null,
      verificationStatus: "needs_review",
      sourceConfidenceScore: 60,
      administrator: s.administrator ?? null,
    });
    const created = await prisma.settlement.create({
      data: {
        slug: makeSlug(s.title),
        title: s.title,
        defendantCompany: s.defendantCompany,
        category: s.category,
        brands: s.brands ?? [],
        officialWebsiteUrl: s.officialWebsiteUrl ?? null,
        claimFormUrl: s.claimFormUrl ?? null,
        longFormNoticeUrl: s.longFormNoticeUrl ?? null,
        administrator: s.administrator ?? null,
        caseName: s.caseName ?? null,
        caseNumber: s.caseNumber ?? null,
        court: s.court ?? null,
        status: s.status ?? "unknown",
        claimDeadline: d(s.claimDeadline),
        claimPeriodStart: d(s.claimPeriodStart),
        claimPeriodEnd: d(s.claimPeriodEnd),
        coveredLocations: s.coveredLocations ?? [],
        eligibilitySummary: s.eligibilitySummary ?? null,
        proofRequired: s.proofRequired ?? "unknown",
        noProofAllowed: s.noProofAllowed ?? false,
        payoutNotes: s.payoutNotes ?? null,
        sourceUrls: s.sourceUrls ?? [s.officialWebsiteUrl!].filter(Boolean),
        sourceConfidenceScore: 60,
        scamFlags,
        // Real data, but NOT auto-published — admin must verify the official source.
        verificationStatus: s.verificationStatus ?? "needs_review",
        isTestData: false,
        isPublic: false,
      },
    });

    // Record the official source for provenance (powers /sources + the review card).
    if (s.officialWebsiteUrl) {
      await prisma.settlementSource.create({
        data: {
          settlementId: created.id,
          url: s.officialWebsiteUrl,
          sourceType: "official_site",
          isOfficial: true,
          linkStatus: "unknown",
          evidenceJson: (s.sourceEvidence ?? {}) as object,
        },
      });
    }
  }
  return items.length;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
