import { useMemo, useRef } from "react";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Copy, Download, FileImage, Printer } from "lucide-react";
import { toast } from "sonner";

interface Props {
  slug: string;
  restaurantName: string;
}

const ReservationQRCode = ({ slug, restaurantName }: Props) => {
  const svgWrapperRef = useRef<HTMLDivElement>(null);
  const canvasWrapperRef = useRef<HTMLDivElement>(null);

  const publicUrl = useMemo(
    () => `${window.location.origin}/r/${slug}`,
    [slug]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success("Link copiado!");
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPNG = () => {
    const canvas = canvasWrapperRef.current?.querySelector("canvas");
    if (!canvas) {
      toast.error("Erro ao gerar PNG");
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error("Erro ao gerar PNG");
        return;
      }
      downloadBlob(blob, `qr-reservas-${slug}.png`);
    }, "image/png");
  };

  const handleDownloadSVG = () => {
    const svg = svgWrapperRef.current?.querySelector("svg");
    if (!svg) {
      toast.error("Erro ao gerar SVG");
      return;
    }
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const source = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${source}`], {
      type: "image/svg+xml;charset=utf-8",
    });
    downloadBlob(blob, `qr-reservas-${slug}.svg`);
  };

  const handlePrint = () => {
    const svg = svgWrapperRef.current?.querySelector("svg");
    if (!svg) {
      toast.error("Erro ao preparar impressão");
      return;
    }
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", "100%");
    clone.setAttribute("height", "100%");
    const svgMarkup = new XMLSerializer().serializeToString(clone);

    const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>QR de reservas — ${restaurantName}</title>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
  @page { size: A6; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #111; }
  body {
    font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet {
    width: 105mm;
    height: 148mm;
    padding: 10mm 8mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    text-align: center;
  }
  .brand {
    font-family: 'Playfair Display', Georgia, serif;
    font-weight: 700;
    font-size: 14pt;
    letter-spacing: 0.02em;
  }
  .restaurant {
    font-family: 'Playfair Display', Georgia, serif;
    font-weight: 600;
    font-size: 16pt;
    line-height: 1.15;
    margin-top: 2mm;
  }
  .qr {
    width: 68mm;
    height: 68mm;
    padding: 3mm;
    background: #fff;
    border: 1px solid #111;
  }
  .qr svg { width: 100%; height: 100%; display: block; }
  .cta {
    font-size: 11pt;
    font-weight: 500;
    line-height: 1.35;
    max-width: 80mm;
  }
  .url {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 7.5pt;
    color: #444;
    word-break: break-all;
    padding: 0 2mm;
  }
  .divider {
    width: 20mm;
    border-top: 1px solid #111;
    margin: 2mm auto;
  }
  @media screen {
    body { padding: 24px; background: #f4f4f4; }
    .sheet { box-shadow: 0 4px 20px rgba(0,0,0,.08); margin: 0 auto; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div>
      <div class="brand">GoTabli</div>
      <div class="divider"></div>
      <div class="restaurant">${restaurantName.replace(/</g, "&lt;")}</div>
    </div>
    <div class="qr">${svgMarkup}</div>
    <div>
      <div class="cta">Reserve sua mesa — aponte a câmera para o código</div>
      <div class="url" style="margin-top:3mm">${publicUrl.replace(/</g, "&lt;")}</div>
    </div>
  </div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => { window.focus(); window.print(); }, 300);
    });
  </script>
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) {
      toast.error("Permita pop-ups para imprimir");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>QR Code de Reservas</CardTitle>
        <CardDescription>
          Baixe ou imprima para expor no salão. Ao escanear, o cliente abre a página pública de reservas do restaurante.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6 md:grid-cols-[auto,1fr] md:items-center">
          <div className="flex justify-center md:justify-start">
            <div
              ref={svgWrapperRef}
              className="rounded-lg border bg-white p-4"
              aria-label="Pré-visualização do QR Code"
            >
              <QRCodeSVG
                value={publicUrl}
                size={200}
                level="H"
                includeMargin
                bgColor="#ffffff"
                fgColor="#000000"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">URL do QR Code</p>
              <div className="flex items-center gap-2 rounded-md border bg-muted/40 p-2">
                <code className="flex-1 truncate font-mono text-xs">{publicUrl}</code>
                <Button type="button" size="sm" variant="ghost" className="h-7 gap-1" onClick={handleCopy}>
                  <Copy className="h-3 w-3" /> Copiar
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" className="gap-2" onClick={handleDownloadPNG}>
                <Download className="h-4 w-4" /> Baixar PNG
              </Button>
              <Button type="button" variant="outline" size="sm" className="gap-2" onClick={handleDownloadSVG}>
                <FileImage className="h-4 w-4" /> Baixar SVG
              </Button>
              <Button type="button" size="sm" className="gap-2" onClick={handlePrint}>
                <Printer className="h-4 w-4" /> Versão para impressão
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Nível de correção alto (H). Continua legível mesmo em impressão pequena ou levemente danificada.
            </p>
          </div>
        </div>

        {/* Hidden high-res canvas for PNG export */}
        <div ref={canvasWrapperRef} className="sr-only" aria-hidden="true">
          <QRCodeCanvas
            value={publicUrl}
            size={1024}
            level="H"
            includeMargin
            bgColor="#ffffff"
            fgColor="#000000"
          />
        </div>
      </CardContent>
    </Card>
  );
};

export default ReservationQRCode;