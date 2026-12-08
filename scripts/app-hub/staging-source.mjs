// Builds an App-Hub-only staging package from the actual module and authentication code.
// No business routes, production credentials, cron jobs, client uploads or unrelated working-tree files are copied.
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  statSync,
} from "node:fs";
import { resolve, dirname, relative, join } from "node:path";
import ts from "typescript";
const root = process.cwd();
const target = resolve(root, ".app-hub-staging/source");
if (relative(root, target) !== join(".app-hub-staging", "source"))
  throw new Error("Invalid staging package path");
mkdirSync(target, { recursive: true });
const copied = new Set();
function resolveImport(from, specifier) {
  if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return null;
  const base = specifier.startsWith("@/")
    ? resolve(root, specifier.slice(2))
    : resolve(dirname(from), specifier);
  if (relative(root, base).startsWith(".."))
    throw new Error("Source dependency escapes repository");
  return [
    base,
    base + ".ts",
    base + ".tsx",
    base + ".mjs",
    base + ".js",
    base + ".json",
    base + ".css",
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ].find((p) => existsSync(p) && statSync(p).isFile());
}
function copy(file) {
  const absolute = resolve(root, file);
  if (copied.has(absolute)) return;
  copied.add(absolute);
  const rel = relative(root, absolute);
  if (rel.startsWith("..") || rel.startsWith(".app-hub-staging"))
    throw new Error("Unsafe staging source");
  let source = readFileSync(absolute, "utf8");
  if (rel.replaceAll("\\", "/") === "lib/audit/jobs.ts")
    source = source.replace(
      'import deployment from "@/vercel.json";',
      "const deployment: {crons: {path:string;schedule:string}[]} = {crons:[]};",
    );
  const destination = resolve(target, rel);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, source);
  if (absolute.endsWith(".mjs") && existsSync(absolute.slice(0, -4) + ".d.mts"))
    copy(absolute.slice(0, -4) + ".d.mts");
  if (/\.(ts|tsx|js|mjs)$/.test(absolute)) {
    const tree = ts.createSourceFile(
      absolute,
      source,
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node) {
      let specifier;
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      )
        specifier = node.moduleSpecifier.text;
      else if (
        ts.isCallExpression(node) &&
        node.arguments[0] &&
        ts.isStringLiteral(node.arguments[0]) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) &&
            node.expression.text === "require"))
      )
        specifier = node.arguments[0].text;
      if (specifier) {
        const dep = resolveImport(absolute, specifier);
        if (dep) copy(dep);
        else if (specifier.startsWith("@/") || specifier.startsWith("."))
          throw new Error(
            `Unresolved staging dependency ${specifier} in ${rel}`,
          );
      }
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
}
for (const file of [
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "postcss.config.mjs",
  "proxy.ts",
  "app/globals.css",
  "app/apps/layout.tsx",
  "app/apps/page.tsx",
  "app/apps/[slug]/page.tsx",
  "app/admin/apps/page.tsx",
  "app/admin/login/page.tsx",
  "app/admin/pin/page.tsx",
  "app/api/app-hub/[...path]/route.ts",
  "app/api/app-hub/upload/route.ts",
  "app/api/v1/[...path]/route.ts",
  "app/api/admin/auth/login/route.ts",
  "app/api/admin/auth/pin/route.ts",
  "app/api/admin/auth/logout/route.ts",
  "app/api/admin/auth/me/route.ts",
  "public/app-hub/openapi.json",
])
  copy(file);
function write(name, contents) {
  const file = resolve(target, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}
write(
  "app/layout.tsx",
  `import './globals.css';import Link from 'next/link';export const metadata={title:'CEL3 App Hub · Staging',robots:{index:false,follow:false}};export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body style={{background:'#000',color:'#fff'}} className="antialiased"><div className="fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-4 border-b border-sky-400/20 bg-slate-950 px-6 py-4 text-sm"><Link href="/apps" className="font-semibold">CEL3 App Hub <span className="text-sky-300">STAGING</span></Link><Link href="/admin/apps">Developer Console</Link></div>{children}</body></html>}`,
);
write(
  "app/page.tsx",
  `import {redirect} from 'next/navigation';export default function Page(){redirect('/apps');}`,
);
write(
  "app/admin/page.tsx",
  `import {redirect} from 'next/navigation';export default function Page(){redirect('/admin/apps');}`,
);
write(
  "app/admin/layout.tsx",
  `export default function Layout({children}:{children:React.ReactNode}){return <div className="mx-auto max-w-7xl px-6 pt-28 pb-12">{children}</div>}`,
);
write(
  "next-env.d.ts",
  '/// <reference types="next" />\n/// <reference types="next/image-types/global" />\n',
);
write(
  "next.config.ts",
  `import type {NextConfig} from 'next';const config:NextConfig={poweredByHeader:false,turbopack:{root:process.cwd()},async headers(){return [{source:'/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow, noarchive'},{key:'X-Content-Type-Options',value:'nosniff'}]}]}};export default config;`,
);
write("vercel.json", JSON.stringify({ version: 2 }));
write(".vercelignore", "node_modules\n.next\n.git\n.env*\n");
const state = JSON.parse(
  readFileSync(resolve(root, "docs/app-hub/staging-state.json"), "utf8"),
);
write(
  ".vercel/project.json",
  JSON.stringify({
    projectId: state.projectId,
    orgId: state.teamId,
    projectName: state.projectName,
  }),
);
console.log(
  JSON.stringify({
    source: relative(root, target),
    moduleFiles: copied.size,
    productionBusinessRoutesIncluded: false,
    cronJobsIncluded: false,
  }),
);
