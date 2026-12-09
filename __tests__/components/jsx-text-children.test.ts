/**
 * React Native throws "Text strings must be rendered within a <Text> component"
 * when a string child sits directly inside a <View>, <SafeAreaView>, etc.
 *
 * JSX keeps whitespace-only text that has no line break (for example
 * `</A>    <B>` written on one line), so that gap becomes a string child and
 * crashes Android at render time. This test scans the source for such nodes.
 */
import fs from "fs";
import path from "path";
import ts from "typescript";

const ROOT = path.resolve(__dirname, "../..");
const SCAN_DIRS = ["app", "components"];
const isTextLike = (tag: string) => /(^|\.)(Text|LocalizedText|NativeText)$/.test(tag);

function listSourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.tsx$/.test(entry.name) ? [full] : [];
  });
}

export function findStrayTextChildren(file: string): string[] {
  const source = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const problems: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText();
      if (!isTextLike(tag)) {
        for (const child of node.children) {
          if (!ts.isJsxText(child)) continue;
          const hasContent = child.text.trim().length > 0;
          // Whitespace containing a line break is trimmed by the JSX compiler; the rest is kept.
          const keptWhitespace = child.text.length > 0 && !hasContent && !child.text.includes("\n");
          if (hasContent || keptWhitespace) {
            const { line } = sf.getLineAndCharacterOfPosition(child.getStart());
            problems.push(`${path.relative(ROOT, file)}:${line + 1} string child inside <${tag}>: ${JSON.stringify(child.text.slice(0, 30))}`);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return problems;
}

describe("JSX text children", () => {
  it("never places a string directly inside a non-Text element", () => {
    const files = SCAN_DIRS.flatMap(dir => listSourceFiles(path.join(ROOT, dir)));
    expect(files.length).toBeGreaterThan(0);
    expect(files.flatMap(findStrayTextChildren)).toEqual([]);
  });
});
