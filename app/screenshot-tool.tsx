"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useTheme } from "next-themes";
import {
  RiArrowGoBackLine,
  RiArrowUpLine,
  RiCheckLine,
  RiCloseLine,
  RiComputerLine,
  RiCropLine,
  RiDownloadLine,
  RiGithubLine,
  RiGlobalLine,
  RiImageLine,
  RiLink,
  RiLoader4Line,
  RiMoonLine,
  RiQuestionLine,
  RiScan2Line,
  RiSmartphoneLine,
  RiSunLine,
  RiTabletLine,
  RiTwitterXLine,
} from "@remixicon/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import {
  captureThemes,
  viewports,
  websiteUrl,
  type CaptureTheme,
  type Viewport,
} from "@/lib/capture-options";

interface Point {
  x: number;
  y: number;
}

interface Selection extends Point {
  width: number;
  height: number;
}

interface Screenshot {
  src: string;
  width: number;
  height: number;
  site: string;
  fullPage: boolean;
  sample?: boolean;
}

const sampleUrl = "https://www.nps.gov/arch/index.htm";
const sample: Screenshot = {
  src: "/arches-preview.png",
  width: 1440,
  height: 900,
  site: "Arches National Park, National Park Service",
  fullPage: false,
  sample: true,
};

const devices = { desktop: RiComputerLine, tablet: RiTabletLine, mobile: RiSmartphoneLine };
const viewportItems = (Object.keys(viewports) as Viewport[]).map((value) => {
  const { label, width, height, device } = viewports[value];
  return { value, device, label: `${label} · ${width} × ${height}` };
});
const cropFields = { x: "Left", y: "Top", width: "Width", height: "Height" } as const;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const selectionBetween = (start: Point, end: Point): Selection => ({
  x: Math.min(start.x, end.x),
  y: Math.min(start.y, end.y),
  width: Math.abs(start.x - end.x),
  height: Math.abs(start.y - end.y),
});

const ScreenshotTool = () => {
  const { resolvedTheme, setTheme } = useTheme();
  const [url, setUrl] = useState("");
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [captureTheme, setCaptureTheme] = useState<CaptureTheme>("default");
  const [fullPage, setFullPage] = useState(true);
  const [original, setOriginal] = useState<Screenshot>(sample);
  const [cropped, setCropped] = useState<Screenshot | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [pending, setPending] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [cropError, setCropError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const urlInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<Point | null>(null);
  const current = cropped ?? original;
  const ActiveDeviceIcon = devices[viewports[viewport].device];

  useEffect(() => {
    return () => {
      if (original.src.startsWith("blob:")) URL.revokeObjectURL(original.src);
    };
  }, [original.src]);

  useEffect(() => {
    return () => {
      if (cropped) URL.revokeObjectURL(cropped.src);
    };
  }, [cropped]);

  const capture = async (event: FormEvent<HTMLFormElement>) => {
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
      setOriginal({
        src,
        width: image.naturalWidth,
        height: image.naturalHeight,
        site: target.hostname,
        fullPage,
      });
      setCropped(null);
      stageRef.current?.scrollTo(0, 0);
      setAnnouncement("Screenshot ready.");
    } catch (failure) {
      if (src) URL.revokeObjectURL(src);
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not capture this website. Try again.",
      );
      setAnnouncement("");
    } finally {
      setPending(false);
    }
  };

  const beginCrop = () => {
    const width = Math.max(1, Math.round(current.width * 0.8));
    const displayedHeight = Math.min(
      current.height,
      Math.round(
        ((stageRef.current?.clientHeight ?? 440) * current.width) /
          (imageRef.current?.clientWidth || current.width),
      ),
    );
    const height = Math.max(1, Math.round(displayedHeight * 0.78));
    setCropError("");
    setSelection({
      x: Math.floor((current.width - width) / 2),
      y: Math.floor((displayedHeight - height) / 2),
      width,
      height,
    });
    stageRef.current?.scrollTo(0, 0);
  };

  const imagePoint = (event: PointerEvent<HTMLDivElement>): Point => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp(Math.round(((event.clientX - bounds.left) / bounds.width) * current.width), 0, current.width),
      y: clamp(Math.round(((event.clientY - bounds.top) / bounds.height) * current.height), 0, current.height),
    };
  };

  const drawSelection = (event: PointerEvent<HTMLDivElement>, finish: boolean) => {
    if (!dragStart.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const bounds = selectionBetween(dragStart.current, imagePoint(event));
    if (bounds.width && bounds.height) setSelection(bounds);
    if (finish) dragStart.current = null;
  };

  const changeSelection = (key: keyof Selection, value: number) => {
    if (!selection || !Number.isFinite(value)) return;
    const limits = {
      x: current.width - selection.width,
      y: current.height - selection.height,
      width: current.width - selection.x,
      height: current.height - selection.y,
    };
    setSelection({
      ...selection,
      [key]: clamp(Math.round(value), key === "x" || key === "y" ? 0 : 1, limits[key]),
    });
  };

  const applyCrop = async (event: FormEvent<HTMLFormElement>) => {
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
  };

  const download = () => {
    const link = document.createElement("a");
    link.href = current.src;
    link.download = `${current.sample ? "arches-national-park" : current.site}${cropped ? "-crop" : ""}.png`;
    document.body.append(link);
    link.click();
    link.remove();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a href="#website-url" className="skip-link">
        Skip to capture
      </a>

      <header className="header-veil sticky top-0 z-40 w-full px-4 py-4 sm:px-10 sm:py-5">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-3">
          <a
            href="#main"
            className="inline-flex items-center gap-2 text-foreground"
          >
            <RiScan2Line className="size-5 text-foreground" aria-hidden="true" />
            <span className="font-pixel text-lg leading-none font-normal tracking-normal">
              Screenshot It
            </span>
          </a>

          <div className="flex items-center gap-2 sm:gap-3">
            <Dialog>
              <DialogTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-9"
                    aria-label="How to use"
                  />
                }
              >
                <RiQuestionLine data-icon="inline-start" />
                <span className="hidden sm:inline">How to use</span>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Capture a website</DialogTitle>
                  <DialogDescription>
                    Use a public URL that opens without signing in.
                  </DialogDescription>
                </DialogHeader>
                <ol className="flex flex-col gap-3 pl-5 text-sm text-muted-foreground list-decimal">
                  <li>
                    <span className="type-terminal mr-1.5 text-foreground">01.</span>
                    Paste a URL into the composer and pick a screen size and website theme.
                  </li>
                  <li>
                    <span className="type-terminal mr-1.5 text-foreground">02.</span>
                    Keep Full page enabled for the entire scrollable page, or turn it off for the visible viewport only.
                  </li>
                  <li>
                    <span className="type-terminal mr-1.5 text-foreground">03.</span>
                    Drag across the captured preview or enter pixel bounds to crop, then download as PNG.
                  </li>
                </ol>
              </DialogContent>
            </Dialog>

            <Button
              variant="ghost"
              size="icon"
              title="Toggle color theme"
              aria-label="Toggle color theme"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            >
              <RiMoonLine className="dark:hidden" aria-hidden="true" />
              <RiSunLine className="hidden dark:block" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1 px-4 pb-16 sm:px-7 sm:pb-20">
        <section className="hero-mint-field mx-auto max-w-[1160px] pt-8 pb-4 sm:pt-14 sm:pb-6">
          <div className="mx-auto flex max-w-[740px] flex-col items-center gap-4 text-center">
            <h1 className="type-hero text-foreground">
              Screenshot any website.
            </h1>

            <p className="max-w-[520px] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              Paste a public URL, pick a viewport and theme, then crop and export a crisp PNG.
            </p>
          </div>

          <div className="mx-auto mt-8 w-full max-w-[740px]">
            <form
              id="capture"
              noValidate
              onSubmit={capture}
              className={cn(
                "rounded-[22px] border border-border bg-card shadow-md transition-all focus-within:border-ring focus-within:shadow-lg sm:rounded-[24px]",
                error && "border-destructive focus-within:border-destructive",
              )}
            >
              <Field data-invalid={Boolean(error)} className="gap-0">
                <FieldLabel htmlFor="website-url" className="sr-only">
                  Website URL
                </FieldLabel>
                <InputGroup className="h-auto min-h-[60px] rounded-none border-0 bg-transparent px-4 pt-3.5 pb-1.5 shadow-none focus-within:ring-0 has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-[[data-slot][aria-invalid=true]]:ring-0">
                  <InputGroupAddon align="inline-start" className="pl-0">
                    <RiLink className="text-muted-foreground" aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    ref={urlInputRef}
                    id="website-url"
                    type="text"
                    inputMode="url"
                    autoComplete="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    maxLength={2048}
                    placeholder="Paste a website URL to capture (e.g. https://example.com)"
                    value={url}
                    disabled={pending}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "url-error" : undefined}
                    className="h-auto py-1 text-base sm:text-[17px]"
                    onChange={(event) => {
                      setUrl(event.target.value);
                      setError("");
                    }}
                  />
                  {url && !pending && (
                    <InputGroupAddon align="inline-end" className="pr-0">
                      <InputGroupButton
                        size="icon-xs"
                        aria-label="Clear URL"
                        onClick={() => {
                          setUrl("");
                          setError("");
                          urlInputRef.current?.focus();
                        }}
                      >
                        <RiCloseLine aria-hidden="true" />
                      </InputGroupButton>
                    </InputGroupAddon>
                  )}
                </InputGroup>
                {error && (
                  <FieldError id="url-error" className="px-4 pb-2.5">
                    {error}
                  </FieldError>
                )}
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 pt-1 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    items={viewportItems}
                    value={viewport}
                    disabled={pending}
                    onValueChange={(value) => {
                      if (value) setViewport(value);
                    }}
                  >
                    <SelectTrigger
                      id="viewport"
                      size="sm"
                      aria-label="Screen size"
                      className="rounded-full border-border bg-secondary/80 px-3 text-xs font-medium text-foreground"
                    >
                      <ActiveDeviceIcon aria-hidden="true" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="start" alignItemWithTrigger={false}>
                      <SelectGroup>
                        {viewportItems.map(({ value, label, device }) => {
                          const Icon = devices[device];
                          return (
                            <SelectItem key={value} value={value} className="min-h-9">
                              <Icon aria-hidden="true" />
                              {label}
                            </SelectItem>
                          );
                        })}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <ToggleGroup
                    variant="default"
                    value={[captureTheme]}
                    disabled={pending}
                    aria-label="Website theme"
                    className="h-8 gap-0.5 rounded-full border border-border bg-secondary/80 p-0.5"
                    onValueChange={([value]) => {
                      if (value) setCaptureTheme(value as CaptureTheme);
                    }}
                  >
                    {(Object.keys(captureThemes) as CaptureTheme[]).map((theme) => (
                      <ToggleGroupItem
                        key={theme}
                        value={theme}
                        type="button"
                        size="sm"
                        className="h-7 rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs"
                      >
                        {captureThemes[theme]}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>

                  <div className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-secondary/80 px-3">
                    <Switch
                      id="full-page"
                      size="sm"
                      checked={fullPage}
                      disabled={pending}
                      onCheckedChange={setFullPage}
                      aria-label="Capture full scrollable page"
                    />
                    <label
                      htmlFor="full-page"
                      className="cursor-pointer text-xs font-medium text-foreground select-none"
                    >
                      Full page
                    </label>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="default"
                  className="h-9 px-5 font-medium"
                  disabled={pending || applying}
                >
                  {pending ? (
                    <>
                      <RiLoader4Line className="animate-spin" data-icon="inline-start" />
                      Capturing…
                    </>
                  ) : (
                    <>
                      Capture
                      <RiArrowUpLine data-icon="inline-end" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </section>

        <section
          aria-labelledby="preview-title"
          className="mx-auto mt-10 w-full max-w-[1060px] sm:mt-14"
        >
          <div className="mb-4 flex items-center gap-4">
            <span className="type-section-label shrink-0 text-muted-foreground">
              Captured output
            </span>
            <Separator className="flex-1" />
            <span className="type-terminal shrink-0 tabular-nums text-muted-quiet">
              {current.width} × {current.height} px
            </span>
          </div>

          <Card
            className="gap-0 overflow-hidden rounded-[20px] p-0 transition-shadow hover:shadow-lg"
            aria-busy={pending}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <RiImageLine className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <h2
                  id="preview-title"
                  className="scroll-mt-6 truncate text-sm font-medium text-foreground"
                >
                  {current.sample ? "Arches National Park" : current.site}
                </h2>
                <Badge variant="secondary">
                  {current.sample
                    ? "Sample"
                    : cropped
                      ? "Cropped"
                      : current.fullPage
                        ? "Full page"
                        : "Viewport"}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {cropped && !selection && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Restore original"
                    title="Restore original"
                    disabled={pending}
                    onClick={() => setCropped(null)}
                  >
                    <RiArrowGoBackLine />
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending || applying || Boolean(selection)}
                  onClick={beginCrop}
                >
                  <RiCropLine data-icon="inline-start" />
                  Crop
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  disabled={pending || applying || Boolean(selection)}
                  onClick={download}
                >
                  <RiDownloadLine data-icon="inline-start" />
                  Download PNG
                </Button>
              </div>
            </div>

            <div
              ref={stageRef}
              className="preview-stage relative min-h-[240px] max-h-[640px] overflow-auto px-4 py-6 sm:px-8 sm:py-8"
              tabIndex={0}
              aria-label="Scrollable screenshot preview"
            >
              {pending && (
                <div className="sticky top-3 z-20 mx-auto mb-4 flex w-fit items-center gap-2 rounded-full border border-surface-frosted-border bg-surface-frosted px-3.5 py-1.5 shadow-md backdrop-blur-[6px]">
                  <RiLoader4Line className="size-3.5 animate-spin text-route-active" aria-hidden="true" />
                  <span className="type-terminal text-foreground">
                    Rendering screenshot…
                  </span>
                </div>
              )}

              <div
                className="mx-auto overflow-hidden rounded-[14px] border border-border bg-card shadow-lg"
                style={{ maxWidth: current.width }}
              >
                <div className="relative flex min-h-9 items-center justify-center border-b border-border bg-card px-3">
                  <div className="absolute left-3 flex gap-1.5" aria-hidden="true">
                    <span className="size-2 rounded-full bg-border-strong" />
                    <span className="size-2 rounded-full bg-border-strong" />
                    <span className="size-2 rounded-full bg-border-strong" />
                  </div>
                  {current.sample ? (
                    <a
                      className="flex max-w-[54%] items-center justify-center gap-1.5 rounded-sm bg-secondary px-2.5 py-0.5 type-terminal text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                      href={sampleUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open Arches National Park on the National Park Service website"
                    >
                      <RiGlobalLine className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">nps.gov/arch/index.htm</span>
                    </a>
                  ) : (
                    <div className="flex max-w-[54%] items-center justify-center gap-1.5 rounded-sm bg-secondary px-2.5 py-0.5 type-terminal text-[11px] text-muted-foreground">
                      <RiGlobalLine className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{current.site}</span>
                    </div>
                  )}
                </div>

                <Dialog>
                  <div
                    className="image-frame"
                    data-cropping={Boolean(selection)}
                    onPointerDown={(event) => {
                      if (!selection || applying || !event.isPrimary || event.button !== 0) return;
                      dragStart.current = imagePoint(event);
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => drawSelection(event, false)}
                    onPointerUp={(event) => drawSelection(event, true)}
                    onLostPointerCapture={() => {
                      dragStart.current = null;
                    }}
                  >
                    <DialogTrigger
                      className={cn(
                        "block w-full",
                        !pending && !selection ? "cursor-zoom-in" : "pointer-events-none",
                      )}
                      aria-label="Enlarge screenshot"
                      disabled={pending || Boolean(selection)}
                    >
                      {/* The source is a user-generated blob and needs its original pixels for cropping. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        ref={imageRef}
                        src={current.src}
                        width={current.width}
                        height={current.height}
                        alt={`Screenshot of ${current.site}`}
                        draggable={false}
                        className="block h-auto w-full select-none"
                      />
                    </DialogTrigger>

                    {selection && (
                      <div
                        aria-hidden="true"
                        className="crop-selection"
                        style={{
                          left: `${(selection.x / current.width) * 100}%`,
                          top: `${(selection.y / current.height) * 100}%`,
                          width: `${(selection.width / current.width) * 100}%`,
                          height: `${(selection.height / current.height) * 100}%`,
                        }}
                      >
                        <i />
                        <i />
                        <i />
                        <i />
                      </div>
                    )}
                  </div>

                  <DialogContent
                    className="grid max-h-[calc(100dvh-1rem)] grid-rows-[auto_minmax(0,1fr)] gap-3"
                    style={{
                      maxWidth: `min(calc(100% - 1rem), ${Math.min(1200, Math.max(500, current.width + 32))}px)`,
                    }}
                  >
                    <DialogHeader className="pr-9">
                      <DialogTitle>Screenshot preview</DialogTitle>
                      <DialogDescription>{current.site}</DialogDescription>
                    </DialogHeader>
                    <div
                      className="min-h-0 overflow-auto rounded-md"
                      tabIndex={0}
                      aria-label="Enlarged screenshot"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={current.src}
                        width={current.width}
                        height={current.height}
                        alt={`Screenshot of ${current.site}`}
                        className="block h-auto w-full"
                      />
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            {selection ? (
              <form
                onSubmit={applyCrop}
                className="flex flex-col gap-4 border-t border-border bg-card px-4 py-4 sm:px-5"
                aria-label="Crop screenshot"
              >
                <p className="text-sm text-muted-foreground">
                  Drag on the image or enter crop bounds in pixels.
                </p>
                <FieldGroup className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Object.entries(cropFields).map(([property, label]) => {
                    const key = property as keyof Selection;
                    return (
                      <Field key={key} className="gap-1.5">
                        <FieldLabel htmlFor={`crop-${key}`}>{label}</FieldLabel>
                        <Input
                          id={`crop-${key}`}
                          type="number"
                          value={selection[key]}
                          min={key === "x" || key === "y" ? 0 : 1}
                          disabled={applying}
                          onChange={(event) => changeSelection(key, event.target.valueAsNumber)}
                        />
                      </Field>
                    );
                  })}
                </FieldGroup>
                {cropError && <FieldError>{cropError}</FieldError>}
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={applying}
                    onClick={() => setSelection(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={applying}>
                    <RiCheckLine data-icon="inline-start" />
                    {applying ? "Applying…" : "Apply crop"}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="type-terminal flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-muted-foreground sm:px-5">
                <span>
                  {pending
                    ? "Capturing…"
                    : cropped
                      ? "Cropped screenshot"
                      : current.sample
                        ? "National Park Service"
                        : current.fullPage
                          ? "Full-page screenshot"
                          : "Viewport screenshot"}
                </span>
                <div className="flex items-center gap-2.5 tabular-nums">
                  <span>
                    {current.width} × {current.height} px
                  </span>
                  <Separator orientation="vertical" className="h-3" />
                  <span>PNG</span>
                  <Separator orientation="vertical" className="hidden h-3 sm:block" />
                  <span className="hidden text-muted-quiet sm:inline">
                    Click image to zoom
                  </span>
                </div>
              </div>
            )}
          </Card>
        </section>

        <div className="sr-only" role="status">
          {announcement}
        </div>
      </main>

      <footer className="px-4 sm:px-7">
        <div className="mx-auto flex max-w-[1060px] flex-wrap items-center justify-between gap-4 border-t border-border py-6 type-terminal text-muted-foreground">
          <span className="font-pixel text-[15px] font-normal text-foreground">
            Screenshot It
          </span>
          <div className="flex items-center gap-4">
            <a
              href="https://x.com/nitishmahawar7"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <RiTwitterXLine className="size-4" aria-hidden="true" />
              <span>@nitishmahawar7</span>
            </a>
            <a
              href="https://github.com/nitishmahawar/screenshot-it"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
            >
              <RiGithubLine className="size-4" aria-hidden="true" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default ScreenshotTool;
