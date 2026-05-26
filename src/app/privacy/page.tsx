import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DeleteMyData } from "@/components/DeleteMyData";

export const metadata = { title: "Privacy · SettlementFinder" };

const COMMITMENTS = [
  "We store the minimum data needed to match you to settlements.",
  "Uploaded CSV data is parsed into structured records — we do not store raw files in this app.",
  "Card-like numbers are masked (last 4 only) and Social Security numbers are redacted on import.",
  "We never ask for SSNs, full card numbers, or claim-form personal details inside this app.",
  "We do not sell your data and do not train models on it.",
  "You can delete all of your data at any time, below.",
  "Matching runs on your structured purchase data to find relevant settlements — nothing more.",
];

export default function PrivacyPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Privacy & your data</h1>
        <p className="text-sm text-muted-foreground">
          SettlementFinder helps you organize public settlement information and match it to your own
          purchase history. Here is exactly how your data is handled.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Our commitments</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-inside list-disc space-y-1 text-sm text-foreground/90">
            {COMMITMENTS.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">What we use your data for</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-foreground/90">
          <p>
            Purchases you add or import are matched against open settlements by company, brand,
            product, date range, and location to surface claims you may be eligible for. We never
            file a claim for you, and we never tell you that you qualify — we show you why you might,
            and link you to the official claim form so you can decide honestly.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Delete my data</CardTitle>
        </CardHeader>
        <CardContent>
          <DeleteMyData />
        </CardContent>
      </Card>
    </div>
  );
}
