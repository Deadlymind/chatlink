"use client";
import { t } from "@/i18n";
import { picture, save } from "@/kit";
import { once } from "@/lib/once";
import { type Drawing, paint, toSvg } from "@/qr/draw";

/** A code as a PNG with whole pixels for every square, so that it never gets blurred edges. */
export function codePng(drawing: Drawing, width: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width;
  const pen = canvas.getContext("2d");
  if (!pen) return Promise.reject(new Error("This browser gives no canvas."));
  paint(pen, drawing, width);
  return picture(canvas);
}
export const codeSvg = (drawing: Drawing): string => toSvg(drawing, 512, t("QR code for the WhatsApp link"));
/** Saves a file. A double click on the button brings one, not two. */
export function saveFile(blob: Blob, name: string): void {
  if (once(`save ${name}`)) save(blob, name);
}
export const textFile = (text: string, type: string): Blob => new Blob([text], { type });

/** The name of a file: what the owner calls the link, or its number. */
export const nameOf = (label: string, digits: string): string => label.trim() || `whatsapp-${digits}`;
