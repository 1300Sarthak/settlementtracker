// HTML page fixtures for ingestion tests (plan Phase 18). Minimal but representative
// of the structures the extractor/classifier/validation must handle.

export const officialNoProofPage = `<!doctype html><html><head><title>Acme Privacy Settlement</title></head>
<body>
<h1>Acme Privacy Class Action Settlement</h1>
<p>Case No. 3:24-cv-01234. This settlement is administered by Epiq Class Action & Claims Solutions.</p>
<p>No proof of purchase is required to submit a claim. Eligible consumers who used the Acme app between 2020 and 2023 may file.</p>
<p>The claim deadline is August 15, 2026. Estimated payment is up to $50.</p>
<p><a href="https://www.acmeprivacysettlement.com/file-a-claim">File a claim</a></p>
<p>Long-form notice and the claim form are available on this official settlement website.</p>
</body></html>`;

export const officialProofRequiredPage = `<!doctype html><html><head><title>Widget Defect Settlement</title></head>
<body>
<h1>Widget Defect Settlement</h1>
<p>Settlement administrator: Kroll. Case No. 1:23-cv-9999.</p>
<p>Proof of purchase is required. Claimants must submit a receipt with the claim form.</p>
<p>Submit a claim by July 1, 2026.</p>
<a href="https://cases.kroll.com/widget/claim">Submit a claim</a>
</body></html>`;

export const officialOptionalProofPage = `<!doctype html><html><head><title>Stream Subscription Settlement</title></head>
<body>
<h1>Stream Subscription Settlement</h1>
<p>Administered by JND Legal Administration. Case No. 5:22-cv-8888.</p>
<p>You may claim up to $20 without proof of purchase. With proof of purchase you may claim more.</p>
<p>Claim deadline: October 1, 2026.</p>
<a href="https://www.jndla.com/cases/stream/claim">File a claim</a>
</body></html>`;

export const missingDeadlinePage = `<!doctype html><html><head><title>Data Breach Settlement</title></head>
<body>
<h1>Data Breach Settlement</h1>
<p>Notice of proposed settlement. Settlement administrator to be appointed.</p>
<p>Eligibility and claim deadline pending final court approval.</p>
</body></html>`;

export const expiredDeadlinePage = `<!doctype html><html><head><title>Old Bank Settlement</title></head>
<body>
<h1>Old Bank Overdraft Settlement</h1>
<p>Settlement administrator: Simpluris. Case No. 2:19-cv-0345.</p>
<p>No proof of purchase is required. Claim deadline was January 1, 2025.</p>
<a href="https://www.simpluris.com/oldbank/claim">File a claim</a>
</body></html>`;

export const secondaryDiscoveryPage = `<!doctype html><html><head><title>Open Settlements Blog</title></head>
<body>
<h1>Top open settlements this month</h1>
<p>Here are some settlements you might qualify for. No receipts needed for some!</p>
<a href="https://topclassactions.com/lawsuit-settlements/some-settlement/">Some Settlement</a>
</body></html>`;

export const scamUpfrontPaymentPage = `<!doctype html><html><head><title>Get Your Settlement Money</title></head>
<body>
<h1>Claim your settlement now!</h1>
<p>Pay a $50 processing fee to receive your settlement money. Provide your full social security number to verify identity.</p>
<a href="http://totally-legit-settlements.example/pay">Pay to claim</a>
</body></html>`;
