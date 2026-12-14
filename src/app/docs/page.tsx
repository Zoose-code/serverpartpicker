import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SeverityIcon, Skeleton } from "@/components/ui";
import { RULES } from "@/lib/compat";
import { RULE_GROUP_LABELS, type RuleGroup } from "@/lib/compat/types";
import { CATEGORIES, SPEC_STATUS_LABELS } from "@/lib/domain/categories";
import { getCatalogStats } from "@/lib/server/catalog";

export const metadata: Metadata = { title: "Documentation" };

const TOC = [
  ["about", "About"],
  ["builder", "Using the builder"],
  ["engine", "How compatibility is checked"],
  ["rules", "Rule reference"],
  ["power", "Power model"],
  ["ai", "AI infrastructure mode"],
  ["data", "Data policy"],
  ["api", "API"],
  ["integrations", "Integrations"],
  ["limits", "Limitations"],
] as const;

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-20 text-lg font-semibold tracking-tight pt-2">
      <a href={`#${id}`} className="hover:text-accent">{children}</a>
    </h2>
  );
}
const P = ({ children }: { children: React.ReactNode }) => <p className="text-[14px] leading-relaxed text-muted">{children}</p>;
const Code = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-raised px-1 py-0.5 font-mono text-[12px] text-fg">{children}</code>;

async function DataStats() {
  const s = await getCatalogStats();
  return (
    <div className="card overflow-x-auto">
      <table className="tbl">
        <thead>
          <tr>
            <th>Category</th>
            <th className="text-right">Products</th>
          </tr>
        </thead>
        <tbody>
          {CATEGORIES.map((c) => (
            <tr key={c.key}>
              <td><Link className="link" href={`/parts/${c.slug}`}>{c.label}</Link></td>
              <td className="text-right num">{s.counts[c.key]}</td>
            </tr>
          ))}
          <tr>
            <td className="font-medium">Total</td>
            <td className="text-right num font-medium">{s.total}</td>
          </tr>
        </tbody>
      </table>
      <div className="border-t border-line px-4 py-3 text-[13px] text-muted">
        {s.crossChecked} cross-checked · {s.total - s.crossChecked - s.incomplete} compiled · {s.incomplete} incomplete · {s.sampleOffers} sample offers ·{" "}
        {s.liveOffers} live offers
      </div>
    </div>
  );
}

const ENDPOINTS: Array<[string, string, string]> = [
  ["GET", "/api/products?category=cpu&q=&sort=&dir=&page=&f.<facet>=&min.<facet>=&max.<facet>=", "List and filter products. Add buildId=<id> for per-product compatibility verdicts against that build, and compatible=1 to hide incompatible ones."],
  ["GET", "/api/products/:slug", "Product with specifications, sources and offers."],
  ["GET", "/api/search?q=", "Cross-category search (PostgreSQL trigram index)."],
  ["POST", "/api/compatibility", "Stateless evaluation: { inputVoltage?, items: [{ productId (id or slug), quantity }] } → full evaluation."],
  ["GET", "/api/rules", "The rules the engine runs."],
  ["GET", "/api/builds", "Builds created by this browser."],
  ["POST", "/api/builds", "Create a build: { name?, useCase?, inputVoltage?, aiMode?, items? }."],
  ["GET", "/api/builds/:id", "Build with items and evaluation."],
  ["PATCH", "/api/builds/:id", "Update name, description, useCase, visibility, inputVoltage, aiMode (owner only)."],
  ["DELETE", "/api/builds/:id", "Delete (owner only)."],
  ["POST", "/api/builds/:id/items", "Add a part: { productId, quantity? } (owner only)."],
  ["PATCH", "/api/builds/:id/items/:itemId", "{ quantity } (0 removes) or { productId } to replace (owner only)."],
  ["DELETE", "/api/builds/:id/items/:itemId", "Remove a part (owner only)."],
  ["POST", "/api/builds/:id/clone", "Copy any build into a new one owned by this browser."],
  ["POST", "/api/admin/products", "Import/update products (Bearer ADMIN_TOKEN). Specs are validated per category; nothing is written if any product is invalid."],
  ["POST", "/api/admin/revalidate", "Expire cached catalogue data (Bearer ADMIN_TOKEN)."],
];

export default function DocsPage() {
  const groups = [...new Set(RULES.map((r) => r.group))] as RuleGroup[];
  return (
    <div className="grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav className="hidden lg:block sticky top-20 self-start space-y-1 text-[13px]" aria-label="Documentation sections">
        {TOC.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="block rounded px-2 py-1 text-muted hover:bg-raised hover:text-fg">{label}</a>
        ))}
      </nav>
      <article className="min-w-0 max-w-3xl space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Documentation</h1>
          <p className="mt-1.5 text-sm text-muted">How ServerPartPicker works, where its data comes from, and how to extend it.</p>
        </header>

        <H2 id="about">About</H2>
        <P>
          ServerPartPicker is a configurator for servers, workstations, homelab machines and AI nodes. It combines a product database with a
          rule-based compatibility engine that evaluates the whole build every time it changes — not just socket names, but memory module types and
          population, PCIe slot allocation and lane budgets, physical fit, power at the facility voltage, storage connectivity, cooling and
          networking.
        </P>

        <H2 id="builder">Using the builder</H2>
        <ol className="list-decimal pl-5 space-y-1.5 text-[14px] text-muted">
          <li>Open the <Link className="link" href="/builder">builder</Link> and choose parts category by category. The part chooser shows, for every product, the verdict the engine gives for adding it to the current build; “Hide incompatible” is on by default.</li>
          <li>Builds save automatically. Quantities matter: two CPUs make a dual-socket build, DIMM counts drive the population checks, GPU and drive counts drive slots, bays and power.</li>
          <li>Set the facility input voltage — many server PSUs deliver less (or nothing) at 100–127 V — and turn on AI infrastructure mode for the accelerator analysis.</li>
          <li>Share the build link. Only the browser that created a build can edit it (via a private cookie); anyone else can view it and clone it.</li>
        </ol>

        <H2 id="engine">How compatibility is checked</H2>
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            ["pass", "Compatible", "Checked and fine, based on published specifications."],
            ["warn", "Warning", "May work but needs attention: a BIOS update, a board revision, reduced performance, adapters — or a specification that is not published."],
            ["fail", "Incompatible", "Will not work as configured: wrong socket or module type, no slot, not enough power, does not fit."],
          ] as const).map(([sev, t, d]) => (
            <div key={sev} className="card p-3">
              <div className="flex items-center gap-2 font-medium text-[13px]"><SeverityIcon severity={sev} /> {t}</div>
              <p className="mt-1 text-[13px] text-muted">{d}</p>
            </div>
          ))}
        </div>
        <P>
          The engine is a registry of independent rules (<Code>src/lib/compat/rules</Code>) that run against a shared build context. Expensive
          derived facts are computed once: a <strong className="text-fg">PCIe allocator</strong> assigns every card to a physical slot with a bounded
          search that maximises placed cards and then minimises narrowed links, generation downgrades, GPUs on chipset slots and uneven GPU
          placement across sockets — honouring slot widths, slots disabled by an empty CPU socket, slots that share lanes (x16 or x8/x8), slots
          covered by multi-slot cards when the board’s slot spacing is documented, and the chassis’ expansion openings. A{" "}
          <strong className="text-fg">memory model</strong> derives channels, DIMMs per channel and the effective speed from the module rating, the
          CPU memory controller and the board’s speed table for that CPU family, DIMMs per channel and module type.
        </P>
        <P>
          Specifications that are not published are stored as unknown. A rule that needs an unknown value reports a warning that says what could
          not be verified — it never assumes a value. Every result names the parts involved and explains why.
        </P>

        <H2 id="rules">Rule reference</H2>
        <P>{RULES.length} rules in {groups.length} groups. This list is generated from the engine’s rule registry.</P>
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g}>
              <h3 className="text-[13px] font-semibold mb-2">{RULE_GROUP_LABELS[g]}</h3>
              <div className="card divide-y divide-line">
                {RULES.filter((r) => r.group === g).map((r) => (
                  <div key={r.id} className="px-4 py-2.5">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[13px] font-medium">{r.title}</span>
                      <Code>{r.id}</Code>
                    </div>
                    <p className="mt-1 text-[13px] text-muted leading-relaxed">{r.description}</p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <H2 id="power">Power model</H2>
        <P>
          The estimated maximum load adds CPU TDP, GPU board power, per-module memory estimates (by generation, type and capacity), drives (published
          active power, or class estimates), NICs and controllers, fans, a board allowance and a chassis fan allowance. Each line shows its basis. The
          recommended capacity is the load ×1.25, rounded up to 50 W, so sustained load stays near 80% of the rating. PSU capacity uses each supply’s
          output at the selected input voltage; for redundant modules, the capacity that survives one module failing (N+1) is reported separately.
        </P>

        <H2 id="ai">AI infrastructure mode</H2>
        <P>
          Totals the accelerators’ memory and bandwidth, dense FP16/FP8 throughput as published by the vendor (headline sparse figures are shown
          separately on product pages), the host PCIe link of every GPU and which CPU it hangs off, bridge/NVLink groups, and GPU and system power.
          GPU memory is never treated as one pool: the largest single GPU is shown next to the total, and models larger than one GPU must be split
          with tensor or pipeline parallelism. The “weights-only” estimate is 90% of a GPU’s memory divided by 2 bytes (FP16) or 1 byte (FP8) per
          parameter — it excludes KV cache, activations and framework overhead, so real capacity is lower.
        </P>

        <H2 id="data">Data policy</H2>
        <P>
          Products are seeded from <Code>prisma/data</Code>. Each product records the sources its specifications were taken from and one of three
          verification states:
        </P>
        <ul className="space-y-1.5 text-[14px] text-muted list-disc pl-5">
          {Object.entries(SPEC_STATUS_LABELS).map(([k, v]) => (
            <li key={k}><span className="text-fg font-medium">{v.label}:</span> {v.description}</li>
          ))}
        </ul>
        <P>
          <strong className="text-fg">Prices.</strong> No live retailer feed is connected in this installation. Every seeded price belongs to the
          retailer “Sample data (not live)”, is stored with <Code>isSample = true</Code>, and is labelled <span className="text-info">Sample</span>{" "}
          everywhere it appears. Sample prices are illustrative (derived from list prices where published) and must not be read as quotes.
          Manufacturer list prices (for example AMD and Intel 1,000-unit pricing) are shown separately, labelled as such.
        </P>
        <P>
          <strong className="text-fg">Images.</strong> Product photos are not redistributed; schematic illustrations are shown unless an imported
          product provides an image URL.
        </P>
        <Suspense fallback={<Skeleton className="h-64" />}>
          <DataStats />
        </Suspense>

        <H2 id="api">API</H2>
        <P>JSON over HTTP. Errors return <Code>{"{ error: { message, details? } }"}</Code> with a 4xx/5xx status. Request bodies are validated.</P>
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Method</th>
                <th>Path</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {ENDPOINTS.map(([m, path, d]) => (
                <tr key={`${m} ${path}`}>
                  <td className="font-mono text-xs">{m}</td>
                  <td className="font-mono text-xs break-all">{path}</td>
                  <td className="text-[13px] text-muted">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <pre className="card overflow-x-auto p-4 font-mono text-xs text-muted">{`curl -X POST /api/compatibility -H 'content-type: application/json' -d '{
  "inputVoltage": 230,
  "items": [
    { "productId": "amd-epyc-9654", "quantity": 1 },
    { "productId": "supermicro-h13ssl-n", "quantity": 1 },
    { "productId": "kingston-ksm56e46bd8km-32ha", "quantity": 12 }
  ]
}'`}</pre>

        <H2 id="integrations">Integrations</H2>
        <P>
          <strong className="text-fg">Prices.</strong> Implement the <Code>PriceProvider</Code> interface in <Code>src/lib/pricing/provider.ts</Code>{" "}
          for a retailer or distributor API, or use the included CSV feed provider with prices you have collected
          (<Code>slug,retailer_slug,retailer_name,price_usd,url,availability</Code>), then run <Code>PRICE_CSV=prices.csv npm run prices:sync</Code>.
          Offers from non-sample providers are shown without the Sample label and link to the retailer.
        </P>
        <P>
          <strong className="text-fg">Products.</strong> Set <Code>ADMIN_TOKEN</Code> and POST to <Code>/api/admin/products</Code> with{" "}
          <Code>{"{ products: [...] }"}</Code>. Each product needs a category, specs matching that category’s schema
          (<Code>src/lib/domain/specs.ts</Code>), a verification status and at least one source. Unknown specifications must be <Code>null</Code>,
          not guessed.
        </P>

        <H2 id="limits">Limitations</H2>
        <ul className="space-y-1.5 text-[14px] text-muted list-disc pl-5">
          <li>Vendor qualification lists (QVLs) are not modelled per part number; the engine checks published specifications and flags where a QVL check is still needed.</li>
          <li>Slot spacing is only modelled for boards whose layout is documented in the data; otherwise multi-slot cards produce a warning.</li>
          <li>Lane sharing between M.2/MCIO connectors and slots is only partly modelled (x16 ↔ x8/x8 slot pairs); boards that switch lanes between connectors are noted in the slot description.</li>
          <li>Power figures are estimates of maximum sustained draw, not measurements; GPU transients can exceed board power briefly.</li>
          <li>Prices in this installation are sample data.</li>
        </ul>
      </article>
    </div>
  );
}
