import Link from "next/link";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import {
  DeadlineBadge,
  ProofBadge,
  PayoutBadge,
  VerificationBadge,
  ScamFlags,
} from "@/components/badges";
import { formatDate } from "@/lib/utils";
import type { SettlementView } from "@/lib/settlements";
import { ExternalLink } from "lucide-react";

export function SettlementCard({ s }: { s: SettlementView }) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <Link href={`/settlements/${s.slug}`} className="hover:underline">
              <h3 className="text-lg font-semibold leading-tight">{s.title}</h3>
            </Link>
            <p className="text-sm text-muted-foreground">
              {s.defendantCompany} · {s.category}
            </p>
          </div>
          <PayoutBadge min={s.payoutEstimateMin} max={s.payoutEstimateMax} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <DeadlineBadge deadline={s.claimDeadline} />
          <ProofBadge proofRequired={s.proofRequired} />
          <VerificationBadge
            verificationStatus={s.verificationStatus}
            status={s.status}
            claimDeadline={s.claimDeadline}
            isTestData={s.isTestData}
          />
        </div>
        <ScamFlags flags={s.scamFlags} />
        {s.eligibilitySummary && (
          <p className="text-sm text-foreground/80 line-clamp-3">{s.eligibilitySummary}</p>
        )}
        <div className="mt-auto flex items-center justify-between pt-2 text-xs text-muted-foreground">
          <span>Last checked {formatDate(s.lastVerifiedAt)}</span>
          <span>Source {s.sourceConfidenceScore ?? 0}/100</span>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href={`/settlements/${s.slug}#eligibility`}
            className={buttonVariants({ size: "sm" })}
          >
            Check my eligibility
          </Link>
          <Link
            href={`/settlements/${s.slug}`}
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            View details
          </Link>
          {s.officialWebsiteUrl && (
            <a
              href={s.officialWebsiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              Official site <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
