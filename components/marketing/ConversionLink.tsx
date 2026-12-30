"use client";
import Link from "next/link";
import { useEffect, type ComponentProps } from "react";
import { trackConversion, type ConversionEvent, type ConversionParams } from "@/lib/marketing/events";

export function ConversionLink({ event, eventParams, onClick, ...props }: ComponentProps<typeof Link> & { event: ConversionEvent; eventParams?: ConversionParams }) {
  return <Link {...props} onClick={eventObject => { onClick?.(eventObject); if (!eventObject.defaultPrevented) trackConversion(event, eventParams); }} />;
}
export function CapabilityView({ practice }: { practice: string }) {
  useEffect(() => { trackConversion("capability_view", { practice }); }, [practice]);
  return null;
}
