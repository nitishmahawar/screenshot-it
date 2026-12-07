"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useTheme } from "next-themes";
import {
  ArrowDownToLine, Camera, Check, CircleHelp, Crop, Globe2, ImageIcon, Link2,
  LoaderCircle, Monitor, Moon, RotateCcw, ScanLine, Smartphone, Sun, Tablet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { captureThemes, viewports, websiteUrl, type CaptureTheme, type Viewport } from "@/lib/capture-options";

type Point = { x: number; y: number };
type Selection = Point & { width: number; height: number };
type Screenshot = { src: string; width: number; height: number; site: string; fullPage: boolean; sample?: boolean };

const sampleUrl = "https://www.nps.gov/arch/index.htm";
const sample: Screenshot = { src: "/arches-preview.png", width: 1440, height: 900, site: "Arches National Park, National Park Service", fullPage: false, sample: true };
const devices = { desktop: Monitor, tablet: Tablet, mobile: Smartphone };
const viewportItems = (Object.keys(viewports) as Viewport[]).map((value) => {
  const { label, width, height, device } = viewports[value];
  return { value, device, label: `${label} · ${width} × ${height}` };
});
const cropFields = { x: "Left", y: "Top", width: "Width", height: "Height" } as const;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function selectionBetween(start: Point, end: Point): Selection {
  return {
    x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
    width: Math.abs(start.x - end.x), height: Math.abs(start.y - end.y),
  };
}

export default function ScreenshotTool() {
  const { resolvedTheme, setTheme } = useTheme();
  const [url, setUrl] = useState("");
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [captureTheme, setCaptureTheme] = useState<CaptureTheme>("default");
  const [fullPage, setFullPage] = useState(true);
  const [original, setOriginal] = useState(sample);
  const [cropped, setCropped] = useState<Screenshot | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [pending, setPending] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [cropError, setCropError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const imageRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<Point | null>(null);
  const current = cropped ?? original;

  useEffect(() => {
    return () => { if (original.src.startsWith("blob:")) URL.revokeObjectURL(original.src); };
  }, [original.src]);

  useEffect(() => {
    return () => { if (cropped) URL.revokeObjectURL(cropped.src); };
  }, [cropped]);

  async function capture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || applying) return;
    setError("");
    let target: URL;
    try {
      target = websiteUrl(url);
    } catch {
      setError("Enter a valid public website URL.");
      return;
    }

    setPending(true);
    setSelection(null);
    setCropError("");
    setAnnouncement("Capturing the website.");
    let src: string | undefined;
    try {
      const response = await fetch("/api/screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target.href, viewport, fullPage, theme: captureTheme }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Could not capture this website. Try again.");
      }
      src = URL.createObjectURL(await response.blob());
      const image = new window.Image();
      image.src = src;
      await image.decode();
      setOriginal({ src, width: image.naturalWidth, height: image.naturalHeight, site: target.hostname, fullPage });
      setCropped(null);
      stageRef.current?.scrollTo(0, 0);
      setAnnouncement("Screenshot ready.");
      if (window.matchMedia("(max-width: 690px)").matches) {
        document.getElementById("preview-title")?.scrollIntoView({ block: "start" });
      }
    } catch (failure) {
      if (src) URL.revokeObjectURL(src);
      setError(failure instanceof Error ? failure.message : "Could not capture this website. Try again.");
      setAnnouncement("");
    } finally {
      setPending(false);
    }
  }

  function beginCrop() {
    const width = Math.max(1, Math.round(current.width * 0.8));
    const displayedHeight = Math.min(current.height, Math.round((stageRef.current?.clientHeight ?? 440) * current.width / (imageRef.current?.clientWidth || current.width)));
    const height = Math.max(1, Math.round(displayedHeight * 0.78));
    setCropError("");
    setSelection({ x: Math.floor((current.width - width) / 2), y: Math.floor((displayedHeight - height) / 2), width, height });
    stageRef.current?.scrollTo(0, 0);
  }

  function imagePoint(event: PointerEvent<HTMLDivElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp(Math.round((event.clientX - bounds.left) / bounds.width * current.width), 0, current.width),
      y: clamp(Math.round((event.clientY - bounds.top) / bounds.height * current.height), 0, current.height),
    };
  }

  function drawSelection(event: PointerEvent<HTMLDivElement>, finish: boolean) {
    if (!dragStart.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const bounds = selectionBetween(dragStart.current, imagePoint(event));
    if (bounds.width && bounds.height) setSelection(bounds);
    if (finish) dragStart.current = null;
  }

  function changeSelection(key: keyof Selection, value: number) {
    if (!selection || !Number.isFinite(value)) return;
    const limits = { x: current.width - selection.width, y: current.height - selection.height, width: current.width - selection.x, height: current.height - selection.y };
    setSelection({ ...selection, [key]: clamp(Math.round(value), key === "x" || key === "y" ? 0 : 1, limits[key]) });
  }

  async function applyCrop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || !imageRef.current || applying) return;
    setApplying(true);
    setCropError("");
    try {
      const { x, y, width, height } = selection;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error();
      context.drawImage(imageRef.current, x, y, width, height, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error();
      setCropped({ ...current, src: URL.createObjectURL(blob), width, height });
      setSelection(null);
      stageRef.current?.scrollTo(0, 0);
      setAnnouncement("Crop applied.");
    } catch {
      setCropError("Could not apply this crop. Try a smaller selection.");
    } finally {
      setApplying(false);
    }
  }

  function download() {
    const link = document.createElement("a");
    link.href = current.src;
    link.download = `${current.sample ? "arches-national-park" : current.site}${cropped ? "-crop" : ""}.png`;
    document.body.append(link);
    link.click();
    link.remove();
  }

  return (
    <>
      <header className="site-header">
        <a href="#website-url" className="skip-link">Skip to capture</a>
        <div className="shell header-content">
          <a href="#main" className="wordmark"><span className="brand-mark"><ScanLine aria-hidden="true" /></span>Screenshot It</a>
          <div className="header-actions">
            <Button variant="ghost" size="icon" className="theme-button" title="Toggle color theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
              <Moon className="dark:hidden" aria-hidden="true" /><Sun className="hidden dark:block" aria-hidden="true" />
              <span className="sr-only dark:hidden">Use dark theme</span><span className="sr-only hidden dark:block">Use light theme</span>
            </Button>
            <Dialog>
              <DialogTrigger render={<Button variant="ghost" className="help-button" />}><CircleHelp data-icon="inline-start" /><span className="help-label">How to use</span></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Capture a website</DialogTitle><DialogDescription>Use a public URL that opens without signing in.</DialogDescription></DialogHeader>
                <ol className="help-steps">
                  <li>Paste the URL and choose a screen size and website theme.</li>
                  <li>Turn Full page on to capture the scrollable page. Turn it off to capture the selected viewport.</li>
                  <li>To crop, drag across the image or enter pixel values. Apply the crop, then download the PNG.</li>
                </ol>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <main id="main" className="shell main-shell" data-enter>
        <div className="intro">
          <h1>Screenshot a <em>website.</em></h1>
          <p>Capture a full page or just the visible screen. Choose a size, crop what you need, and download it as a PNG.</p>
        </div>

        <div className="workspace">
          <Card id="capture" className="capture-panel">
            <CardHeader className="capture-heading">
              <div className="panel-icon"><Camera aria-hidden="true" /></div>
              <CardTitle><h2>New capture</h2></CardTitle>
              <CardDescription>Choose what to capture.</CardDescription>
            </CardHeader>
            <CardContent>
              <form noValidate onSubmit={capture}>
                <FieldGroup className="capture-fields">
                  <Field data-invalid={Boolean(error)}>
                    <FieldLabel htmlFor="website-url">Website URL</FieldLabel>
                    <InputGroup className="address-input">
                      <InputGroupAddon><Link2 aria-hidden="true" /></InputGroupAddon>
                      <InputGroupInput id="website-url" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} required maxLength={2048} placeholder="https://example.com" value={url} disabled={pending} aria-invalid={Boolean(error)} aria-describedby={error ? "url-error" : undefined} onChange={(event) => { setUrl(event.target.value); setError(""); }} />
                    </InputGroup>
                    {error && <FieldError id="url-error">{error}</FieldError>}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="viewport">Screen size</FieldLabel>
                    <Select items={viewportItems} value={viewport} disabled={pending} onValueChange={(value) => { if (value) setViewport(value); }}>
                      <SelectTrigger id="viewport" className="viewport-trigger"><SelectValue /></SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        <SelectGroup>
                          {viewportItems.map(({ value, label, device }) => {
                            const Icon = devices[device];
                            return <SelectItem key={value} value={value} className="viewport-item"><Icon aria-hidden="true" />{label}</SelectItem>;
                          })}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <FieldSet disabled={pending}>
                    <FieldLegend id="website-theme-label" variant="label">Website theme</FieldLegend>
                    <ToggleGroup variant="outline" spacing={0} value={[captureTheme]} disabled={pending}
                      aria-labelledby="website-theme-label" className="grid w-full grid-cols-3"
                      onValueChange={([value]) => { if (value) setCaptureTheme(value as CaptureTheme); }}>
                      {(Object.keys(captureThemes) as CaptureTheme[]).map((theme) => (
                        <ToggleGroupItem key={theme} value={theme} type="button" className="min-h-11">{captureThemes[theme]}</ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </FieldSet>
                  <Field orientation="horizontal" className="capture-mode">
                    <FieldContent>
                      <FieldLabel htmlFor="full-page">Full page</FieldLabel>
                      <FieldDescription id="capture-mode-description">{fullPage ? "Capture the entire scrollable page." : "Capture only the visible viewport."}</FieldDescription>
                    </FieldContent>
                    <Switch id="full-page" checked={fullPage} disabled={pending} onCheckedChange={setFullPage} aria-describedby="capture-mode-description" />
                  </Field>
                  <Button type="submit" className="capture-button" size="lg" disabled={pending || applying}>
                    {pending ? <LoaderCircle className="spin" data-icon="inline-start" /> : <Camera data-icon="inline-start" />}
                    {pending ? "Capturing…" : "Capture screenshot"}
                  </Button>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>

          <Card className="preview-panel" aria-labelledby="preview-title" aria-busy={pending}>
            <div className="preview-toolbar">
              <div className="preview-heading"><ImageIcon aria-hidden="true" /><h2 id="preview-title">Preview</h2>{current.sample && <Badge variant="secondary">Sample</Badge>}</div>
              <div className="toolbar-actions">
                {cropped && !selection && <Button variant="ghost" size="sm" className="restore-button" aria-label="Restore original" title="Restore original" disabled={pending} onClick={() => setCropped(null)}><RotateCcw /></Button>}
                <Button variant="outline" size="sm" className="toolbar-button" disabled={pending || applying || Boolean(selection)} onClick={beginCrop}><Crop data-icon="inline-start" /> Crop</Button>
                <Button variant="outline" size="sm" className="toolbar-button" disabled={pending || applying || Boolean(selection)} onClick={download}><ArrowDownToLine data-icon="inline-start" /> Download</Button>
              </div>
            </div>

            <div ref={stageRef} className="stage" tabIndex={0} aria-label="Scrollable screenshot preview">
              <div className="browser-frame" style={{ maxWidth: current.width }}>
                <div className="browser-bar">
                  <div className="browser-dots" aria-hidden="true"><i /><i /><i /></div>
                  {current.sample ? (
                    <a className="browser-address" href={sampleUrl} target="_blank" rel="noreferrer" aria-label="Open Arches National Park on the National Park Service website"><Globe2 aria-hidden="true" /><span>nps.gov/arch/index.htm</span></a>
                  ) : (
                    <div className="browser-address"><Globe2 aria-hidden="true" /><span>{current.site}</span></div>
                  )}
                </div>
                <Dialog>
                  <div className="image-frame" data-cropping={Boolean(selection)}
                    onPointerDown={(event) => {
                      if (!selection || applying || !event.isPrimary || event.button !== 0) return;
                      dragStart.current = imagePoint(event);
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => drawSelection(event, false)}
                    onPointerUp={(event) => drawSelection(event, true)}
                    onLostPointerCapture={() => { dragStart.current = null; }}>
                    <DialogTrigger className="preview-enlarge" aria-label="Enlarge screenshot" disabled={pending || Boolean(selection)}>
                      {/* The source is a user-generated blob and needs its original pixels for cropping. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img ref={imageRef} src={current.src} width={current.width} height={current.height} alt={`Screenshot of ${current.site}`} draggable={false} />
                    </DialogTrigger>
                    {selection && <div aria-hidden="true" className="crop-selection" style={{ left: `${selection.x / current.width * 100}%`, top: `${selection.y / current.height * 100}%`, width: `${selection.width / current.width * 100}%`, height: `${selection.height / current.height * 100}%` }}><i /><i /><i /><i /></div>}
                  </div>
                  <DialogContent className="screenshot-dialog" style={{ maxWidth: `min(calc(100% - 1rem), ${Math.min(1200, Math.max(500, current.width + 32))}px)` }}>
                    <DialogHeader>
                      <DialogTitle>Screenshot preview</DialogTitle>
                      <DialogDescription>{current.site}</DialogDescription>
                    </DialogHeader>
                    <div className="screenshot-view" tabIndex={0} aria-label="Enlarged screenshot">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={current.src} width={current.width} height={current.height} alt={`Screenshot of ${current.site}`} />
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            {selection ? (
              <form onSubmit={applyCrop} className="crop-controls" aria-label="Crop screenshot">
                <p>Drag on the image or enter crop bounds in pixels.</p>
                <FieldGroup className="crop-fields">
                  {Object.entries(cropFields).map(([property, label]) => {
                    const key = property as keyof Selection;
                    return <Field key={key}><FieldLabel htmlFor={`crop-${key}`}>{label}</FieldLabel><Input id={`crop-${key}`} type="number" value={selection[key]} min={key === "x" || key === "y" ? 0 : 1} disabled={applying} onChange={(event) => changeSelection(key, event.target.valueAsNumber)} /></Field>;
                  })}
                </FieldGroup>
                {cropError && <FieldError>{cropError}</FieldError>}
                <div className="crop-actions"><Button type="button" variant="outline" disabled={applying} onClick={() => setSelection(null)}>Cancel</Button><Button type="submit" disabled={applying}><Check data-icon="inline-start" />{applying ? "Applying…" : "Apply crop"}</Button></div>
              </form>
            ) : (
              <div className="preview-meta"><span>{pending ? "Capturing…" : cropped ? "Cropped screenshot" : current.sample ? "National Park Service" : current.fullPage ? "Full-page screenshot" : "Viewport screenshot"}</span><div><span>{current.width} × {current.height} px</span><Separator orientation="vertical" /><span>PNG</span></div></div>
            )}
          </Card>
        </div>
        <div className="sr-only" role="status">{announcement}</div>
      </main>
    </>
  );
}
