import { t } from "@/i18n";

export type TemplateCategory =
  | "customer-service"
  | "ecommerce"
  | "order"
  | "appointment"
  | "sales"
  | "general";

export type MessageTemplate = {
  id: string;
  category: TemplateCategory;
  title: string;
  /** Use {placeholders}; they're filled in the template editor. */
  body: string;
};

export const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  "customer-service": "Customer service",
  ecommerce: "E-commerce inquiry",
  order: "Order confirmation",
  appointment: "Appointment booking",
  sales: "Sales inquiry",
  general: "General",
};

/**
 * These are messages a *customer* sends to a business by tapping a link,
 * or a business sends to one customer manually. They are not for bulk or automated sending.
 */
export const TEMPLATES: MessageTemplate[] = [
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

// Only a known template ID opts an untouched draft into live translation.
// An edit clears the ID, even if the user happens to enter the original text.
export type MessageDraft = { message: string; templateId?: string };

export function templateBody(template: MessageTemplate): string {
  // Translate by line so that blank lines and the order form layout survive.
  return template.body.split("\n").map((line) => line ? t(line) : "").join("\n");
}

export function draftMessage(draft: MessageDraft): string {
  const template = draft.templateId && TEMPLATES.find((entry) => entry.id === draft.templateId);
  return template ? templateBody(template) : draft.message;
}

export type DemoDraft = MessageDraft & { edited?: Record<string, boolean> };

// Leave the seed values in storage so locale changes don't rewrite the form.
// Older saved drafts have no edit flags, so also compare against the seed.
export function demoField<T extends DemoDraft, K extends keyof T & string>(draft: T, seed: T, key: K) {
  const value = draft[key];
  if (draft.edited?.[key] || value !== seed[key] || typeof value !== "string") return value;
  return value.split("\n").map((line) => line ? t(line) : "").join("\n");
}

export function editDemo<T extends DemoDraft>(draft: T, patch: Partial<T>): T {
  const edited = { ...draft.edited };
  for (const key of Object.keys(patch)) edited[key] = true;
  return { ...draft, ...patch, edited };
}

export function localizedTemplates() {
  return TEMPLATES.map((template) => ({
    ...template,
    title: t(template.title),
    body: templateBody(template),
    keywords: [template.title, template.body, CATEGORY_LABELS[template.category], t(CATEGORY_LABELS[template.category])],
  }));
}

const PLACEHOLDER = /\{([a-z0-9_]+)\}/gi;

export function templateVariables(body: string): string[] {
  const vars = new Set<string>();
  for (const match of body.matchAll(PLACEHOLDER)) vars.add(match[1]);
  return [...vars];
}

/** Replace {vars}; unfilled placeholders are kept so the user can see what's missing. */
export function fillTemplate(body: string, values: Record<string, string>): string {
  return body.replace(PLACEHOLDER, (whole, key: string) => {
    const v = Object.hasOwn(values, key) ? values[key].trim() : "";
    return v ? v : whole;
  });
}

export function humanizeVar(v: string) {
  return v.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
