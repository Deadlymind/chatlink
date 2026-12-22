import { t } from "@/i18n";

/** Opening lines: what customers write to a business by tapping a link, or a business to one customer. */
export type Category = "customer-service" | "ecommerce" | "order" | "appointment" | "sales" | "general";
export type Template = {
  id: string;
  category: Category;
  title: string;
  /** {Names in braces} are gaps to fill. */
  body: string;
};
export const categories: Record<Category, string> = {
  "customer-service": "Customer service",
  ecommerce: "E-commerce inquiry",
  order: "Order confirmation",
  appointment: "Appointment booking",
  sales: "Sales inquiry",
  general: "General",
};

export const templates: readonly Template[] = [
  // Customer service
  { id: "cs-help", category: "customer-service", title: "General help", body: "Hi {business}! I need some help with {topic}." },
  { id: "cs-hours", category: "customer-service", title: "Opening hours", body: "Hello, what are your opening hours this week?" },
  { id: "cs-support", category: "customer-service", title: "Support request", body: "Hi, I'm having an issue with {product}. Could you help me?\n\nDetails: {details}" },
  { id: "cs-refund", category: "customer-service", title: "Return or refund", body: "Hello, I'd like to request a return for order #{order_id}. Reason: {reason}" },
  { id: "cs-callback", category: "customer-service", title: "Call me back", body: "Hi, could someone call me back today? My name is {name}." },

  // E-commerce
  { id: "ec-product", category: "ecommerce", title: "Product question", body: "Hi! I'm interested in {product}. Is it available in {size_or_color}?" },
  { id: "ec-stock", category: "ecommerce", title: "Stock check", body: "Hello, is {product} back in stock?" },
  { id: "ec-shipping", category: "ecommerce", title: "Shipping question", body: "Hi, do you ship to {city}? How long does delivery usually take?" },
  { id: "ec-price", category: "ecommerce", title: "Price & discounts", body: "Hello! Do you have any discount for buying {quantity} units of {product}?" },
  { id: "ec-link", category: "ecommerce", title: "Ask about a product page", body: "Hi, I have a question about this item: {product_url}" },

  // Order confirmation
  { id: "or-confirm", category: "order", title: "Confirm my order", body: "Hi {business}, I'd like to confirm my order #{order_id}.\n\nName: {name}\nDelivery address: {address}" },
  { id: "or-status", category: "order", title: "Order status", body: "Hello, could you tell me the status of order #{order_id}?" },
  { id: "or-place", category: "order", title: "Place an order", body: "Hi! I'd like to order:\n• {quantity} × {product}\n\nPayment: {payment_method}\nPickup or delivery: {fulfilment}" },
  { id: "or-biz-confirm", category: "order", title: "Business → customer confirmation", body: "Hi {name}, thanks for your order #{order_id}! 🎉 Total: {total}. We'll let you know as soon as it ships." },

  // Appointment
  { id: "ap-book", category: "appointment", title: "Book an appointment", body: "Hello, I'd like to book an appointment for {service} on {date} around {time}." },
  { id: "ap-reschedule", category: "appointment", title: "Reschedule", body: "Hi, I need to reschedule my appointment on {date}. Is {new_date} available?" },
  { id: "ap-cancel", category: "appointment", title: "Cancel", body: "Hello, I'd like to cancel my appointment on {date}. Name: {name}." },
  { id: "ap-availability", category: "appointment", title: "Availability", body: "Hi! What times do you have available for {service} this week?" },

  // Sales
  { id: "sa-quote", category: "sales", title: "Request a quote", body: "Hello, I'd like a quote for {service}. Company: {company}. Budget: {budget}." },
  { id: "sa-demo", category: "sales", title: "Book a demo", body: "Hi! I'd like to book a demo of {product} for my team." },
  { id: "sa-pricing", category: "sales", title: "Pricing info", body: "Hello, could you send me your pricing for {plan_or_service}?" },
  { id: "sa-wholesale", category: "sales", title: "Wholesale inquiry", body: "Hi, I'm interested in wholesale prices for {product}. Estimated volume: {quantity} per month." },

  // General
  { id: "ge-hello", category: "general", title: "Simple hello", body: "Hi! 👋" },
  { id: "ge-website", category: "general", title: "From your website", body: "Hello! I found you on your website and I have a question." },
  { id: "ge-qr", category: "general", title: "From a QR code", body: "Hi! I scanned your QR code at {location}." },
];

/** What stands in the bubble before anybody has written something. */
export const sample: Template = { id: "sample", category: "general", title: "Example", body: "Hi, can you keep a rye loaf for me until five?" };
export const templateOf = (id: string | null | undefined): Template | undefined => (id === sample.id ? sample : templates.find((one) => one.id === id));

/** A text in the language of the page, line by line, so that lists and blank lines survive. */
export const inLanguage = (text: string): string =>
  text
    .split("\n")
    .map((line) => (line ? t(line) : ""))
    .join("\n");

/**
 * A message somebody works on. Untouched lines of the app keep following the language of the page.
 * While gaps are being filled, `base` is the text with its gaps and `fills` what goes into them.
 */
export type Words = { text: string; template?: string; base?: string; fills?: Record<string, string> };

export function wordsOf(words: Words): string {
  const template = templateOf(words.template);
  return template ? inLanguage(template.body) : words.text;
}

const gaps = /\{([\p{L}\p{N}_ -]{1,40})\}/gu;
export const gapsIn = (text: string): string[] => [...new Set([...text.matchAll(gaps)].map(([, name]) => name))];
/** Fills gaps. The ones without a value stay, so that nobody sends them by mistake without seeing it. */
export const fillGaps = (text: string, fills: Readonly<Record<string, string>>): string => text.replace(gaps, (whole, name: string) => (Object.hasOwn(fills, name) && fills[name].trim() ? fills[name].trim() : whole));
/** "order_id" as a label: "Order id". */
export const gapName = (name: string): string => name.replace(/_/g, " ").replace(/^\p{L}/u, (letter) => letter.toUpperCase());

/** The words with one gap filled. */
export function withFill(words: Words, name: string, value: string): Words {
  const base = words.base ?? wordsOf(words);
  const fills = { ...words.fills, [name]: value };
  return { text: fillGaps(base, fills), base, fills };
}
