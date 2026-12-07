import { toPng } from "html-to-image";

export const NO_EXPORT_ATTR = "data-no-export";

const safeFileName = (name: string) => name.replace(/[^a-zA-Z0-9_-]+/g, "-");

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Builds a standalone page that contains only the slip, using the app's own styles.
export const buildPrintDocument = (node: HTMLElement, title: string): string => {
  const clone = node.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(`[${NO_EXPORT_ATTR}]`).forEach((el) => el.remove());

  const styles = Array.from(
    document.querySelectorAll<HTMLElement>('style, link[rel="stylesheet"]'),
  )
    .map((el) =>
      el instanceof HTMLLinkElement
        ? `<link rel="stylesheet" href="${el.href}">`
        : el.outerHTML,
    )
    .join("\n");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
${styles}
<style>
  @page { margin: 15mm; }
  html, body { margin: 0; background: #fff; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .slip-print-wrap { max-width: 560px; margin: 0 auto; border: 1px solid #cbd5e1; }
</style>
</head>
<body>
<div class="slip-print-wrap">${clone.outerHTML}</div>
</body>
</html>`;
};

// Prints only the slip (not the page behind it) through a hidden iframe.
export const printElement = (node: HTMLElement, title: string): void => {
  document.getElementById("slip-print-frame")?.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "slip-print-frame";
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) return;
    win.addEventListener("afterprint", () => iframe.remove());
    win.focus();
    win.print();
  };

  iframe.srcdoc = buildPrintDocument(node, title);
  document.body.appendChild(iframe);
};

// Saves the slip as a PNG file.
export const downloadElementAsImage = async (
  node: HTMLElement,
  fileName: string,
): Promise<void> => {
  const options = {
    pixelRatio: 2, // sharper image
    backgroundColor: "#ffffff",
    filter: (n: Node) =>
      !(n instanceof HTMLElement && n.hasAttribute(NO_EXPORT_ATTR)),
  };

  let dataUrl: string;
  try {
    dataUrl = await toPng(node, options);
  } catch {
    // Embedding web fonts can fail (e.g. blocked cross-site fonts)
    dataUrl = await toPng(node, { ...options, skipFonts: true });
  }

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${safeFileName(fileName)}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
};